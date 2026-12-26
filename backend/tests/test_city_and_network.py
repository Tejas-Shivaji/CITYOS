import networkx as nx
from app.services.city_generator import generate_demo_city
from app.services.road_network import RoadNetworkService
from app.services.route_optimizer import RouteOptimizer


def test_health_and_system_status(client):
    r_health = client.get("/api/health")
    assert r_health.status_code == 200
    data = r_health.json()
    assert data["status"] == "ok"
    assert data["is_simulated"] is True

    r_sys = client.get("/api/system/status")
    assert r_sys.status_code == 200
    sys_data = r_sys.json()
    assert sys_data["is_simulated"] is True
    assert "gemini_api_key" not in str(sys_data).lower()
    assert sys_data["database_counts"]["scenarios"] >= 5


def test_city_generation_and_zones(client):
    r = client.get("/api/city")
    assert r.status_code == 200
    city = r.json()
    assert city["is_simulated"] is True
    assert len(city["zones"]) == 8
    assert len(city["nodes"]) == 21
    assert len(city["roads"]) == 34
    assert len(city["buildings"]) >= 40
    zone_types = {z["zone_type"] for z in city["zones"]}
    assert {"residential", "commercial", "industrial", "public_infrastructure", "green_space"} <= zone_types


def test_road_graph_validity():
    city = generate_demo_city()
    net = RoadNetworkService(city)
    assert net.graph.number_of_nodes() == 21
    assert net.graph.number_of_edges() == 68  # 34 bidirectional roads
    assert nx.is_weakly_connected(net.graph)
    for rid, road in city.roads.items():
        assert road.length > 0
        assert road.capacity > 0
        assert (road.source_node, road.destination_node) in net.edge_lookup


def test_route_calculation():
    city = generate_demo_city()
    net = RoadNetworkService(city)
    opt = RouteOptimizer(net)
    path = opt.compute_route("N01", "N21")
    assert path is not None
    assert path[0] == "N01"
    assert path[-1] == "N21"
    assert opt.path_travel_time(path) > 0
