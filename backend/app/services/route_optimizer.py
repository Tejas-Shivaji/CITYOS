import networkx as nx
from app.services.road_network import RoadNetworkService
from app.simulation.state import VehicleState


class RouteOptimizer:
    """Computes shortest-time routes and handles dynamic rerouting on road closures."""

    def __init__(self, network: RoadNetworkService):
        self.network = network

    def compute_route(self, origin: str, destination: str, weight: str = "effective_travel_time") -> list[str] | None:
        if origin == destination:
            return [origin]
        g_active = self.network.active_graph()
        if origin not in g_active or destination not in g_active:
            return None
        try:
            return nx.shortest_path(g_active, origin, destination, weight=weight)
        except nx.NetworkXNoPath:
            return None

    def path_travel_time(self, path: list[str], use_free_flow: bool = False) -> float:
        if not path or len(path) < 2:
            return 0.0
        total = 0.0
        attr = "free_flow_time" if use_free_flow else "effective_travel_time"
        for i in range(len(path) - 1):
            u, v = path[i], path[i + 1]
            if not self.network.graph.has_edge(u, v):
                return float("inf")
            total += float(self.network.graph[u][v][attr])
        return total

    def path_road_ids(self, path: list[str]) -> list[str]:
        if not path or len(path) < 2:
            return []
        ids: list[str] = []
        for i in range(len(path) - 1):
            rid = self.network.edge_lookup.get((path[i], path[i + 1]))
            if rid:
                ids.append(rid)
        return ids

    def reroute_affected_vehicles(self, vehicles: list[VehicleState]) -> dict[str, int]:
        """Recalculate paths for all vehicles impacted by closed or disrupted roads."""
        g_active = self.network.active_graph()
        rerouted = 0
        stranded = 0
        unaffected = 0

        for v in vehicles:
            remaining_nodes = v.path[v.path_index:] if v.path_index < len(v.path) else [v.destination_node]
            # Check whether any remaining edge in vehicle's path is now closed or missing
            needs_reroute = False
            for i in range(len(remaining_nodes) - 1):
                u_n, v_n = remaining_nodes[i], remaining_nodes[i + 1]
                if not g_active.has_edge(u_n, v_n):
                    needs_reroute = True
                    break

            if not needs_reroute and not v.stranded:
                unaffected += 1
                continue

            # If the vehicle's current edge is itself closed, try rerouting from its current source or target node
            cur_u = v.path[v.path_index] if v.path_index < len(v.path) else v.origin_node
            cur_v = v.path[v.path_index + 1] if v.path_index + 1 < len(v.path) else v.destination_node

            new_path = None
            start_from_current_edge = g_active.has_edge(cur_u, cur_v)
            if start_from_current_edge:
                tail = self.compute_route(cur_v, v.destination_node)
                if tail is not None:
                    new_path = [cur_u] + tail
            else:
                # Current edge closed: try backing out from cur_u if progress < 0.5 else cur_v
                anchor = cur_u if v.progress < 0.5 else cur_v
                alt = self.compute_route(anchor, v.destination_node)
                if alt is not None and len(alt) >= 2:
                    new_path = alt
                    v.progress = 0.05

            if new_path and len(new_path) >= 2:
                v.path = new_path
                v.path_index = 0
                v.current_road_id = self.network.edge_lookup.get((new_path[0], new_path[1]), v.current_road_id)
                v.rerouted = True
                v.stranded = False
                rerouted += 1
            else:
                v.stranded = True
                v.speed_mps = 0.0
                v.queued = True
                stranded += 1

        return {"rerouted": rerouted, "stranded": stranded, "unaffected": unaffected}
