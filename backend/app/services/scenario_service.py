from typing import Any
from uuid import uuid4
from sqlalchemy.orm import Session

from app.models.entities import Scenario, ScenarioResult
from app.schemas.api_schemas import ScenarioCreate, ScenarioUpdate
from app.services.city_generator import generate_demo_city
from app.services.electricity_simulator import ElectricitySimulator
from app.services.road_network import RoadNetworkService
from app.services.traffic_simulator import TrafficSimulator
from app.services.water_simulator import WaterSimulator
from app.simulation.engine import SimulationEngine
from app.simulation.metrics import compute_city_health_score
from app.simulation.state import SimulationConfig


DEFAULT_SCENARIOS = [
    {
        "id": "SCEN-A",
        "name": "Scenario A: Normal Weekday Traffic",
        "description": "Baseline 09:00 commuter flow with intact road, grid, and hydraulic networks.",
        "configuration": {
            "traffic_demand": 1.0,
            "electricity_demand": 1.0,
            "water_demand": 1.0,
            "speed_multiplier": 1.0,
            "start_hour": 9.0,
            "duration_steps": 30,
            "closed_roads": [],
            "restricted_roads": [],
            "power_disruption_pct": 0.0,
            "outage_zones": [],
            "pipeline_disruption_pct": 0.0,
            "disrupted_pipelines": [],
        },
    },
    {
        "id": "SCEN-B",
        "name": "Scenario B: Central Arterial Road Closed (R23)",
        "description": "Midtown Spine Arterial (R23) closed; traffic rerouted across alternate downtown corridors.",
        "configuration": {
            "traffic_demand": 1.05,
            "electricity_demand": 1.0,
            "water_demand": 1.0,
            "speed_multiplier": 1.0,
            "start_hour": 9.0,
            "duration_steps": 30,
            "closed_roads": ["R23"],
            "restricted_roads": [],
            "power_disruption_pct": 0.0,
            "outage_zones": [],
            "pipeline_disruption_pct": 0.0,
            "disrupted_pipelines": [],
        },
    },
    {
        "id": "SCEN-C",
        "name": "Scenario C: High Peak Traffic & Grid Demand",
        "description": "Surge commuter demand (1.85x) combined with peak afternoon commercial load (1.45x).",
        "configuration": {
            "traffic_demand": 1.85,
            "electricity_demand": 1.45,
            "water_demand": 1.25,
            "speed_multiplier": 1.0,
            "start_hour": 17.5,
            "duration_steps": 30,
            "closed_roads": [],
            "restricted_roads": [],
            "power_disruption_pct": 0.0,
            "outage_zones": [],
            "pipeline_disruption_pct": 0.0,
            "disrupted_pipelines": [],
        },
    },
    {
        "id": "SCEN-D",
        "name": "Scenario D: Commercial Zone Power Disruption",
        "description": "25% regional generation reduction plus feeder outage in Central Financial Core (Z-CBD).",
        "configuration": {
            "traffic_demand": 1.1,
            "electricity_demand": 1.2,
            "water_demand": 1.0,
            "speed_multiplier": 1.0,
            "start_hour": 14.0,
            "duration_steps": 30,
            "closed_roads": [],
            "restricted_roads": ["R07"],
            "power_disruption_pct": 25.0,
            "outage_zones": ["Z-CBD"],
            "pipeline_disruption_pct": 0.0,
            "disrupted_pipelines": [],
        },
    },
    {
        "id": "SCEN-E",
        "name": "Scenario E: Primary CBD Pipeline Failure (P04)",
        "description": "Rupture on Central CBD Primary Main (P04) with 15% source reduction testing cross-tie backup.",
        "configuration": {
            "traffic_demand": 1.0,
            "electricity_demand": 1.0,
            "water_demand": 1.15,
            "speed_multiplier": 1.0,
            "start_hour": 10.0,
            "duration_steps": 30,
            "closed_roads": [],
            "restricted_roads": ["R12"],
            "power_disruption_pct": 0.0,
            "outage_zones": [],
            "pipeline_disruption_pct": 15.0,
            "disrupted_pipelines": ["P04"],
        },
    },
]


