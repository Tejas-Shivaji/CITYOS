import copy
import threading
from datetime import datetime, timezone
from typing import Any

from app.config import settings
from app.services.city_generator import generate_demo_city
from app.services.electricity_simulator import ElectricitySimulator
from app.services.road_network import RoadNetworkService
from app.services.traffic_simulator import TrafficSimulator
from app.services.water_simulator import WaterSimulator
from app.simulation.metrics import compute_city_health_score
from app.simulation.state import SimulationConfig


class SimulationEngine:
    """Thread-safe unified Digital Twin simulation orchestrator."""

    def __init__(self, seed: int = settings.default_seed):
        self._lock = threading.RLock()
        self.seed = seed
        self.city = generate_demo_city(seed=seed)
        self.network = RoadNetworkService(self.city)
        self.traffic = TrafficSimulator(self.city, self.network, seed=seed)
        self.electricity = ElectricitySimulator(self.city)
        self.water = WaterSimulator(self.city)

        self.config = SimulationConfig()
        self.status: str = "paused"  # paused | running
        self.step_count: int = 0
        self.sim_time_s: float = 0.0
        self.active_scenario_id: str | None = "SCEN-A"
        self.active_scenario_name: str = "Normal Weekday Traffic"
        self.active_incidents: list[dict[str, Any]] = []
        self.manual_road_overrides: dict[str, str] = {}
        self.history: list[dict[str, Any]] = []

        self.latest_traffic: dict[str, Any] = {}
        self.latest_electricity: dict[str, Any] = {}
        self.latest_water: dict[str, Any] = {}
        self.latest_health: dict[str, Any] = {}

        self.reset(warm_up_steps=10)

    def reset(self, warm_up_steps: int = 10, reset_infrastructure: bool = True) -> dict[str, Any]:
        with self._lock:
            if reset_infrastructure:
                for rid in self.city.roads:
                    self.network.set_road_status(rid, "open", 1.0)
                self.manual_road_overrides.clear()
                self.electricity.zone_outages.clear()
                self.electricity.zone_demand_boosts.clear()
                self.water.reset()
                self.config = SimulationConfig()
                self.active_incidents.clear()
            self.step_count = 0
            self.sim_time_s = 0.0
            self.history.clear()
            self.traffic.reset(seed=self.seed, target_demand=self.config.traffic_demand)
            self._evaluate_all(advance_storage=False)
            if warm_up_steps > 0:
                self.step(warm_up_steps)
            return self.get_state_payload()

    def start(self) -> dict[str, Any]:
        with self._lock:
            self.status = "running"
            return self.get_state_payload()

    def pause(self) -> dict[str, Any]:
        with self._lock:
            self.status = "paused"
            return self.get_state_payload()

    def update_config(self, updates: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            for k, v in updates.items():
                if v is not None and hasattr(self.config, k):
                    setattr(self.config, k, v)
            self._evaluate_all(advance_storage=False)
            return self.get_state_payload()

    def set_road_status(self, road_id: str, status: str, capacity_factor: float | None = None, record_manual: bool = True) -> dict[str, Any]:
        with self._lock:
            self.network.set_road_status(road_id, status, capacity_factor)
            if record_manual:
                if status == "open":
                    self.manual_road_overrides.pop(road_id, None)
                else:
                    self.manual_road_overrides[road_id] = status
            reroute_stats = self.traffic.handle_network_change()
            self._evaluate_all(advance_storage=False)
            return {
                "road": self.city.roads[road_id].to_dict(),
                "reroute_stats": reroute_stats,
                "network": self.network.network_summary(),
            }

    def set_pipeline_status(self, pipeline_id: str, disrupted: bool) -> dict[str, Any]:
        with self._lock:
            pipe = self.water.set_pipeline_status(pipeline_id, disrupted)
            self._evaluate_all(advance_storage=False)
            return {"pipeline": pipe, "water": self.latest_water}

    def sync_incidents(self, incidents: list[dict[str, Any]]) -> None:
        """Apply all active persisted incidents onto simulation infrastructure deterministically."""
        with self._lock:
            self.active_incidents = [i for i in incidents if i.get("status") == "active"]
            # Reset road statuses, then re-apply manual road overrides before active incidents
            for rid in self.city.roads:
                self.network.set_road_status(rid, "open", 1.0)
            for rid, m_status in self.manual_road_overrides.items():
                if rid in self.city.roads:
                    self.network.set_road_status(rid, m_status)
            self.electricity.zone_outages.clear()
            self.electricity.zone_demand_boosts.clear()
            self.water.disrupted_pipelines.clear()
            self.water.zone_demand_boosts.clear()

            for inc in self.active_incidents:
                cat = inc.get("category")
                target = inc.get("affected_infrastructure", "")
                sev = inc.get("severity", "high")
                if cat == "road_closure" and target in self.city.roads:
                    self.network.set_road_status(target, "closed", 0.0)
                elif cat == "traffic_accident" and target in self.city.roads:
                    cap_f = 0.25 if sev == "critical" else (0.40 if sev == "high" else 0.60)
                    self.network.set_road_status(target, "restricted", cap_f)
                elif cat == "infrastructure_maintenance" and target in self.city.roads:
                    self.network.set_road_status(target, "restricted", 0.50)
                elif cat == "power_outage" and target in self.city.zones:
                    self.electricity.set_zone_outage(target, True)
                elif cat == "pipeline_failure":
                    if target in {p["id"] for p in self.water.pipeline_defs}:
                        self.water.set_pipeline_status(target, True)
                    elif target in self.city.zones:
                        for p in self.water.pipeline_defs:
                            if p["to"] == target:
                                self.water.set_pipeline_status(p["id"], True)
                elif cat == "high_demand_event" and target in self.city.zones:
                    boost = 1.65 if sev in ("high", "critical") else 1.35
                    self.electricity.set_zone_demand_boost(target, boost)
                    self.water.set_zone_demand_boost(target, boost)

            self.traffic.handle_network_change()
            self._evaluate_all(advance_storage=False)

    def _evaluate_all(self, advance_storage: bool = False) -> None:
        self.latest_traffic = self.traffic._recompute_road_and_node_metrics()
        self.latest_electricity = self.electricity.step(self.config)
        self.latest_water = self.water.step(
            self.config, dt_sim_seconds=self.traffic.DT_SIM_SECONDS, advance_storage=advance_storage
        )
        self.latest_health = compute_city_health_score(
            self.latest_traffic, self.latest_electricity, self.latest_water, len(self.active_incidents)
        )

    def step(self, steps: int = 1) -> dict[str, Any]:
        with self._lock:
            for _ in range(steps):
                self.step_count += 1
                self.sim_time_s += self.traffic.DT_SIM_SECONDS
                # Advance simulated hour subtly (1 sim minute per 12 steps = 60s)
                self.config.simulation_hour = (self.config.simulation_hour + (self.traffic.DT_SIM_SECONDS / 3600.0)) % 24.0
                self.latest_traffic = self.traffic.step(self.config)
                self.latest_electricity = self.electricity.step(self.config)
                self.latest_water = self.water.step(
                    self.config, dt_sim_seconds=self.traffic.DT_SIM_SECONDS, advance_storage=True
                )
                self.latest_health = compute_city_health_score(
                    self.latest_traffic, self.latest_electricity, self.latest_water, len(self.active_incidents)
                )
                self.history.append({
                    "step": self.step_count,
                    "sim_time_s": round(self.sim_time_s, 1),
                    "sim_hour": round(self.config.simulation_hour, 2),
                    "congestion_index": self.latest_traffic["congestion_index"],
                    "avg_utilization_pct": self.latest_traffic["average_road_utilization_pct"],
                    "avg_travel_time_s": self.latest_traffic["average_travel_time_s"],
                    "active_vehicles": self.latest_traffic["active_vehicles"],
                    "total_queue_length": self.latest_traffic["total_queue_length"],
                    "electricity_demand_mw": self.latest_electricity["total_demand_mw"],
                    "electricity_supply_mw": self.latest_electricity["total_supply_mw"],
                    "electricity_utilization_pct": self.latest_electricity["utilization_pct"],
                    "water_demand_lpm": self.latest_water["total_demand_lpm"],
                    "water_supply_lpm": self.latest_water["total_supply_lpm"],
                    "water_availability_pct": self.latest_water["water_availability_pct"],
                    "reservoir_level_pct": self.latest_water["reservoir_level_pct"],
                    "overall_health_score": self.latest_health["overall_score"],
                })
                if len(self.history) > 180:
                    self.history.pop(0)
            return self.get_state_payload()

    def get_state_payload(self) -> dict[str, Any]:
        with self._lock:
            return {
                "is_simulated": True,
                "city_name": self.city.city_name,
                "status": self.status,
                "step_count": self.step_count,
                "sim_time_s": round(self.sim_time_s, 1),
                "progress_pct": round(min(100.0, (self.step_count / max(1, self.config.duration_steps)) * 100.0), 1),
                "active_scenario_id": self.active_scenario_id,
                "active_scenario_name": self.active_scenario_name,
                "config": self.config.to_dict(),
                "health": self.latest_health,
                "traffic": self.latest_traffic,
                "electricity": self.latest_electricity,
                "water": self.latest_water,
                "vehicles": [v.to_dict() for v in self.traffic.vehicles],
                "roads_status": {rid: r.to_dict() for rid, r in self.city.roads.items()},
                "active_incidents_count": len(self.active_incidents),
                "active_incidents": self.active_incidents,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }

    def compare_road_closure(self, road_id: str, steps: int = 30) -> dict[str, Any]:
        """Run isolated deterministic baseline vs closed-road comparison for exact counterfactual impact."""
        with self._lock:
            if road_id not in self.city.roads:
                raise KeyError(f"Road '{road_id}' not found")
            target_road = self.city.roads[road_id]

            base_cfg = copy.deepcopy(self.config)

            def _run_isolated(close_target: bool):
                sim_city = generate_demo_city(seed=self.seed)
                sim_net = RoadNetworkService(sim_city)
                for rid, road in self.city.roads.items():
                    if rid == road_id:
                        sim_net.set_road_status(rid, "closed" if close_target else "open", 0.0 if close_target else 1.0)
                    else:
                        sim_net.set_road_status(rid, road.status, road.capacity_factor)
                sim_traffic = TrafficSimulator(sim_city, sim_net, seed=self.seed)
                sim_traffic.reset(seed=self.seed, target_demand=base_cfg.traffic_demand)
                for _ in range(steps):
                    summary = sim_traffic.step(base_cfg)
                return sim_city, sim_net, sim_traffic, summary

            base_city, base_net, base_tr, base_sum = _run_isolated(close_target=False)
            mod_city, mod_net, mod_tr, mod_sum = _run_isolated(close_target=True)

            # Inspect concrete O-D routes traversing target_road in baseline
            changed_routes = []
            sample_ods = [
                ("N03", "N18"),
                ("N08", "N13"),
                ("N02", "N19"),
                ("N07", "N14"),
                ("N06", "N15"),
                ("N12", "N09"),
                ("N16", "N04"),
                ("N20", "N21"),
                ("N03", "N21"),
                ("N18", "N20"),
            ]
            # Also include paths guaranteed to use road's endpoints
            u_end, v_end = target_road.source_node, target_road.destination_node
            if (u_end, v_end) not in sample_ods:
                sample_ods.insert(0, (u_end, v_end))

            unreachable_count = 0
            for o, d in sample_ods:
                p_before = base_tr.optimizer.compute_route(o, d)
                if not p_before:
                    continue
                roads_before = base_tr.optimizer.path_road_ids(p_before)
                if road_id not in roads_before:
                    continue
                t_before = base_tr.optimizer.path_travel_time(p_before)
                p_after = mod_tr.optimizer.compute_route(o, d)
                if p_after is None:
                    unreachable_count += 1
                    changed_routes.append({
                        "origin": o,
                        "destination": d,
                        "origin_name": base_city.nodes[o].name,
                        "destination_name": base_city.nodes[d].name,
                        "before_path": p_before,
                        "before_roads": roads_before,
                        "after_path": None,
                        "after_roads": [],
                        "travel_time_before_s": round(t_before, 1),
                        "travel_time_after_s": None,
                        "delay_delta_s": None,
                        "status": "NO_ALTERNATE_PATH",
                    })
                else:
                    t_after = mod_tr.optimizer.path_travel_time(p_after)
                    changed_routes.append({
                        "origin": o,
                        "destination": d,
                        "origin_name": base_city.nodes[o].name,
                        "destination_name": base_city.nodes[d].name,
                        "before_path": p_before,
                        "before_roads": roads_before,
                        "after_path": p_after,
                        "after_roads": mod_tr.optimizer.path_road_ids(p_after),
                        "travel_time_before_s": round(t_before, 1),
                        "travel_time_after_s": round(t_after, 1),
                        "delay_delta_s": round(t_after - t_before, 1),
                        "status": "REROUTED",
                    })

            # Road density deltas
            road_deltas = []
            for rid in base_city.roads:
                bm = base_sum["road_metrics"][rid]
                am = mod_sum["road_metrics"][rid]
                delta_u = round(am["utilization_pct"] - bm["utilization_pct"], 1)
                if abs(delta_u) >= 0.1 or rid == road_id:
                    road_deltas.append({
                        "road_id": rid,
                        "name": bm["name"],
                        "before_utilization_pct": bm["utilization_pct"],
                        "after_utilization_pct": am["utilization_pct"],
                        "delta_utilization_pct": delta_u,
                        "before_vehicles": bm["vehicle_count"],
                        "after_vehicles": am["vehicle_count"],
                        "status": am["status"],
                    })
            road_deltas.sort(key=lambda x: abs(x["delta_utilization_pct"]), reverse=True)

            # Affected intersections
            base_int_map = {x["node_id"]: x for x in base_sum["congested_intersections"]}
            mod_int_map = {x["node_id"]: x for x in mod_sum["congested_intersections"]}
            affected_ints = []
            for nid, node in mod_city.nodes.items():
                # Compute from full node_queues
                bq = base_tr.node_queues.get(nid, 0)
                aq = mod_tr.node_queues.get(nid, 0)
                b_sc = base_int_map.get(nid, {}).get("congestion_score", 0.0)
                a_sc = mod_int_map.get(nid, {}).get("congestion_score", 0.0)
                if bq != aq or abs(a_sc - b_sc) > 1.0 or nid in (u_end, v_end):
                    affected_ints.append({
                        "node_id": nid,
                        "name": node.name,
                        "queue_before": bq,
                        "queue_after": aq,
                        "queue_delta": aq - bq,
                        "congestion_score_after": a_sc,
                    })
            affected_ints.sort(key=lambda x: abs(x["queue_delta"]) + x["queue_after"], reverse=True)

            alt_exists = mod_tr.optimizer.compute_route(u_end, v_end) is not None
            disruption_msg = (
                f"Alternate detour corridors available; {len([c for c in changed_routes if c['status']=='REROUTED'])} sampled O-D corridors redistributed."
                if alt_exists
                else f"DISRUPTION WARNING: '{target_road.name}' ({road_id}) is a topological cut-edge; NO alternate path exists between {u_end} and {v_end}."
            )

            return {
                "road_id": road_id,
                "road_name": target_road.name,
                "source_node": u_end,
                "destination_node": v_end,
                "alternate_routes_available": alt_exists,
                "unreachable_od_count": unreachable_count,
                "disruption_summary": disruption_msg,
                "before_metrics": {
                    "congestion_index": base_sum["congestion_index"],
                    "average_travel_time_s": base_sum["average_travel_time_s"],
                    "average_road_utilization_pct": base_sum["average_road_utilization_pct"],
                    "total_queue_length": base_sum["total_queue_length"],
                    "stranded_vehicles": base_sum["stranded_vehicles"],
                },
                "after_metrics": {
                    "congestion_index": mod_sum["congestion_index"],
                    "average_travel_time_s": mod_sum["average_travel_time_s"],
                    "average_road_utilization_pct": mod_sum["average_road_utilization_pct"],
                    "total_queue_length": mod_sum["total_queue_length"],
                    "stranded_vehicles": mod_sum["stranded_vehicles"],
                },
                "deltas": {
                    "congestion_delta": round(mod_sum["congestion_index"] - base_sum["congestion_index"], 1),
                    "travel_time_delta_s": round(mod_sum["average_travel_time_s"] - base_sum["average_travel_time_s"], 1),
                    "utilization_delta_pct": round(mod_sum["average_road_utilization_pct"] - base_sum["average_road_utilization_pct"], 1),
                    "queue_delta": mod_sum["total_queue_length"] - base_sum["total_queue_length"],
                },
                "road_density_deltas": road_deltas[:14],
                "changed_routes": changed_routes[:10],
                "affected_intersections": affected_ints[:8],
            }


# Global singleton engine instance imported by FastAPI routers & lifespan
simulation_engine = SimulationEngine()
