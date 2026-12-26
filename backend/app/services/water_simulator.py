import math
from typing import Any

import networkx as nx

from app.simulation.state import CityInfrastructureState, SimulationConfig


class WaterSimulator:
    """Simplified deterministic water distribution, reservoir balance & pipeline disruption model."""

    ASSUMPTIONS = [
        "Simplified hydraulic network allocation solved via minimum-cost maximum flow over the trunk & cross-tie pipeline graph, prioritizing critical zones.",
        "Transient water-hammer waves, Darcy-Weisbach friction headloss, and elevation pressure gradients are simplified to pipe flow capacity limits.",
        "Reservoirs buffer short-term supply shortfalls and recharge when source production exceeds municipal demand.",
    ]

    def __init__(self, city: CityInfrastructureState):
        self.city = city
        self.disrupted_pipelines: set[str] = set()
        self.zone_demand_boosts: dict[str, float] = {}

        self.reservoirs = {
            "RES-HIGHLAND": {
                "id": "RES-HIGHLAND",
                "name": "Highland Primary Reservoir",
                "zone_id": "Z-UTIL-NW",
                "capacity_ml": 12.0,
                "level_ml": 9.84,  # 82%
                "max_outflow_lpm": 48000.0,
                "x": -145.0,
                "z": -95.0,
            },
            "RES-CIVIC": {
                "id": "RES-CIVIC",
                "name": "Civic Balance Tank",
                "zone_id": "Z-PUB-SW",
                "capacity_ml": 5.0,
                "level_ml": 3.90,  # 78%
                "max_outflow_lpm": 26000.0,
                "x": -40.0,
                "z": 100.0,
            },
        }

        self.sources = [
            {"id": "WS-RIVER", "name": "Aurelia River Intake", "capacity_lpm": 52000.0, "to_node": "RES-HIGHLAND"},
            {"id": "WS-AQUIFER", "name": "South Aquifer Wellfield", "capacity_lpm": 26000.0, "to_node": "RES-CIVIC"},
        ]

        self.pipeline_defs = [
            {"id": "P01", "name": "Highland-Northgate Trunk", "from": "RES-HIGHLAND", "to": "Z-RES-N", "capacity_lpm": 18500.0},
            {"id": "P02", "name": "Highland-Westbrook Main", "from": "RES-HIGHLAND", "to": "Z-RES-W", "capacity_lpm": 15000.0},
            {"id": "P03", "name": "Highland Utility Service", "from": "RES-HIGHLAND", "to": "Z-UTIL-NW", "capacity_lpm": 5000.0},
            {"id": "P04", "name": "Central CBD Primary Main", "from": "RES-HIGHLAND", "to": "Z-CBD", "capacity_lpm": 14500.0},
            {"id": "P05", "name": "East Innovation Aqueduct", "from": "Z-CBD", "to": "Z-TECH-E", "capacity_lpm": 11000.0},
            {"id": "P06", "name": "Civic-Medical Critical Pipe", "from": "RES-CIVIC", "to": "Z-PUB-SW", "capacity_lpm": 12000.0},
            {"id": "P07", "name": "Civic-Harbor Industrial Main", "from": "RES-CIVIC", "to": "Z-IND-SE", "capacity_lpm": 16500.0},
            {"id": "P08", "name": "Civic-Riverfront Park Line", "from": "RES-CIVIC", "to": "Z-PARK-C", "capacity_lpm": 5500.0},
            {"id": "P09", "name": "Midtown Cross-Tie Backup", "from": "RES-CIVIC", "to": "Z-CBD", "capacity_lpm": 5200.0},
            {"id": "P10", "name": "North-East Interconnect", "from": "Z-RES-N", "to": "Z-TECH-E", "capacity_lpm": 4800.0},
            {"id": "P11", "name": "Highland-Civic Transfer Main", "from": "RES-HIGHLAND", "to": "RES-CIVIC", "capacity_lpm": 10000.0},
            {"id": "P12", "name": "West-Medical Loop Pipe", "from": "Z-RES-W", "to": "Z-PUB-SW", "capacity_lpm": 4500.0},
        ]

    def reset(self) -> None:
        self.disrupted_pipelines.clear()
        self.zone_demand_boosts.clear()
        self.reservoirs["RES-HIGHLAND"]["level_ml"] = 9.84
        self.reservoirs["RES-CIVIC"]["level_ml"] = 3.90

    def set_pipeline_status(self, pipeline_id: str, disrupted: bool) -> dict[str, Any]:
        match = next((p for p in self.pipeline_defs if p["id"] == pipeline_id), None)
        if not match:
            raise KeyError(f"Pipeline '{pipeline_id}' not found")
        if disrupted:
            self.disrupted_pipelines.add(pipeline_id)
        else:
            self.disrupted_pipelines.discard(pipeline_id)
        return match

    def set_zone_demand_boost(self, zone_id: str, multiplier: float) -> None:
        if multiplier <= 1.0:
            self.zone_demand_boosts.pop(zone_id, None)
        else:
            self.zone_demand_boosts[zone_id] = multiplier

    def _diurnal_water_factor(self, zone_type: str, hour: float) -> float:
        h = hour % 24.0
        morning = 0.30 * math.exp(-((h - 7.5) ** 2) / 8.0)
        evening = 0.25 * math.exp(-((h - 19.5) ** 2) / 10.0)
        if zone_type == "industrial":
            return 0.78 + 0.28 * math.exp(-((h - 13.0) ** 2) / 32.0)
        return 0.68 + morning + evening

    def step(self, config: SimulationConfig, dt_sim_seconds: float = 5.0, advance_storage: bool = True) -> dict[str, Any]:
        disruption_ratio = max(0.0, min(0.9, config.pipeline_disruption_pct / 100.0))

        source_inflows = {
            "RES-HIGHLAND": self.sources[0]["capacity_lpm"] * (1.0 - disruption_ratio * 0.75),
            "RES-CIVIC": self.sources[1]["capacity_lpm"] * (1.0 - disruption_ratio * 0.75),
        }

        res_avail = {}
        for rid, rinfo in self.reservoirs.items():
            level_pct = rinfo["level_ml"] / rinfo["capacity_ml"]
            buffer_bonus = rinfo["max_outflow_lpm"] * 0.35 * max(0.0, level_pct - 0.1)
            eff_max = min(rinfo["max_outflow_lpm"], source_inflows[rid] + buffer_bonus)
            res_avail[rid] = eff_max * (1.0 - disruption_ratio * 0.5)

        zone_demands: dict[str, float] = {}
        for zid, zone in self.city.zones.items():
            factor = self._diurnal_water_factor(zone.zone_type, config.simulation_hour)
            boost = self.zone_demand_boosts.get(zid, 1.0)
            zone_demands[zid] = zone.base_water_lpm * factor * config.water_demand * boost

        # Solve hydraulic allocation using pure-Python NetworkX max_flow_min_cost
        # Scale capacities to integer L/min for exact discrete flow solver
        fg = nx.DiGraph()
        src_node = "__SOURCE__"
        sink_node = "__SINK__"

        for rid, cap in res_avail.items():
            fg.add_edge(src_node, rid, capacity=max(0, int(round(cap))), weight=1)

        for p in self.pipeline_defs:
            if p["id"] in self.disrupted_pipelines:
                eff_cap = 0
            else:
                eff_cap = max(0, int(round(p["capacity_lpm"] * (1.0 - disruption_ratio * 0.55))))
            if eff_cap > 0:
                fg.add_edge(p["from"], p["to"], capacity=eff_cap, weight=2)

        zone_ids = sorted(self.city.zones.keys())
        for zid in zone_ids:
            prio = self.city.zones[zid].priority
            # Negative weight? networkx min_cost_flow doesn't want negative cycle, and max_flow_min_cost
            # maximizes total flow first then minimizes cost! So lower weight = preferred delivery!
            delivery_cost = prio * 10
            fg.add_edge(zid, sink_node, capacity=max(0, int(round(zone_demands[zid]))), weight=delivery_cost)

        flow_dict = nx.max_flow_min_cost(fg, src_node, sink_node) if (src_node in fg and sink_node in fg) else {}

        pipe_flows: list[float] = []
        for p in self.pipeline_defs:
            f_val = float(flow_dict.get(p["from"], {}).get(p["to"], 0.0)) if p["id"] not in self.disrupted_pipelines else 0.0
            pipe_flows.append(f_val)

        delivered_map: dict[str, float] = {}
        for zid in zone_ids:
            delivered_map[zid] = float(flow_dict.get(zid, {}).get(sink_node, 0.0))

        if advance_storage:
            dt_min = dt_sim_seconds / 60.0
            for rid, rinfo in self.reservoirs.items():
                net_out = sum(
                    pipe_flows[i] if p["from"] == rid else (-pipe_flows[i] if p["to"] == rid else 0.0)
                    for i, p in enumerate(self.pipeline_defs)
                )
                delta_l = (source_inflows[rid] - net_out) * dt_min
                new_ml = max(0.6, min(rinfo["capacity_ml"], rinfo["level_ml"] + delta_l / 1_000_000.0))
                rinfo["level_ml"] = new_ml

        zone_breakdown: list[dict[str, Any]] = []
        affected_zones: list[dict[str, Any]] = []
        total_demand = 0.0
        total_delivered = 0.0

        for zid in zone_ids:
            zone = self.city.zones[zid]
            demand = zone_demands[zid]
            delivered = min(demand, delivered_map[zid])
            shortage = max(0.0, demand - delivered)
            avail_pct = (delivered / max(0.1, demand)) * 100.0
            status = "normal" if avail_pct >= 96.0 else ("strained" if avail_pct >= 75.0 else "shortage")

            total_demand += demand
            total_delivered += delivered

            entry = {
                "zone_id": zid,
                "zone_name": zone.name,
                "zone_type": zone.zone_type,
                "priority": zone.priority,
                "demand_lpm": round(demand, 1),
                "allocated_lpm": round(delivered, 1),
                "shortage_lpm": round(shortage, 1),
                "availability_pct": round(avail_pct, 1),
                "status": status,
            }
            zone_breakdown.append(entry)
            if shortage > 50.0 or avail_pct < 96.0:
                affected_zones.append(entry)

        pipelines_out = []
        for i, p in enumerate(self.pipeline_defs):
            disrupted = p["id"] in self.disrupted_pipelines
            eff_cap = 0.0 if disrupted else p["capacity_lpm"] * (1.0 - disruption_ratio * 0.55)
            flow = float(pipe_flows[i])
            pipelines_out.append({
                "id": p["id"],
                "name": p["name"],
                "from_node": p["from"],
                "to_node": p["to"],
                "capacity_lpm": round(p["capacity_lpm"], 1),
                "effective_capacity_lpm": round(eff_cap, 1),
                "flow_lpm": round(flow, 1),
                "utilization_pct": round((flow / max(1.0, p["capacity_lpm"])) * 100.0, 1),
                "status": "disrupted" if disrupted else ("strained" if flow > eff_cap * 0.9 else "operational"),
            })

        reservoirs_out = []
        for rid, rinfo in self.reservoirs.items():
            lvl_pct = (rinfo["level_ml"] / rinfo["capacity_ml"]) * 100.0
            reservoirs_out.append({
                "id": rid,
                "name": rinfo["name"],
                "zone_id": rinfo["zone_id"],
                "capacity_ml": rinfo["capacity_ml"],
                "level_ml": round(rinfo["level_ml"], 3),
                "level_pct": round(lvl_pct, 1),
                "x": rinfo["x"],
                "z": rinfo["z"],
            })

        total_cap_ml = sum(r["capacity_ml"] for r in self.reservoirs.values())
        total_lvl_ml = sum(r["level_ml"] for r in self.reservoirs.values())
        overall_res_pct = (total_lvl_ml / total_cap_ml) * 100.0
        overall_avail_pct = (total_delivered / max(0.1, total_demand)) * 100.0
        shortage_lpm = max(0.0, total_demand - total_delivered)

        total_source_inflow = sum(source_inflows.values())
        dist_efficiency = min(100.0, (total_delivered / max(1.0, total_demand)) * 100.0)

        return {
            "total_demand_lpm": round(total_demand, 1),
            "total_supply_lpm": round(total_delivered, 1),
            "total_source_capacity_lpm": round(total_source_inflow, 1),
            "estimated_shortage_lpm": round(shortage_lpm, 1),
            "water_availability_pct": round(overall_avail_pct, 1),
            "reservoir_level_pct": round(overall_res_pct, 1),
            "distribution_efficiency_pct": round(dist_efficiency, 1),
            "reservoirs": reservoirs_out,
            "sources": [
                {"id": s["id"], "name": s["name"], "capacity_lpm": s["capacity_lpm"], "active_inflow_lpm": round(source_inflows[s["to_node"]], 1), "to_node": s["to_node"]}
                for s in self.sources
            ],
            "pipelines": pipelines_out,
            "zone_breakdown": zone_breakdown,
            "affected_zones": affected_zones,
            "assumptions": self.ASSUMPTIONS,
        }