def execute_isolated_scenario(cfg_dict: dict[str, Any], seed: int = 20261128) -> dict[str, Any]:
    """Run an isolated deterministic simulation for any scenario configuration."""
    city = generate_demo_city(seed=seed)
    network = RoadNetworkService(city)
    traffic = TrafficSimulator(city, network, seed=seed)
    electricity = ElectricitySimulator(city)
    water = WaterSimulator(city)

    for rid in cfg_dict.get("closed_roads", []):
        if rid in city.roads:
            network.set_road_status(rid, "closed", 0.0)
    for rid in cfg_dict.get("restricted_roads", []):
        if rid in city.roads:
            network.set_road_status(rid, "restricted", 0.5)
    for zid in cfg_dict.get("outage_zones", []):
        if zid in city.zones:
            electricity.set_zone_outage(zid, True)
    for pid in cfg_dict.get("disrupted_pipelines", []):
        if any(p["id"] == pid for p in water.pipeline_defs):
            water.set_pipeline_status(pid, True)

    sim_cfg = SimulationConfig(
        speed_multiplier=float(cfg_dict.get("speed_multiplier", 1.0)),
        traffic_demand=float(cfg_dict.get("traffic_demand", 1.0)),
        electricity_demand=float(cfg_dict.get("electricity_demand", 1.0)),
        water_demand=float(cfg_dict.get("water_demand", 1.0)),
        power_disruption_pct=float(cfg_dict.get("power_disruption_pct", 0.0)),
        pipeline_disruption_pct=float(cfg_dict.get("pipeline_disruption_pct", 0.0)),
        simulation_hour=float(cfg_dict.get("start_hour", 9.0)),
        duration_steps=int(cfg_dict.get("duration_steps", 30)),
    )

    traffic.reset(seed=seed, target_demand=sim_cfg.traffic_demand)
    steps = max(6, min(360, sim_cfg.duration_steps))
    incident_count = (
        len(cfg_dict.get("closed_roads", []))
        + len(cfg_dict.get("outage_zones", []))
        + len(cfg_dict.get("disrupted_pipelines", []))
    )

    time_series = []
    tr_sum = {}
    el_sum = {}
    wa_sum = {}
    health = {}

    for step_idx in range(1, steps + 1):
        sim_cfg.simulation_hour = (sim_cfg.simulation_hour + (traffic.DT_SIM_SECONDS / 3600.0)) % 24.0
        tr_sum = traffic.step(sim_cfg)
        el_sum = electricity.step(sim_cfg)
        wa_sum = water.step(sim_cfg, dt_sim_seconds=traffic.DT_SIM_SECONDS, advance_storage=True)
        health = compute_city_health_score(tr_sum, el_sum, wa_sum, incident_count)
        time_series.append({
            "step": step_idx,
            "sim_time_s": round(step_idx * traffic.DT_SIM_SECONDS, 1),
            "congestion_index": tr_sum["congestion_index"],
            "avg_travel_time_s": tr_sum["average_travel_time_s"],
            "avg_utilization_pct": tr_sum["average_road_utilization_pct"],
            "electricity_demand_mw": el_sum["total_demand_mw"],
            "electricity_supply_mw": el_sum["total_supply_mw"],
            "water_availability_pct": wa_sum["water_availability_pct"],
            "reservoir_level_pct": wa_sum["reservoir_level_pct"],
            "overall_health_score": health["overall_score"],
        })

    return {
        "is_simulated": True,
        "steps_executed": steps,
        "summary": {
            "overall_health_score": health["overall_score"],
            "city_status": health["city_status"],
            "congestion_index": tr_sum["congestion_index"],
            "average_travel_time_s": tr_sum["average_travel_time_s"],
            "average_road_utilization_pct": tr_sum["average_road_utilization_pct"],
            "total_queue_length": tr_sum["total_queue_length"],
            "active_vehicles": tr_sum["active_vehicles"],
            "rerouted_vehicles": tr_sum["rerouted_vehicles"],
            "stranded_vehicles": tr_sum["stranded_vehicles"],
            "electricity_demand_mw": el_sum["total_demand_mw"],
            "electricity_supply_mw": el_sum["total_supply_mw"],
            "electricity_deficit_mw": el_sum["estimated_deficit_mw"],
            "electricity_utilization_pct": el_sum["utilization_pct"],
            "overloaded_zones_count": len(el_sum["overloaded_zones"]),
            "water_availability_pct": wa_sum["water_availability_pct"],
            "water_shortage_lpm": wa_sum["estimated_shortage_lpm"],
            "reservoir_level_pct": wa_sum["reservoir_level_pct"],
            "affected_water_zones_count": len(wa_sum["affected_zones"]),
        },
        "traffic": tr_sum,
        "electricity": el_sum,
        "water": wa_sum,
        "time_series": time_series,
    }


