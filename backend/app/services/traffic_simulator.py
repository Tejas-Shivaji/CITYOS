import math
import random
from typing import Any

from app.config import settings
from app.services.road_network import RoadNetworkService
from app.services.route_optimizer import RouteOptimizer
from app.simulation.state import CityInfrastructureState, SimulationConfig, VehicleState


class TrafficSimulator:
    """Deterministic road-network vehicle & macroscopic BPR congestion simulator."""

    DT_SIM_SECONDS = 5.0

    def __init__(self, city: CityInfrastructureState, network: RoadNetworkService, seed: int = settings.default_seed):
        self.city = city
        self.network = network
        self.optimizer = RouteOptimizer(network)
        self.seed = seed
        self.rng = random.Random(seed)
        self.vehicles: list[VehicleState] = []
        self.vehicle_seq = 0
        self.completed_trips = 0
        self.rerouted_vehicles_total = 0
        self.recent_trip_times: list[float] = []
        self.recent_freeflow_times: list[float] = []
        self.road_metrics: dict[str, dict[str, Any]] = {}
        self.node_queues: dict[str, int] = {}
        self.unroutable_pairs: list[dict[str, str]] = []
        self._node_ids = list(self.city.nodes.keys())
        self._node_weights = [
            max(0.2, self.city.zones[self.city.nodes[nid].zone_id].trip_weight) for nid in self._node_ids
        ]

    def reset(self, seed: int | None = None, target_demand: float = 1.0) -> None:
        self.rng = random.Random(seed if seed is not None else self.seed)
        self.vehicles.clear()
        self.vehicle_seq = 0
        self.completed_trips = 0
        self.rerouted_vehicles_total = 0
        self.recent_trip_times.clear()
        self.recent_freeflow_times.clear()
        self.unroutable_pairs.clear()
        self._sync_vehicle_population(target_demand)
        self._recompute_road_and_node_metrics()

    def _target_vehicle_count(self, traffic_demand: float) -> int:
        return int(max(25, min(420, round(150.0 * traffic_demand))))

    def _pick_od_pair(self) -> tuple[str, str]:
        for _ in range(12):
            o = self.rng.choices(self._node_ids, weights=self._node_weights, k=1)[0]
            d = self.rng.choices(self._node_ids, weights=self._node_weights, k=1)[0]
            if o != d:
                return o, d
        return self._node_ids[0], self._node_ids[-1]

    def _spawn_vehicle(self, stagger_progress: bool = False) -> VehicleState | None:
        g_active = self.network.active_graph()
        for _ in range(8):
            origin, dest = self._pick_od_pair()
            path = self.optimizer.compute_route(origin, dest)
            if path and len(path) >= 2:
                self.vehicle_seq += 1
                idx = self.rng.randint(0, len(path) - 2) if stagger_progress and len(path) > 2 else 0
                prog = self.rng.uniform(0.05, 0.85) if stagger_progress else 0.02
                u, v = path[idx], path[idx + 1]
                rid = self.network.edge_lookup[(u, v)]
                road = self.city.roads[rid]
                vtype = self.rng.choices(
                    ["car", "bus", "freight", "emergency"],
                    weights=[0.74, 0.12, 0.11, 0.03],
                    k=1,
                )[0]
                x, z, heading = self._compute_position(u, v, prog)
                ff_time = self.optimizer.path_travel_time(path, use_free_flow=True)
                return VehicleState(
                    id=f"VEH-{self.vehicle_seq:05d}",
                    vehicle_type=vtype,
                    origin_node=origin,
                    destination_node=dest,
                    path=path,
                    path_index=idx,
                    current_road_id=rid,
                    progress=prog,
                    x=x,
                    z=z,
                    heading_rad=heading,
                    speed_mps=road.free_flow_speed,
                    baseline_freeflow_s=ff_time,
                    elapsed_time_s=ff_time * 0.2 if stagger_progress else 0.0,
                )
            elif origin in g_active and dest in g_active:
                if len(self.unroutable_pairs) < 20:
                    self.unroutable_pairs.append({"origin": origin, "destination": dest})
        return None

    def _compute_position(self, u: str, v: str, progress: float) -> tuple[float, float, float]:
        nu, nv = self.city.nodes[u], self.city.nodes[v]
        dx = nv.x - nu.x
        dz = nv.z - nu.z
        dist = max(1e-5, math.hypot(dx, dz))
        # Right-hand lane lateral offset perpendicular to travel vector
        nx_perp = -dz / dist
        nz_perp = dx / dist
        lane_offset = 2.1
        x = nu.x + dx * progress + nx_perp * lane_offset
        z = nu.z + dz * progress + nz_perp * lane_offset
        heading = math.atan2(dx, dz)
        return x, z, heading

    def _sync_vehicle_population(self, traffic_demand: float) -> None:
        target = self._target_vehicle_count(traffic_demand)
        stagger = len(self.vehicles) == 0
        while len(self.vehicles) < target:
            veh = self._spawn_vehicle(stagger_progress=stagger)
            if veh is None:
                break
            self.vehicles.append(veh)
        if len(self.vehicles) > target:
            self.vehicles = self.vehicles[:target]

    def handle_network_change(self) -> dict[str, int]:
        """Reroute vehicles whenever a road closes, opens, or changes capacity."""
        res = self.optimizer.reroute_affected_vehicles(self.vehicles)
        self.rerouted_vehicles_total += res["rerouted"]
        self._recompute_road_and_node_metrics()
        return res

    def step(self, config: SimulationConfig) -> dict[str, Any]:
        # Adjust demand dynamically with diurnal curve modulation
        hour_factor = self._diurnal_traffic_factor(config.simulation_hour)
        effective_demand = max(0.2, min(3.0, config.traffic_demand * hour_factor))
        self._sync_vehicle_population(effective_demand)

        # Group vehicles by current road to compute densities and BPR speeds
        road_counts: dict[str, int] = {rid: 0 for rid in self.city.roads}
        for veh in self.vehicles:
            if not veh.stranded and veh.current_road_id in road_counts:
                road_counts[veh.current_road_id] += 1

        road_speeds: dict[str, float] = {}
        for rid, count in road_counts.items():
            _, speed, _ = self.network.update_edge_congestion(rid, count)
            road_speeds[rid] = speed

        # Discharge capacity per road per 5s step (intersection signal throughput)
        edge_discharged: dict[str, int] = {rid: 0 for rid in self.city.roads}
        next_vehicles: list[VehicleState] = []

        for veh in self.vehicles:
            if veh.stranded:
                # Periodically retry finding path in case road reopened
                alt = self.optimizer.compute_route(veh.path[veh.path_index], veh.destination_node)
                if alt and len(alt) >= 2:
                    veh.path = alt
                    veh.path_index = 0
                    veh.current_road_id = self.network.edge_lookup[(alt[0], alt[1])]
                    veh.stranded = False
                    veh.queued = False
                else:
                    next_vehicles.append(veh)
                    continue

            u = veh.path[veh.path_index]
            v = veh.path[veh.path_index + 1]
            rid = self.network.edge_lookup.get((u, v), veh.current_road_id)
            road = self.city.roads[rid]
            if road.status == "closed":
                # Attempt immediate reroute
                res = self.optimizer.reroute_affected_vehicles([veh])
                self.rerouted_vehicles_total += res["rerouted"]
                next_vehicles.append(veh)
                continue

            speed = road_speeds.get(rid, road.free_flow_speed)
            veh.speed_mps = speed
            veh.elapsed_time_s += self.DT_SIM_SECONDS
            delta_prog = (speed * self.DT_SIM_SECONDS) / max(1.0, road.length)
            proposed_prog = veh.progress + delta_prog

            max_exit_per_step = max(2, int(round(road.lanes * 1.8 * max(0.3, road.capacity_factor))))
            if proposed_prog >= 1.0:
                if edge_discharged[rid] < max_exit_per_step:
                    edge_discharged[rid] += 1
                    veh.queued = False
                    if veh.path_index + 2 < len(veh.path):
                        veh.path_index += 1
                        veh.progress = min(0.2, proposed_prog - 1.0)
                        nu, nv = veh.path[veh.path_index], veh.path[veh.path_index + 1]
                        veh.current_road_id = self.network.edge_lookup[(nu, nv)]
                        veh.x, veh.z, veh.heading_rad = self._compute_position(nu, nv, veh.progress)
                        next_vehicles.append(veh)
                    else:
                        # Trip completed!
                        self.completed_trips += 1
                        self.recent_trip_times.append(veh.elapsed_time_s)
                        self.recent_freeflow_times.append(max(5.0, veh.baseline_freeflow_s))
                        if len(self.recent_trip_times) > 120:
                            self.recent_trip_times.pop(0)
                            self.recent_freeflow_times.pop(0)
                        replacement = self._spawn_vehicle(stagger_progress=False)
                        if replacement:
                            next_vehicles.append(replacement)
                else:
                    # Queue at intersection stop-bar
                    veh.progress = 0.92
                    veh.queued = True
                    veh.speed_mps = 0.5
                    veh.x, veh.z, veh.heading_rad = self._compute_position(u, v, veh.progress)
                    next_vehicles.append(veh)
            else:
                veh.queued = speed < road.free_flow_speed * 0.45
                veh.progress = proposed_prog
                veh.x, veh.z, veh.heading_rad = self._compute_position(u, v, veh.progress)
                next_vehicles.append(veh)

        self.vehicles = next_vehicles
        return self._recompute_road_and_node_metrics()

    def _diurnal_traffic_factor(self, hour: float) -> float:
        # Morning peak ~9:00, evening peak ~18:00, calm night
        morning = math.exp(-((hour - 9.0) ** 2) / 7.5)
        evening = math.exp(-((hour - 18.0) ** 2) / 8.0)
        return 0.65 + 0.42 * max(morning, evening)

    def _recompute_road_and_node_metrics(self) -> dict[str, Any]:
        counts: dict[str, int] = {rid: 0 for rid in self.city.roads}
        queues: dict[str, int] = {rid: 0 for rid in self.city.roads}
        node_q: dict[str, int] = {nid: 0 for nid in self.city.nodes}
        node_inbound_util: dict[str, list[float]] = {nid: [] for nid in self.city.nodes}

        for veh in self.vehicles:
            if veh.current_road_id in counts and not veh.stranded:
                counts[veh.current_road_id] += 1
                if veh.queued:
                    queues[veh.current_road_id] += 1
                    if veh.path_index + 1 < len(veh.path):
                        target_node = veh.path[veh.path_index + 1]
                        if target_node in node_q:
                            node_q[target_node] += 1

        road_metrics: dict[str, dict[str, Any]] = {}
        utils: list[float] = []
        cong_scores: list[float] = []
        travel_times: list[float] = []
        ff_times: list[float] = []

        for rid, road in self.city.roads.items():
            cnt = counts[rid]
            util, eff_speed, eff_time = self.network.update_edge_congestion(rid, cnt)
            util_pct = min(150.0, util * 100.0)
            ff_t = road.length / max(1.0, road.free_flow_speed)
            if road.status == "closed":
                score = 100.0
            else:
                speed_ratio = 1.0 - (eff_speed / max(1.0, road.free_flow_speed))
                score = min(100.0, util_pct * 0.65 + speed_ratio * 35.0 + queues[rid] * 3.5)
                utils.append(util_pct)
                cong_scores.append(score)
                travel_times.append(eff_time)
                ff_times.append(ff_t)

            node_inbound_util[road.source_node].append(util_pct)
            node_inbound_util[road.destination_node].append(util_pct)

            road_metrics[rid] = {
                "road_id": rid,
                "name": road.name,
                "status": road.status,
                "vehicle_count": cnt,
                "queue_length": queues[rid],
                "utilization_pct": round(util_pct, 1),
                "speed_mps": round(eff_speed, 2),
                "free_flow_speed_mps": road.free_flow_speed,
                "travel_time_s": round(eff_time, 1) if eff_time < 1e5 else None,
                "congestion_score": round(score, 1),
                "lanes": road.lanes,
                "capacity_vph": road.capacity,
            }

        self.road_metrics = road_metrics
        self.node_queues = node_q

        congested_intersections = []
        for nid, node in self.city.nodes.items():
            avg_u = sum(node_inbound_util[nid]) / max(1, len(node_inbound_util[nid]))
            q_len = node_q[nid]
            severity_score = round(min(100.0, avg_u * 0.7 + q_len * 6.0), 1)
            congested_intersections.append({
                "node_id": nid,
                "name": node.name,
                "zone_id": node.zone_id,
                "queue_length": q_len,
                "inbound_utilization_pct": round(avg_u, 1),
                "congestion_score": severity_score,
            })
        congested_intersections.sort(key=lambda x: (x["congestion_score"], x["queue_length"]), reverse=True)

        avg_util = sum(utils) / max(1, len(utils))
        avg_cong = sum(cong_scores) / max(1, len(cong_scores))
        total_q = sum(queues.values())
        stranded_cnt = sum(1 for v in self.vehicles if v.stranded)
        rerouted_active = sum(1 for v in self.vehicles if v.rerouted)

        if self.recent_trip_times:
            avg_trip = sum(self.recent_trip_times) / len(self.recent_trip_times)
            avg_ff = sum(self.recent_freeflow_times) / len(self.recent_freeflow_times)
        else:
            avg_segment = sum(travel_times) / max(1, len(travel_times))
            avg_ff_seg = sum(ff_times) / max(1, len(ff_times))
            avg_trip = avg_segment * 3.8
            avg_ff = avg_ff_seg * 3.8

        # Factor stranded disruption into city congestion index honestly
        disruption_penalty = min(25.0, stranded_cnt * 2.5)
        congestion_index = min(100.0, avg_cong * 1.15 + disruption_penalty)

        summary = {
            "active_vehicles": len(self.vehicles),
            "completed_trips": self.completed_trips,
            "rerouted_vehicles": max(rerouted_active, self.rerouted_vehicles_total),
            "stranded_vehicles": stranded_cnt,
            "average_road_utilization_pct": round(avg_util, 1),
            "congestion_index": round(congestion_index, 1),
            "average_travel_time_s": round(avg_trip, 1),
            "freeflow_travel_time_s": round(avg_ff, 1),
            "total_queue_length": total_q,
            "closed_roads_count": sum(1 for r in self.city.roads.values() if r.status == "closed"),
            "congested_intersections": congested_intersections[:8],
            "road_metrics": road_metrics,
        }
        return summary
