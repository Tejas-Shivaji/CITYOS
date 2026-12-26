from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.entities import Incident, Road, Simulation, SimulationSnapshot
from app.schemas.api_schemas import SimulationConfigUpdate, SimulationStepRequest
from app.services.incident_service import sync_engine_with_db_incidents
from app.services.scenario_service import apply_scenario_to_live_engine
from app.simulation.engine import simulation_engine

router = APIRouter(prefix="/api/simulation", tags=["simulation"])


def _persist_live_sim(db: Session) -> None:
    sim_row = db.get(Simulation, "live-twin")
    if sim_row:
        sim_row.status = simulation_engine.status
        sim_row.configuration = {
            **simulation_engine.config.to_dict(),
            "active_scenario_id": simulation_engine.active_scenario_id,
            "active_scenario_name": simulation_engine.active_scenario_name,
        }
        db.commit()


@router.get("/state")
def get_simulation_state():
    return simulation_engine.get_state_payload()


@router.post("/start")
def start_simulation(db: Session = Depends(get_db)):
    state = simulation_engine.start()
    _persist_live_sim(db)
    return state


@router.post("/pause")
def pause_simulation(db: Session = Depends(get_db)):
    state = simulation_engine.pause()
    _persist_live_sim(db)
    return state


@router.post("/reset")
def reset_simulation(db: Session = Depends(get_db)):
    simulation_engine.pause()
    simulation_engine.active_scenario_id = "SCEN-A"
    simulation_engine.active_scenario_name = "Normal Weekday Traffic"
    state = simulation_engine.reset(warm_up_steps=10, reset_infrastructure=True)
    # Also resolve active incidents & open roads in DB on explicit full reset?
    # Keep persisted incidents only if not reset — or re-apply DB roads open and keep incidents resolved.
    for r in db.query(Road).all():
        r.status = "open"
    for inc in db.query(Incident).filter(Incident.status == "active").all():
        inc.status = "resolved"
    db.commit()
    _persist_live_sim(db)
    return simulation_engine.get_state_payload()


@router.post("/step")
def step_simulation(payload: SimulationStepRequest | None = None, db: Session = Depends(get_db)):
    steps = payload.steps if payload else 1
    state = simulation_engine.step(steps=steps)
    snap = SimulationSnapshot(
        simulation_id="live-twin",
        simulation_time=state["sim_time_s"],
        traffic_metrics={
            "congestion_index": state["traffic"]["congestion_index"],
            "active_vehicles": state["traffic"]["active_vehicles"],
            "average_travel_time_s": state["traffic"]["average_travel_time_s"],
            "average_road_utilization_pct": state["traffic"]["average_road_utilization_pct"],
        },
        electricity_metrics={
            "total_demand_mw": state["electricity"]["total_demand_mw"],
            "total_supply_mw": state["electricity"]["total_supply_mw"],
            "utilization_pct": state["electricity"]["utilization_pct"],
        },
        water_metrics={
            "water_availability_pct": state["water"]["water_availability_pct"],
            "reservoir_level_pct": state["water"]["reservoir_level_pct"],
            "estimated_shortage_lpm": state["water"]["estimated_shortage_lpm"],
        },
    )
    db.add(snap)
    db.commit()
    return state


@router.patch("/config")
def update_simulation_config(payload: SimulationConfigUpdate, db: Session = Depends(get_db)):
    state = simulation_engine.update_config(payload.model_dump(exclude_none=True))
    _persist_live_sim(db)
    return state


@router.post("/load-scenario/{scenario_id}")
def load_scenario_into_live_twin(scenario_id: str, db: Session = Depends(get_db)):
    state = apply_scenario_to_live_engine(db, simulation_engine, scenario_id)
    if state is None:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_id}' not found")
    for rid, rdata in simulation_engine.city.roads.items():
        road_row = db.get(Road, rid)
        if road_row:
            road_row.status = rdata.status
    _persist_live_sim(db)
    sync_engine_with_db_incidents(db, simulation_engine)
    return simulation_engine.get_state_payload()