def serialize_scenario(s: Scenario) -> dict[str, Any]:
    latest_res = s.results[0] if s.results else None
    return {
        "id": s.id,
        "name": s.name,
        "description": s.description,
        "configuration": s.configuration,
        "created_timestamp": s.created_timestamp.isoformat() if s.created_timestamp else None,
        "latest_result": {
            "id": latest_res.id,
            "result_timestamp": latest_res.result_timestamp.isoformat() if latest_res.result_timestamp else None,
            "simulation_metrics": latest_res.simulation_metrics,
        } if latest_res else None,
        "runs_count": len(s.results),
    }


def seed_default_scenarios(db: Session) -> None:
    existing_ids = {row[0] for row in db.query(Scenario.id).all()}
    added_any = False
    for item in DEFAULT_SCENARIOS:
        if item["id"] not in existing_ids:
            db.add(
                Scenario(
                    id=item["id"],
                    name=item["name"],
                    description=item["description"],
                    configuration=item["configuration"],
                )
            )
            added_any = True
    if added_any:
        db.commit()

    # Pre-run Scenarios A & B if they have no persisted ScenarioResult yet so Compare works immediately
    for sid in ("SCEN-A", "SCEN-B"):
        scen = db.get(Scenario, sid)
        if scen and not scen.results:
            metrics = execute_isolated_scenario(scen.configuration)
            db.add(ScenarioResult(scenario_id=scen.id, simulation_metrics=metrics))
            db.commit()


def create_scenario(db: Session, payload: ScenarioCreate) -> Scenario:
    scen = Scenario(
        id=f"SCEN-{uuid4().hex[:6].upper()}",
        name=payload.name,
        description=payload.description,
        configuration=payload.configuration.model_dump(),
    )
    db.add(scen)
    db.commit()
    db.refresh(scen)
    return scen


def clone_scenario(db: Session, source_id: str, new_name: str | None = None) -> Scenario | None:
    src = db.get(Scenario, source_id)
    if not src:
        return None
    cloned = Scenario(
        id=f"SCEN-{uuid4().hex[:6].upper()}",
        name=new_name or f"{src.name} (Clone)",
        description=src.description,
        configuration=dict(src.configuration),
    )
    db.add(cloned)
    db.commit()
    db.refresh(cloned)
    return cloned


def update_scenario(db: Session, scenario_id: str, payload: ScenarioUpdate) -> Scenario | None:
    scen = db.get(Scenario, scenario_id)
    if not scen:
        return None
    if payload.name is not None:
        scen.name = payload.name
    if payload.description is not None:
        scen.description = payload.description
    if payload.configuration is not None:
        scen.configuration = payload.configuration.model_dump()
    db.commit()
    db.refresh(scen)
    return scen


def run_and_persist_scenario(db: Session, scenario_id: str) -> tuple[Scenario, ScenarioResult] | None:
    scen = db.get(Scenario, scenario_id)
    if not scen:
        return None
    metrics = execute_isolated_scenario(scen.configuration)
    res = ScenarioResult(scenario_id=scen.id, simulation_metrics=metrics)
    db.add(res)
    db.commit()
    db.refresh(res)
    db.refresh(scen)
    return scen, res


