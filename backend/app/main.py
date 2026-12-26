import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.api import ai, analytics, city, incidents, scenarios, simulation, system
from app.config import settings
from app.database import Base, SessionLocal, engine
from app.models.entities import CityZone, Road, Simulation, SimulationSnapshot
from app.services.incident_service import sync_engine_with_db_incidents
from app.services.scenario_service import seed_default_scenarios
from app.simulation.engine import simulation_engine

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("cityos.main")


class ConnectionManager:
    def __init__(self):
        self.connections: list[WebSocket] = []

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.connections.append(ws)

    def disconnect(self, ws: WebSocket):
        if ws in self.connections:
            self.connections.remove(ws)

    async def broadcast(self, payload: dict):
        stale = []
        for ws in list(self.connections):
            try:
                await ws.send_json(payload)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.disconnect(ws)


ws_manager = ConnectionManager()


def bootstrap_database_and_engine(db: Session) -> None:
    """Seed city metadata if empty, otherwise rehydrate persisted state across restarts."""
    # Seed CityZones
    if db.query(CityZone).count() == 0:
        for z in simulation_engine.city.zones.values():
            zd = z.to_dict()
            db.add(
                CityZone(
                    id=zd["id"],
                    name=zd["name"],
                    zone_type=zd["zone_type"],
                    coordinates=zd["coordinates"],
                    configuration=zd["configuration"],
                )
            )
        db.commit()

    # Seed or rehydrate Roads
    if db.query(Road).count() == 0:
        for r in simulation_engine.city.roads.values():
            rd = r.to_dict()
            db.add(
                Road(
                    id=rd["id"],
                    name=rd["name"],
                    source_node=rd["source_node"],
                    destination_node=rd["destination_node"],
                    length=rd["length"],
                    capacity=rd["capacity"],
                    status=rd["status"],
                    road_type=rd["road_type"],
                    lanes=rd["lanes"],
                    free_flow_speed=rd["free_flow_speed"],
                    zone_id=rd["zone_id"],
                    coordinates=rd["coordinates"],
                )
            )
        db.commit()
    else:
        simulation_engine.manual_road_overrides.clear()
        for r_row in db.query(Road).all():
            if r_row.id in simulation_engine.city.roads:
                simulation_engine.network.set_road_status(r_row.id, r_row.status)
                if r_row.status in ("closed", "restricted"):
                    simulation_engine.manual_road_overrides[r_row.id] = r_row.status

    # Seed or rehydrate Live Simulation record
    sim_row = db.get(Simulation, "live-twin")
    if not sim_row:
        sim_row = Simulation(
            id="live-twin",
            name="Aurelia Metro Live Digital Twin",
            status="paused",
            configuration=simulation_engine.config.to_dict(),
        )
        db.add(sim_row)
        db.commit()
    else:
        cfg = sim_row.configuration or {}
        simulation_engine.update_config({
            k: cfg[k] for k in (
                "speed_multiplier",
                "traffic_demand",
                "electricity_demand",
                "water_demand",
                "power_disruption_pct",
                "pipeline_disruption_pct",
                "simulation_hour",
                "duration_steps",
            ) if k in cfg
        })
        if cfg.get("active_scenario_id"):
            simulation_engine.active_scenario_id = cfg["active_scenario_id"]
        if cfg.get("active_scenario_name"):
            simulation_engine.active_scenario_name = cfg["active_scenario_name"]
        if sim_row.status == "running":
            simulation_engine.start()

    seed_default_scenarios(db)
    # Rehydrate active incidents (and preserve explicitly closed roads that weren't from incidents)
    saved_road_statuses = {r.id: r.status for r in db.query(Road).all()}
    sync_engine_with_db_incidents(db, simulation_engine)
    for rid, saved_status in saved_road_statuses.items():
        if saved_status == "closed" and rid in simulation_engine.city.roads:
            simulation_engine.set_road_status(rid, "closed")
            r_row = db.get(Road, rid)
            if r_row:
                r_row.status = "closed"
    db.commit()


async def _simulation_loop() -> None:
    tick_counter = 0
    while True:
        try:
            if simulation_engine.status == "running":
                state = simulation_engine.step(steps=1)
                tick_counter += 1
                if ws_manager.connections:
                    await ws_manager.broadcast(state)
                if tick_counter % 10 == 0:
                    with SessionLocal() as db:
                        snap = SimulationSnapshot(
                            simulation_id="live-twin",
                            simulation_time=state["sim_time_s"],
                            traffic_metrics={
                                "congestion_index": state["traffic"]["congestion_index"],
                                "active_vehicles": state["traffic"]["active_vehicles"],
                                "average_travel_time_s": state["traffic"]["average_travel_time_s"],
                            },
                            electricity_metrics={
                                "total_demand_mw": state["electricity"]["total_demand_mw"],
                                "total_supply_mw": state["electricity"]["total_supply_mw"],
                            },
                            water_metrics={
                                "water_availability_pct": state["water"]["water_availability_pct"],
                                "reservoir_level_pct": state["water"]["reservoir_level_pct"],
                            },
                        )
                        db.add(snap)
                        db.commit()
                sleep_s = max(0.25, min(1.2, 0.9 / max(0.25, simulation_engine.config.speed_multiplier)))
                await asyncio.sleep(sleep_s)
            else:
                await asyncio.sleep(0.5)
        except asyncio.CancelledError:
            break
        except Exception as exc:
            logger.exception("Error in simulation loop: %s", exc)
            await asyncio.sleep(1.0)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        bootstrap_database_and_engine(db)
    task = asyncio.create_task(_simulation_loop())
    logger.info("CITYOS backend initialized cleanly.")
    try:
        yield
    finally:
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass
        logger.info("CITYOS backend shutdown complete.")


app = FastAPI(
    title=settings.app_name,
    version=settings.version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={"error": "validation_error", "detail": exc.errors()},
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": "http_error", "detail": exc.detail},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    logger.exception("Unhandled error: %s", exc)
    return JSONResponse(
        status_code=500,
        content={"error": "internal_server_error", "detail": "An unexpected simulation service error occurred."},
    )


app.include_router(system.router)
app.include_router(city.router)
app.include_router(simulation.router)
app.include_router(incidents.router)
app.include_router(scenarios.router)
app.include_router(analytics.router)
app.include_router(ai.router)


@app.websocket("/api/ws/simulation")
async def websocket_simulation(ws: WebSocket):
    await ws_manager.connect(ws)
    try:
        await ws.send_json(simulation_engine.get_state_payload())
        while True:
            # Keep connection alive and allow simple ping/pong
            msg = await ws.receive_text()
            if msg == "ping":
                await ws.send_json(simulation_engine.get_state_payload())
    except WebSocketDisconnect:
        ws_manager.disconnect(ws)
    except Exception:
        ws_manager.disconnect(ws)
