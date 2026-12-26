from typing import Any


def compute_city_health_score(
    traffic: dict[str, Any],
    electricity: dict[str, Any],
    water: dict[str, Any],
    active_incidents_count: int,
) -> dict[str, Any]:
    """Compute overall synthetic digital twin city health & resilience indicators."""
    cong_idx = float(traffic.get("congestion_index", 0.0))
    elec_deficit = float(electricity.get("estimated_deficit_mw", 0.0))
    elec_demand = max(1.0, float(electricity.get("total_demand_mw", 1.0)))
    water_avail = float(water.get("water_availability_pct", 100.0))

    traffic_health = max(0.0, 100.0 - cong_idx * 0.85)
    power_health = max(0.0, 100.0 - (elec_deficit / elec_demand) * 140.0 - len(electricity.get("overloaded_zones", [])) * 6.0)
    water_health = max(0.0, water_avail - len(water.get("affected_zones", [])) * 4.0)
    incident_penalty = min(25.0, active_incidents_count * 4.5)

    overall = max(0.0, min(100.0, (traffic_health * 0.36 + power_health * 0.32 + water_health * 0.32) - incident_penalty * 0.4))

    if overall >= 80.0:
        status = "OPTIMAL"
    elif overall >= 60.0:
        status = "STRAINED"
    elif overall >= 40.0:
        status = "DEGRADED"
    else:
        status = "CRITICAL"

    return {
        "overall_score": round(overall, 1),
        "city_status": status,
        "traffic_health_score": round(traffic_health, 1),
        "electricity_health_score": round(power_health, 1),
        "water_health_score": round(water_health, 1),
    }
