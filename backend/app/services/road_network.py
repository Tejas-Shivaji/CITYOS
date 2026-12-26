import networkx as nx
from app.simulation.state import CityInfrastructureState, RoadData


class RoadNetworkService:
    """Maintains the NetworkX directed road graph and edge weights."""

    def __init__(self, city: CityInfrastructureState):
        self.city = city
        self.graph = nx.DiGraph()
        self.edge_lookup: dict[tuple[str, str], str] = {}
        self.rebuild_graph()

    def rebuild_graph(self) -> None:
        self.graph.clear()
        self.edge_lookup.clear()
        for nid, node in self.city.nodes.items():
            self.graph.add_node(
                nid,
                name=node.name,
                x=node.x,
                z=node.z,
                zone_id=node.zone_id,
                signal_capacity=node.signal_capacity,
            )

        for rid, road in self.city.roads.items():
            free_flow_time = road.length / max(1.0, road.free_flow_speed)
            max_vehicles = max(2.0, road.lanes * (road.length / 14.0))
            for u, v in ((road.source_node, road.destination_node), (road.destination_node, road.source_node)):
                self.edge_lookup[(u, v)] = rid
                self.graph.add_edge(
                    u,
                    v,
                    road_id=rid,
                    name=road.name,
                    length=road.length,
                    lanes=road.lanes,
                    capacity=road.capacity,
                    free_flow_speed=road.free_flow_speed,
                    free_flow_time=free_flow_time,
                    max_vehicles=max_vehicles,
                    status=road.status,
                    capacity_factor=road.capacity_factor,
                    effective_travel_time=free_flow_time,
                    utilization=0.0,
                )

    def active_graph(self) -> nx.DiGraph:
        """Return subgraph containing only non-closed road edges."""
        g = nx.DiGraph()
        for nid, data in self.graph.nodes(data=True):
            g.add_node(nid, **data)
        for u, v, data in self.graph.edges(data=True):
            road = self.city.roads[data["road_id"]]
            if road.status != "closed" and road.capacity_factor > 0.0:
                g.add_edge(u, v, **data)
        return g

    def set_road_status(self, road_id: str, status: str, capacity_factor: float | None = None) -> RoadData:
        if road_id not in self.city.roads:
            raise KeyError(f"Road '{road_id}' not found")
        road = self.city.roads[road_id]
        road.status = status
        if capacity_factor is not None:
            road.capacity_factor = capacity_factor
        elif status == "closed":
            road.capacity_factor = 0.0
        elif status == "restricted":
            road.capacity_factor = 0.45
        else:
            road.capacity_factor = 1.0

        for u, v in ((road.source_node, road.destination_node), (road.destination_node, road.source_node)):
            if self.graph.has_edge(u, v):
                self.graph[u][v]["status"] = road.status
                self.graph[u][v]["capacity_factor"] = road.capacity_factor
        return road

    def update_edge_congestion(self, road_id: str, vehicle_count: int) -> tuple[float, float, float]:
        """Update BPR travel time and effective speed for a road."""
        road = self.city.roads[road_id]
        free_flow_time = road.length / max(1.0, road.free_flow_speed)
        if road.status == "closed" or road.capacity_factor <= 0.0:
            for u, v in ((road.source_node, road.destination_node), (road.destination_node, road.source_node)):
                if self.graph.has_edge(u, v):
                    self.graph[u][v]["utilization"] = 1.0
                    self.graph[u][v]["effective_travel_time"] = 1e6
            return 1.0, 0.0, 1e6

        effective_cap = max(2.0, road.lanes * (road.length / 14.0) * road.capacity_factor)
        utilization = vehicle_count / effective_cap
        # BPR-style travel time curve: t = t0 * (1 + 0.45 * rho^4) / cap_factor^0.5
        bpr_factor = (1.0 + 0.45 * (min(utilization, 2.5) ** 4)) / max(0.35, road.capacity_factor ** 0.5)
        effective_time = free_flow_time * bpr_factor
        effective_speed = max(1.8, min(road.free_flow_speed, road.length / max(0.1, effective_time)))

        for u, v in ((road.source_node, road.destination_node), (road.destination_node, road.source_node)):
            if self.graph.has_edge(u, v):
                self.graph[u][v]["utilization"] = utilization
                self.graph[u][v]["effective_travel_time"] = effective_time
        return utilization, effective_speed, effective_time

    def network_summary(self) -> dict:
        g_active = self.active_graph()
        components = nx.number_weakly_connected_components(g_active) if g_active.number_of_nodes() else 0
        closed_roads = [r.id for r in self.city.roads.values() if r.status == "closed"]
        return {
            "total_nodes": self.graph.number_of_nodes(),
            "total_roads": len(self.city.roads),
            "directed_edges": self.graph.number_of_edges(),
            "open_roads": len(self.city.roads) - len(closed_roads),
            "closed_roads": closed_roads,
            "active_connected_components": components,
        }