def compare_scenarios(db: Session, baseline_id: str, target_id: str) -> dict[str, Any]:
    b_scen = db.get(Scenario, baseline_id)
    t_scen = db.get(Scenario, target_id)
    if not b_scen or not t_scen:
        raise KeyError("One or both scenario IDs not found")

    if not b_scen.results:
        _, b_res = run_and_persist_scenario(db, b_scen.id)
    else:
        b_res = b_scen.results[0]

    if not t_scen.results:
        _, t_res = run_and_persist_scenario(db, t_scen.id)
    else:
        t_res = t_scen.results[0]

    bm = b_res.simulation_metrics["summary"]
    tm = t_res.simulation_metrics["summary"]

    def _pct_change(base_val: float, mod_val: float) -> float:
        if abs(base_val) < 1e-6:
            return 0.0 if abs(mod_val) < 1e-6 else 100.0
        return round(((mod_val - base_val) / abs(base_val)) * 100.0, 1)

    metric_keys = [
        ("congestion_index", "Congestion Index", "pts"),
        ("average_travel_time_s", "Avg Travel Time", "s"),
        ("average_road_utilization_pct", "Avg Road Utilization", "%"),
        ("total_queue_length", "Total Intersection Queue", "veh"),
        ("electricity_demand_mw", "Electricity Demand", "MW"),
        ("electricity_deficit_mw", "Electricity Deficit", "MW"),
        ("water_availability_pct", "Water Availability", "%"),
        ("water_shortage_lpm", "Water Shortage", "L/min"),
        ("overall_health_score", "City Resilience Score", "pts"),
    ]

    comparisons = []
    for key, label, unit in metric_keys:
        bv = float(bm.get(key, 0.0))
        tv = float(tm.get(key, 0.0))
        comparisons.append({
            "metric": key,
            "label": label,
            "unit": unit,
            "baseline": round(bv, 2),
            "target": round(tv, 2),
            "delta": round(tv - bv, 2),
            "pct_change": _pct_change(bv, tv),
        })

    # Merge time series by step
    b_ts = b_res.simulation_metrics.get("time_series", [])
    t_ts = t_res.simulation_metrics.get("time_series", [])
    merged_ts = []
    for i in range(min(len(b_ts), len(t_ts))):
        merged_ts.append({
            "step": b_ts[i]["step"],
            "sim_time_s": b_ts[i]["sim_time_s"],
            "baseline_congestion": b_ts[i]["congestion_index"],
            "target_congestion": t_ts[i]["congestion_index"],
            "baseline_travel_time": b_ts[i]["avg_travel_time_s"],
            "target_travel_time": t_ts[i]["avg_travel_time_s"],
            "baseline_water_avail": b_ts[i]["water_availability_pct"],
            "target_water_avail": t_ts[i]["water_availability_pct"],
            "baseline_health": b_ts[i]["overall_health_score"],
            "target_health": t_ts[i]["overall_health_score"],
        })

    return {
        "is_simulated": True,
        "baseline": {
            "id": b_scen.id,
            "name": b_scen.name,
            "summary": bm,
            "electricity_zones": b_res.simulation_metrics["electricity"]["zone_breakdown"],
            "water_zones": b_res.simulation_metrics["water"]["zone_breakdown"],
        },
        "target": {
            "id": t_scen.id,
            "name": t_scen.name,
            "summary": tm,
            "electricity_zones": t_res.simulation_metrics["electricity"]["zone_breakdown"],
            "water_zones": t_res.simulation_metrics["water"]["zone_breakdown"],
        },
        "comparisons": comparisons,
        "time_series": merged_ts,
    }


def apply_scenario_to_live_engine(db: Session, engine: SimulationEngine, scenario_id: str) -> dict[str, Any] | None:
    scen = db.get(Scenario, scenario_id)
    if not scen:
        return None
    cfg = scen.configuration
    engine.reset(warm_up_steps=0, reset_infrastructure=True)
    engine.active_scenario_id = scen.id
    engine.active_scenario_name = scen.name
    engine.update_config({
        "traffic_demand": cfg.get("traffic_demand", 1.0),
        "electricity_demand": cfg.get("electricity_demand", 1.0),
        "water_demand": cfg.get("water_demand", 1.0),
        "speed_multiplier": cfg.get("speed_multiplier", 1.0),
        "simulation_hour": cfg.get("start_hour", 9.0),
        "duration_steps": cfg.get("duration_steps", 60),
        "power_disruption_pct": cfg.get("power_disruption_pct", 0.0),
        "pipeline_disruption_pct": cfg.get("pipeline_disruption_pct", 0.0),
    })
    for rid in cfg.get("closed_roads", []):
        if rid in engine.city.roads:
            engine.set_road_status(rid, "closed", 0.0)
    for rid in cfg.get("restricted_roads", []):
        if rid in engine.city.roads:
            engine.set_road_status(rid, "restricted", 0.5)
    for zid in cfg.get("outage_zones", []):
        if zid in engine.city.zones:
            engine.electricity.set_zone_outage(zid, True)
    for pid in cfg.get("disrupted_pipelines", []):
        if any(p["id"] == pid for p in engine.water.pipeline_defs):
            engine.water.set_pipeline_status(pid, True)
    return engine.step(8)
