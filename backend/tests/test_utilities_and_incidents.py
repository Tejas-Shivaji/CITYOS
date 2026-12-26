def test_electricity_demand_and_power_disruption(client):
    base_elec = client.get("/api/analytics/electricity").json()
    assert base_elec["summary"]["total_demand_mw"] > 0
    assert base_elec["summary"]["total_supply_mw"] > 0
    assert len(base_elec["zone_breakdown"]) == 8
    assert len(base_elec["hourly_profile"]) == 12

    # Introduce 65% supply disruption & high demand -> must trigger deficits & overloaded zones
    client.patch("/api/simulation/config", json={"electricity_demand": 1.6, "power_disruption_pct": 65.0})
    stressed = client.get("/api/analytics/electricity").json()
    assert stressed["summary"]["estimated_deficit_mw"] > 0
    assert len(stressed["overloaded_zones"]) > 0
    # Priority-1 public infrastructure (Z-PUB-SW) should maintain higher adequacy than Priority-4 industrial (Z-IND-SE)
    by_id = {z["zone_id"]: z for z in stressed["zone_breakdown"]}
    assert by_id["Z-PUB-SW"]["supply_adequacy_pct"] >= by_id["Z-IND-SE"]["supply_adequacy_pct"]


def test_water_distribution_and_pipeline_disruption(client):
    base_water = client.get("/api/analytics/water").json()
    assert base_water["summary"]["water_availability_pct"] >= 95.0
    assert len(base_water["reservoirs"]) == 2
    assert len(base_water["pipelines"]) == 12

    # Disrupt Central CBD Primary Main P04 and check targeted zone impact
    res = client.patch("/api/city/pipelines/P04", json={"status": "disrupted"})
    assert res.status_code == 200
    after = client.get("/api/analytics/water").json()
    p04 = next(p for p in after["pipelines"] if p["id"] == "P04")
    assert p04["status"] == "disrupted"
    assert p04["flow_lpm"] == 0.0

    # Disrupt backup cross-tie P09 too -> severe shortage in CBD
    client.patch("/api/city/pipelines/P09", json={"status": "disrupted"})
    severe = client.get("/api/analytics/water").json()
    assert severe["summary"]["estimated_shortage_lpm"] > 0
    assert severe["summary"]["water_availability_pct"] < base_water["summary"]["water_availability_pct"]
    assert any(z["zone_id"] == "Z-CBD" for z in severe["affected_zones"])


def test_incident_lifecycle_and_sim_impact(client):
    # Create power outage incident on Z-TECH-E
    create_resp = client.post(
        "/api/incidents",
        json={
            "category": "power_outage",
            "severity": "critical",
            "location": "Eastside Innovation Campus",
            "affected_infrastructure": "Z-TECH-E",
            "description": "Substation transformer fault cutting primary grid feeder.",
        },
    )
    assert create_resp.status_code == 201
    inc = create_resp.json()
    assert inc["status"] == "active"

    state = client.get("/api/simulation/state").json()
    assert state["active_incidents_count"] == 1
    z_tech = next(z for z in state["electricity"]["zone_breakdown"] if z["zone_id"] == "Z-TECH-E")
    assert z_tech["outage_active"] is True
    assert z_tech["deficit_mw"] > 0

    # Resolve incident -> simulation must recover
    res_resp = client.patch(f"/api/incidents/{inc['id']}", json={"status": "resolved"})
    assert res_resp.status_code == 200
    assert res_resp.json()["status"] == "resolved"

    state_after = client.get("/api/simulation/state").json()
    assert state_after["active_incidents_count"] == 0
    z_tech_after = next(z for z in state_after["electricity"]["zone_breakdown"] if z["zone_id"] == "Z-TECH-E")
    assert z_tech_after["outage_active"] is False

    # Delete incident
    del_resp = client.delete(f"/api/incidents/{inc['id']}")
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted"] is True
