import pytest
from app.config import settings


def test_scenario_crud_run_and_persistence(client):
    scenarios = client.get("/api/scenarios").json()
    assert len(scenarios) >= 5

    # Create custom scenario
    created = client.post(
        "/api/scenarios",
        json={
            "name": "Custom Storm Surge Test",
            "description": "High demand plus dual infrastructure strain",
            "configuration": {
                "traffic_demand": 1.6,
                "electricity_demand": 1.35,
                "water_demand": 1.2,
                "speed_multiplier": 1.0,
                "start_hour": 15.0,
                "duration_steps": 14,
                "closed_roads": ["R08"],
                "restricted_roads": [],
                "power_disruption_pct": 15.0,
                "outage_zones": [],
                "pipeline_disruption_pct": 10.0,
                "disrupted_pipelines": ["P04"],
            },
        },
    )
    assert created.status_code == 201
    sid = created.json()["id"]

    # Clone & Rename
    cloned = client.post(f"/api/scenarios/{sid}/clone", json={"name": "Cloned Storm Test"}).json()
    assert cloned["name"] == "Cloned Storm Test"
    renamed = client.patch(f"/api/scenarios/{cloned['id']}", json={"name": "Renamed Storm Test"}).json()
    assert renamed["name"] == "Renamed Storm Test"

    # Run and verify ScenarioResult persisted
    run_res = client.post(f"/api/scenarios/{sid}/run").json()
    assert run_res["simulation_metrics"]["steps_executed"] == 14
    assert run_res["simulation_metrics"]["summary"]["congestion_index"] > 0

    fetched = client.get(f"/api/scenarios/{sid}").json()
    assert fetched["runs_count"] == 1
    assert fetched["latest_result"] is not None


def test_scenario_comparison(client):
    comp = client.post(
        "/api/scenarios/compare",
        json={"baseline_scenario_id": "SCEN-A", "target_scenario_id": "SCEN-B"},
    )
    assert comp.status_code == 200
    data = comp.json()
    assert data["is_simulated"] is True
    assert data["baseline"]["id"] == "SCEN-A"
    assert data["target"]["id"] == "SCEN-B"
    assert len(data["comparisons"]) >= 6
    assert len(data["time_series"]) > 0


def test_ai_analyst_fallback_and_key_safety(client, monkeypatch):
    # Ensure fallback works cleanly when GEMINI_API_KEY is unset
    monkeypatch.setattr(settings, "gemini_api_key", "")
    r = client.post(
        "/api/ai/analyze",
        json={
            "question": "Which areas experience the most congestion and what happens if R23 is closed?",
            "baseline_scenario_id": "SCEN-A",
            "target_scenario_id": "SCEN-B",
        },
    )
    assert r.status_code == 200
    data = r.json()
    assert data["source"] == "deterministic_fallback"
    assert len(data["simulation_facts"]) >= 3
    assert len(data["calculated_indicators"]) >= 3
    assert len(data["ai_interpretation"]) > 20
    assert len(data["suggested_actions"]) >= 1
    assert "simulated" in data["simulated_data_notice"].lower()


@pytest.mark.asyncio
async def test_ai_analyst_gemini_mocked_never_leaks_key(client, monkeypatch):
    secret = "TEST-SECRET-KEY-999"
    monkeypatch.setattr(settings, "gemini_api_key", secret)

    class _MockResp:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "text": '{"simulation_facts":["Simulated congestion index observed."],"calculated_indicators":[{"name":"Congestion","value":"25.0","status":"normal"}],"ai_interpretation":"Central arterial load remains moderate.","suggested_actions":["Monitor R23."]}'
                                }
                            ]
                        }
                    }
                ]
            }

    class _MockClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, *args, **kwargs):
            return _MockResp()

    import app.services.gemini_service as gs
    monkeypatch.setattr(gs.httpx, "AsyncClient", _MockClient)

    r = client.post("/api/ai/analyze", json={"question": "Explain the infrastructure risks."})
    assert r.status_code == 200
    assert r.json()["source"] == "gemini"
    assert secret not in r.text
