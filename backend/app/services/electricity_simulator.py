import math
from typing import Any

from app.simulation.state import CityInfrastructureState, SimulationConfig


class ElectricitySimulator:
    """Simplified deterministic urban electricity demand, generation & feeder dispatch model."""

    ASSUMPTIONS = [
        "Simplified DC-flow nodal balance: reactive power, transient frequency, and phase angles are omitted.",
        "Diurnal demand curves scale base zone loads smoothly across 24 hours (peak commercial 14:00, residential 20:00).",
        "Priority-1 public infrastructure (Hospital, Reservoir/Grid Control) receives dispatch allocation before commercial/industrial loads during supply deficits.",
        "Solar PV generation peaks between 11:00 and 15:00 with a 12 MW battery buffer; baseload and reserve units cover remaining dispatch.",
    ]

    def __init__(self, city: CityInfrastructureState):
        self.city = city
        self.zone_outages: set[str] = set()
        self.zone_demand_boosts: dict[str, float] = {}

        # Define network feeders (source/substation -> zone)
        self.feeders = [
            {"id": "FEED-01", "name": "Highland-CBD 132kV Trunk", "from_id": "GEN-MAIN", "to_zone": "Z-CBD", "capacity_mw": 68.0},
            {"id": "FEED-02", "name": "Northgate Residential Feeder", "from_id": "GEN-MAIN", "to_zone": "Z-RES-N", "capacity_mw": 46.0},
            {"id": "FEED-03", "name": "Westbrook Garden Feeder", "from_id": "GEN-SOLAR", "to_zone": "Z-RES-W", "capacity_mw": 36.0},
            {"id": "FEED-04", "name": "Eastside Tech Corridor", "from_id": "GEN-MAIN", "to_zone": "Z-TECH-E", "capacity_mw": 54.0},
            {"id": "FEED-05", "name": "Harbor Industrial Line", "from_id": "GEN-RESERVE", "to_zone": "Z-IND-SE", "capacity_mw": 58.0},
            {"id": "FEED-06", "name": "Medical Critical Dual-Feed", "from_id": "GEN-MAIN", "to_zone": "Z-PUB-SW", "capacity_mw": 34.0},
            {"id": "FEED-07", "name": "Highland Utility Tie", "from_id": "GEN-SOLAR", "to_zone": "Z-UTIL-NW", "capacity_mw": 18.0},
            {"id": "FEED-08", "name": "Riverfront Civic Feeder", "from_id": "GEN-RESERVE", "to_zone": "Z-PARK-C", "capacity_mw": 10.0},
        ]

    def set_zone_outage(self, zone_id: str, active: bool) -> None:
        if active:
            self.zone_outages.add(zone_id)
        else:
            self.zone_outages.discard(zone_id)

    def set_zone_demand_boost(self, zone_id: str, multiplier: float) -> None:
        if multiplier <= 1.0:
            self.zone_demand_boosts.pop(zone_id, None)
        else:
            self.zone_demand_boosts[zone_id] = multiplier

    def _diurnal_factor(self, zone_type: str, hour: float) -> float:
        h = hour % 24.0
        if zone_type == "commercial":
            peak = math.exp(-((h - 14.0) ** 2) / 24.0)
            return 0.55 + 0.65 * peak
        if zone_type == "residential":
            morning = 0.28 * math.exp(-((h - 8.0) ** 2) / 10.0)
            evening = 0.62 * math.exp(-((h - 20.0) ** 2) / 14.0)
            return 0.52 + morning + evening
        if zone_type == "industrial":
            shift = math.exp(-((h - 12.5) ** 2) / 36.0)
            return 0.70 + 0.40 * shift
        if zone_type == "public_infrastructure":
            return 0.85 + 0.18 * math.exp(-((h - 13.0) ** 2) / 30.0)
        return 0.65 + 0.35 * math.exp(-((h - 18.0) ** 2) / 20.0)

    def _solar_factor(self, hour: float) -> float:
        h = hour % 24.0
        if h < 6.0 or h > 19.0:
            return 0.0
        return max(0.0, math.sin(math.pi * (h - 6.0) / 13.0))

    def step(self, config: SimulationConfig) -> dict[str, Any]:
        disruption_ratio = max(0.0, min(0.9, config.power_disruption_pct / 100.0))
        solar_f = self._solar_factor(config.simulation_hour)

        generators = [
            {
                "id": "GEN-MAIN",
                "name": "Aurelia Baseload Station",
                "kind": "thermal_clean",
                "capacity_mw": 150.0,
                "available_mw": round(150.0 * (1.0 - disruption_ratio), 2),
                "x": -160.0,
                "z": -135.0,
            },
            {
                "id": "GEN-SOLAR",
                "name": "Highland Solar & Battery",
                "kind": "solar_storage",
                "capacity_mw": 57.0,
                "available_mw": round((45.0 * solar_f + 12.0) * (1.0 - disruption_ratio * 0.5), 2),
                "x": -115.0,
                "z": -135.0,
            },
            {
                "id": "GEN-RESERVE",
                "name": "Harbor Peaker & Reserve",
                "kind": "reserve_gas",
                "capacity_mw": 45.0,
                "available_mw": round(45.0 * (1.0 - disruption_ratio * 0.8), 2),
                "x": 165.0,
                "z": 115.0,
            },
        ]
        total_supply_mw = sum(g["available_mw"] for g in generators)
        total_capacity_mw = sum(g["capacity_mw"] for g in generators)

        # Compute zone demands sorted by priority (1 first)
        feeder_map = {f["to_zone"]: f for f in self.feeders}
        zone_requests = []
        for zid, zone in self.city.zones.items():
            diurnal = self._diurnal_factor(zone.zone_type, config.simulation_hour)
            boost = self.zone_demand_boosts.get(zid, 1.0)
            demand_mw = zone.base_power_mw * diurnal * config.electricity_demand * boost
            zone_requests.append((zone.priority, zid, zone, demand_mw))

        zone_requests.sort(key=lambda item: (item[0], item[1]))
        remaining_supply = total_supply_mw

        zone_breakdown: list[dict[str, Any]] = []
        overloaded_zones: list[dict[str, Any]] = []
        feeder_states: list[dict[str, Any]] = []

        total_demand_mw = 0.0
        total_delivered_mw = 0.0

        for priority, zid, zone, demand_mw in zone_requests:
            feeder = feeder_map[zid]
            feeder_cap = feeder["capacity_mw"]
            has_outage = zid in self.zone_outages

            if has_outage:
                # Substation outage cuts feeder capacity to emergency backup only (10%)
                effective_cap = min(feeder_cap * 0.12, demand_mw)
            else:
                effective_cap = feeder_cap

            deliverable = min(demand_mw, effective_cap, max(0.0, remaining_supply))
            remaining_supply = max(0.0, remaining_supply - deliverable)
            deficit_mw = max(0.0, demand_mw - deliverable)
            load_vs_feeder_pct = (demand_mw / max(0.1, feeder_cap)) * 100.0
            supply_adequacy_pct = (deliverable / max(0.1, demand_mw)) * 100.0

            status = "normal"
            if has_outage or deficit_mw > 0.5:
                status = "deficit" if deficit_mw > 0.5 else "outage"
            elif load_vs_feeder_pct > 90.0:
                status = "overloaded"
            elif load_vs_feeder_pct > 75.0:
                status = "elevated"

            total_demand_mw += demand_mw
            total_delivered_mw += deliverable

            entry = {
                "zone_id": zid,
                "zone_name": zone.name,
                "zone_type": zone.zone_type,
                "priority": priority,
                "demand_mw": round(demand_mw, 2),
                "allocated_mw": round(deliverable, 2),
                "deficit_mw": round(deficit_mw, 2),
                "feeder_capacity_mw": feeder_cap,
                "utilization_pct": round(load_vs_feeder_pct, 1),
                "supply_adequacy_pct": round(supply_adequacy_pct, 1),
                "status": status,
                "outage_active": has_outage,
            }
            zone_breakdown.append(entry)

            if status in ("overloaded", "deficit", "outage"):
                overloaded_zones.append(entry)

            feeder_states.append({
                "id": feeder["id"],
                "name": feeder["name"],
                "from_id": feeder["from_id"],
                "to_zone": zid,
                "capacity_mw": feeder_cap,
                "flow_mw": round(deliverable, 2),
                "demand_mw": round(demand_mw, 2),
                "utilization_pct": round((deliverable / max(0.1, feeder_cap)) * 100.0, 1),
                "status": status,
            })

        total_deficit_mw = max(0.0, total_demand_mw - total_delivered_mw)
        grid_utilization_pct = (total_demand_mw / max(0.1, total_supply_mw)) * 100.0

        return {
            "total_demand_mw": round(total_demand_mw, 2),
            "total_supply_mw": round(total_supply_mw, 2),
            "total_capacity_mw": round(total_capacity_mw, 2),
            "total_delivered_mw": round(total_delivered_mw, 2),
            "estimated_deficit_mw": round(total_deficit_mw, 2),
            "utilization_pct": round(grid_utilization_pct, 1),
            "reserve_margin_mw": round(total_supply_mw - total_delivered_mw, 2),
            "overloaded_zones": overloaded_zones,
            "zone_breakdown": sorted(zone_breakdown, key=lambda x: x["zone_id"]),
            "generators": generators,
            "feeders": feeder_states,
            "assumptions": self.ASSUMPTIONS,
        }
