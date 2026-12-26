from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.entities import Road
from app.schemas.api_schemas import PipelineStatusUpdate, RoadStatusUpdate
from app.simulation.engine import simulation_engine

router = APIRouter(prefix="/api", tags=["city"])


@router.get("/city")
def get_city():
    city = simulation_engine.city
    return {
        "is_simulated": True,
        "city_name": city.city_name,
        "disclaimer": city.disclaimer,
        "zones": [z.to_dict() for z in city.zones.values()],
        "nodes": [n.to_dict() for n in city.nodes.values()],
        "roads": [r.to_dict() for r in city.roads.values()],
        "buildings": [b.to_dict() for b in city.buildings],
        "infrastructure_markers": city.infrastructure_markers,
        "network_summary": simulation_engine.network.network_summary(),
    }


@router.get("/city/zones")
def get_city_zones():
    state = simulation_engine.get_state_payload()
    elec_map = {z["zone_id"]: z for z in state["electricity"]["zone_breakdown"]}
    water_map = {z["zone_id"]: z for z in state["water"]["zone_breakdown"]}
    out = []
    for z in simulation_engine.city.zones.values():
        d = z.to_dict()
        d["electricity"] = elec_map.get(z.id)
        d["water"] = water_map.get(z.id)
        out.append(d)
    return {"is_simulated": True, "zones": out}


@router.get("/city/network")
def get_city_network():
    return {
        "is_simulated": True,
        "summary": simulation_engine.network.network_summary(),
        "nodes": [n.to_dict() for n in simulation_engine.city.nodes.values()],
        "roads": [r.to_dict() for r in simulation_engine.city.roads.values()],
        "road_metrics": simulation_engine.latest_traffic.get("road_metrics", {}),
    }


@router.patch("/city/roads/{road_id}")
def update_road_status(road_id: str, payload: RoadStatusUpdate, db: Session = Depends(get_db)):
    try:
        result = simulation_engine.set_road_status(road_id, payload.status)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    road_row = db.get(Road, road_id)
    if road_row:
        road_row.status = payload.status
        db.commit()

    return {
        "is_simulated": True,
        **result,
        "state": simulation_engine.get_state_payload(),
    }


@router.post("/city/roads/{road_id}/closure-comparison")
def run_road_closure_comparison(road_id: str, steps: int = Query(default=28, ge=8, le=120)):
    try:
        return {
            "is_simulated": True,
            **simulation_engine.compare_road_closure(road_id, steps=steps),
        }
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.patch("/city/pipelines/{pipeline_id}")
def update_pipeline_status(pipeline_id: str, payload: PipelineStatusUpdate):
    try:
        result = simulation_engine.set_pipeline_status(pipeline_id, disrupted=(payload.status == "disrupted"))
        return {"is_simulated": True, **result, "state": simulation_engine.get_state_payload()}
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/dashboard")
def get_dashboard(db: Session = Depends(get_db)):
    from app.models.entities import Scenario
    from app.services.scenario_service import serialize_scenario

    state = simulation_engine.get_state_payload()
    recent_scenarios = [serialize_scenario(s) for s in db.query(Scenario).order_by(Scenario.created_timestamp.desc()).limit(5).all()]
    return {
        "is_simulated": True,
        "city_name": state["city_name"],
        "disclaimer": simulation_engine.city.disclaimer,
        "simulation_status": state["status"],
        "step_count": state["step_count"],
        "sim_time_s": state["sim_time_s"],
        "health": state["health"],
        "kpis": {
            "congestion_index": state["traffic"]["congestion_index"],
            "active_vehicles": state["traffic"]["active_vehicles"],
            "average_travel_time_s": state["traffic"]["average_travel_time_s"],
            "average_road_utilization_pct": state["traffic"]["average_road_utilization_pct"],
            "electricity_demand_mw": state["electricity"]["total_demand_mw"],
            "electricity_supply_mw": state["electricity"]["total_supply_mw"],
            "electricity_utilization_pct": state["electricity"]["utilization_pct"],
            "water_availability_pct": state["water"]["water_availability_pct"],
            "reservoir_level_pct": state["water"]["reservoir_level_pct"],
            "active_incidents_count": state["active_incidents_count"],
        },
        "active_incidents": state["active_incidents"],
        "recent_scenarios": recent_scenarios,
        "congested_intersections": state["traffic"]["congested_intersections"][:5],
        "overloaded_zones": state["electricity"]["overloaded_zones"],
        "affected_water_zones": state["water"]["affected_zones"],
    }
