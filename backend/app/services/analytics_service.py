from typing import Any
from app.simulation.engine import SimulationEngine


def get_traffic_analytics(engine: SimulationEngine) -> dict[str, Any]:
    state = engine.get_state_payload()
    traffic = state["traffic"]
    vehicles = state["vehicles"]
    by_type = {"car": 0, "bus": 0, "freight": 0, "emergency": 0}
    for v in vehicles:
        vt = v.get("vehicle_type", "car")
        by_type[vt] = by_type.get(vt, 0) + 1

    road_list = sorted(
        traffic["road_metrics"].values(),
        key=lambda r: r["utilization_pct"],
        reverse=True,
    )
    return {
        "is_simulated": True,
        "summary": {
            "active_vehicles": traffic["active_vehicles"],
            "congestion_index": traffic["congestion_index"],
            "average_road_utilization_pct": traffic["average_road_utilization_pct"],
            "average_travel_time_s": traffic["average_travel_time_s"],
            "freeflow_travel_time_s": traffic["freeflow_travel_time_s"],
            "total_queue_length": traffic["total_queue_length"],
            "rerouted_vehicles": traffic["rerouted_vehicles"],
            "stranded_vehicles": traffic["stranded_vehicles"],
        },
        "vehicle_distribution": [{"type": k, "count": val} for k, val in by_type.items()],
        "road_utilization": road_list,
        "congested_intersections": traffic["congested_intersections"],
        "history": engine.history[-60:],
    }


def get_electricity_analytics(engine: SimulationEngine) -> dict[str, Any]:
    state = engine.get_state_payload()
    elec = state["electricity"]
    # Also compute 24h simulated diurnal profile at current demand multiplier
    hourly_profile = []
    from app.simulation.state import SimulationConfig
    temp_cfg = SimulationConfig(**state["config"])
    for hr in range(0, 24, 2):
        temp_cfg.simulation_hour = float(hr)
        res = engine.electricity.step(temp_cfg)
        hourly_profile.append({
            "hour": f"{hr:02d}:00",
            "demand_mw": res["total_demand_mw"],
            "supply_mw": res["total_supply_mw"],
            "utilization_pct": res["utilization_pct"],
        })

    return {
        "is_simulated": True,
        "summary": {
            "total_demand_mw": elec["total_demand_mw"],
            "total_supply_mw": elec["total_supply_mw"],
            "estimated_deficit_mw": elec["estimated_deficit_mw"],
            "utilization_pct": elec["utilization_pct"],
            "reserve_margin_mw": elec["reserve_margin_mw"],
        },
        "zone_breakdown": elec["zone_breakdown"],
        "overloaded_zones": elec["overloaded_zones"],
        "generators": elec["generators"],
        "feeders": elec["feeders"],
        "hourly_profile": hourly_profile,
        "history": engine.history[-60:],
        "assumptions": elec["assumptions"],
    }


def get_water_analytics(engine: SimulationEngine) -> dict[str, Any]:
    state = engine.get_state_payload()
    water = state["water"]
    return {
        "is_simulated": True,
        "summary": {
            "total_demand_lpm": water["total_demand_lpm"],
            "total_supply_lpm": water["total_supply_lpm"],
            "estimated_shortage_lpm": water["estimated_shortage_lpm"],
            "water_availability_pct": water["water_availability_pct"],
            "reservoir_level_pct": water["reservoir_level_pct"],
            "distribution_efficiency_pct": water["distribution_efficiency_pct"],
        },
        "reservoirs": water["reservoirs"],
        "sources": water["sources"],
        "pipelines": water["pipelines"],
        "zone_breakdown": water["zone_breakdown"],
        "affected_zones": water["affected_zones"],
        "history": engine.history[-60:],
        "assumptions": water["assumptions"],
    }
