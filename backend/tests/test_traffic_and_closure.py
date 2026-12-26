from app.simulation.engine import simulation_engine


def test_vehicle_generation_and_movement(client):
    r_before = client.get("/api/simulation/state").json()
    assert r_before["traffic"]["active_vehicles"] >= 100
    v0 = r_before["vehicles"][0]
    r_step = client.post("/api/simulation/step", json={"steps": 6}).json()
    assert r_step["step_count"] > r_before["step_count"]
    assert r_step["sim_time_s"] > r_before["sim_time_s"]
    v0_after = next((v for v in r_step["vehicles"] if v["id"] == v0["id"]), None)
    assert v0_after is None or (v0_after["x"] != v0["x"] or v0_after["z"] != v0["z"])


def test_traffic_simulation_controls_and_congestion_scaling(client):
    assert client.post("/api/simulation/start").json()["status"] == "running"
    assert client.post("/api/simulation/pause").json()["status"] == "paused"

    low_state = client.patch("/api/simulation/config", json={"traffic_demand": 0.5}).json()
    low_state = client.post("/api/simulation/step", json={"steps": 5}).json()

    high_state = client.patch("/api/simulation/config", json={"traffic_demand": 2.4}).json()
    high_state = client.post("/api/simulation/step", json={"steps": 12}).json()

    assert high_state["traffic"]["active_vehicles"] > low_state["traffic"]["active_vehicles"]
    assert high_state["traffic"]["average_road_utilization_pct"] > low_state["traffic"]["average_road_utilization_pct"]
    assert high_state["traffic"]["congestion_index"] >= low_state["traffic"]["congestion_index"]

    reset_state = client.post("/api/simulation/reset").json()
    assert reset_state["status"] == "paused"
    assert reset_state["config"]["traffic_demand"] == 1.0


def test_road_closure_rerouting_and_cut_edge_disruption(client):
    # Ensure R23 has active traffic and alternate paths
    client.post("/api/simulation/step", json={"steps": 10})
    r_close = client.patch("/api/city/roads/R23", json={"status": "closed"})
    assert r_close.status_code == 200
    payload = r_close.json()
    assert payload["road"]["status"] == "closed"
    assert payload["state"]["traffic"]["road_metrics"]["R23"]["vehicle_count"] == 0
    assert payload["state"]["traffic"]["rerouted_vehicles"] >= 0

    # Creating an unrelated pipeline incident must NOT wipe out manual R23 road closure
    client.post(
        "/api/incidents",
        json={
            "category": "pipeline_failure",
            "severity": "high",
            "location": "P04",
            "affected_infrastructure": "P04",
            "description": "Pipeline test alongside road closure.",
        },
    )
    after_inc_state = client.get("/api/simulation/state").json()
    assert after_inc_state["roads_status"]["R23"]["status"] == "closed"

    # Run counterfactual before/after comparison for R23 (has alternate paths)
    comp_r23 = client.post("/api/city/roads/R23/closure-comparison?steps=20").json()
    assert comp_r23["road_id"] == "R23"
    assert comp_r23["alternate_routes_available"] is True
    assert len(comp_r23["changed_routes"]) > 0
    assert any(c["status"] == "REROUTED" for c in comp_r23["changed_routes"])
    assert len(comp_r23["road_density_deltas"]) > 0

    # Run counterfactual for cut-edge R34 (N20 <-> N21) -> must honestly report no alternate route!
    comp_r34 = client.post("/api/city/roads/R34/closure-comparison?steps=16").json()
    assert comp_r34["road_id"] == "R34"
    assert comp_r34["alternate_routes_available"] is False
    assert comp_r34["unreachable_od_count"] > 0
    assert "NO alternate path" in comp_r34["disruption_summary"]


def test_congestion_and_queue_calculation():
    simulation_engine.reset(warm_up_steps=4, reset_infrastructure=True)
    simulation_engine.update_config({"traffic_demand": 2.6, "simulation_hour": 9.0})
    state = simulation_engine.step(20)
    assert state["traffic"]["congestion_index"] > 15.0
    assert len(state["traffic"]["congested_intersections"]) > 0
    assert state["traffic"]["average_travel_time_s"] >= state["traffic"]["freeflow_travel_time_s"] * 0.9
