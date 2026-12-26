import json
import logging
from datetime import datetime, timezone
from typing import Any

import httpx
from sqlalchemy.orm import Session

from app.config import settings
from app.services.scenario_service import compare_scenarios
from app.simulation.engine import SimulationEngine

logger = logging.getLogger("cityos.ai")

SIMULATED_NOTICE = (
    "All telemetry, indicators, and AI interpretations apply strictly to the simulated "
    "Aurelia Metro digital twin and do not represent live real-world municipal infrastructure."
)


def _deterministic_analyst(
    question: str,
    state: dict[str, Any],
    comparison: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Rule-based deterministic analyst computing grounded facts & recommendations from live state."""
    q = question.lower()
    traffic = state["traffic"]
    elec = state["electricity"]
    water = state["water"]
    health = state["health"]
    incidents = state.get("active_incidents", [])

    roads_sorted = sorted(traffic["road_metrics"].values(), key=lambda r: r["congestion_score"], reverse=True)
    top_roads = roads_sorted[:3]
    closed_roads = [r for r in traffic["road_metrics"].values() if r["status"] == "closed"]

    elec_sorted = sorted(elec["zone_breakdown"], key=lambda z: z["demand_mw"], reverse=True)
    top_elec_zone = elec_sorted[0] if elec_sorted else None
    overloaded_zones = elec.get("overloaded_zones", [])

    water_short_zones = sorted(water["zone_breakdown"], key=lambda z: z["availability_pct"])
    affected_water = water.get("affected_zones", [])

    facts = [
        f"Simulated traffic congestion index is {traffic['congestion_index']}/100 across {traffic['active_vehicles']} active vehicles with {traffic['average_travel_time_s']}s avg travel time.",
        f"Top congested roads: " + ", ".join(f"{r['road_id']} ({r['name']}: {r['utilization_pct']}% util)" for r in top_roads) + ".",
        f"Electricity demand is {elec['total_demand_mw']} MW against {elec['total_supply_mw']} MW available supply ({elec['utilization_pct']}% grid utilization, {elec['estimated_deficit_mw']} MW deficit).",
        f"Water distribution serves {water['water_availability_pct']}% of {water['total_demand_lpm']} L/min demand; reservoir storage is at {water['reservoir_level_pct']}%.",
    ]
    if closed_roads:
        facts.append(
            "Closed roads: " + ", ".join(f"{r['road_id']} ({r['name']})" for r in closed_roads) + f"; {traffic['rerouted_vehicles']} rerouted, {traffic['stranded_vehicles']} stranded vehicles."
        )
    if incidents:
        facts.append(f"Active incidents ({len(incidents)}): " + "; ".join(f"{i['id']} {i['category']} @ {i['affected_infrastructure']}" for i in incidents[:4]) + ".")

    indicators = [
        {"name": "City Resilience Score", "value": f"{health['overall_score']}/100", "status": health["city_status"]},
        {"name": "Traffic Congestion Index", "value": f"{traffic['congestion_index']}/100", "status": "critical" if traffic["congestion_index"] > 70 else ("elevated" if traffic["congestion_index"] > 45 else "normal")},
        {"name": "Grid Utilization", "value": f"{elec['utilization_pct']}%", "status": "critical" if elec["estimated_deficit_mw"] > 1 else "normal"},
        {"name": "Water Availability", "value": f"{water['water_availability_pct']}%", "status": "critical" if water["water_availability_pct"] < 85 else "normal"},
    ]

    actions: list[str] = []
    interp_parts: list[str] = []

    if comparison:
        b = comparison["baseline"]
        t = comparison["target"]
        deltas = {c["metric"]: c for c in comparison["comparisons"]}
        interp_parts.append(
            f"Comparing '{b['name']}' vs '{t['name']}': Congestion changed by {deltas['congestion_index']['delta']:+.1f} pts "
            f"({deltas['congestion_index']['pct_change']:+.1f}%), average travel time shifted by {deltas['average_travel_time_s']['delta']:+.1f}s, "
            f"electricity deficit changed by {deltas['electricity_deficit_mw']['delta']:+.2f} MW, and water availability shifted by {deltas['water_availability_pct']['delta']:+.1f}%."
        )
        actions.append("Prioritize capacity mitigation on corridors showing >15% utilization increase in the modified scenario.")

    if any(k in q for k in ("congestion", "traffic", "road", "closed", "closure", "central")):
        top_int = traffic["congested_intersections"][0] if traffic["congested_intersections"] else None
        interp_parts.append(
            f"Traffic hotspot analysis indicates highest load on {top_roads[0]['name']} ({top_roads[0]['road_id']}) at {top_roads[0]['utilization_pct']}% utilization"
            + (f" and intersection {top_int['name']} (queue {top_int['queue_length']} veh)." if top_int else ".")
        )
        if closed_roads:
            interp_parts.append(
                f"Active road closures ({', '.join(r['road_id'] for r in closed_roads)}) have triggered dynamic NetworkX shortest-time rerouting for {traffic['rerouted_vehicles']} vehicles"
                + (f" while {traffic['stranded_vehicles']} vehicles face topological isolation with no alternate path." if traffic["stranded_vehicles"] else ".")
            )
        actions.append(f"Adjust signal discharge priority or open parallel corridors around {top_roads[0]['road_id']} to relieve intersection queues.")

    if any(k in q for k in ("electric", "power", "grid", "zone", "energy", "outage")):
        if top_elec_zone:
            interp_parts.append(
                f"{top_elec_zone['zone_name']} ({top_elec_zone['zone_id']}) carries the highest simulated load at {top_elec_zone['demand_mw']} MW ({top_elec_zone['utilization_pct']}% of feeder capacity)."
            )
        if overloaded_zones:
            interp_parts.append(
                f"Grid stress detected in {len(overloaded_zones)} zone(s): " + ", ".join(z["zone_id"] for z in overloaded_zones) + "."
            )
            actions.append("Shed non-critical Priority-4 industrial loads or dispatch reserve generation to eliminate feeder deficits.")
        else:
            actions.append("Maintain solar-storage reserve margin and monitor peak commercial feeders between 13:00 and 16:00.")

    if any(k in q for k in ("water", "pipeline", "reservoir", "shortage", "supply")):
        worst_w = water_short_zones[0] if water_short_zones else None
        interp_parts.append(
            f"Hydraulic allocation satisfies {water['water_availability_pct']}% of demand with an estimated shortage of {water['estimated_shortage_lpm']} L/min."
        )
        if affected_water and worst_w:
            interp_parts.append(
                f"Most constrained zone is {worst_w['zone_name']} ({worst_w['zone_id']}) at {worst_w['availability_pct']}% availability."
            )
            actions.append("Isolate disrupted trunk pipelines and route backup pressure through Midtown Cross-Tie P09 and Highland-Civic Transfer P11.")
        else:
            actions.append("Keep Highland and Civic reservoir reserves above 70% to buffer peak evening demand.")

    if not interp_parts:
        interp_parts.append(
            f"Overall simulated city status is {health['city_status']} ({health['overall_score']}/100). "
            f"Traffic congestion stands at {traffic['congestion_index']}/100, grid utilization at {elec['utilization_pct']}%, and water availability at {water['water_availability_pct']}%."
        )
        actions.append("Run a Road Closure or Pipeline Failure scenario in Scenario Studio to quantify infrastructure resilience margins.")

    if not actions:
        actions.append("Continue monitoring live telemetry and resolve active infrastructure incidents before peak hours.")

    return {
        "question": question,
        "source": "deterministic_fallback",
        "model": "cityos-deterministic-analyst-v1",
        "generated_at": datetime.now(timezone.utc),
        "simulation_facts": facts,
        "calculated_indicators": indicators,
        "ai_interpretation": " ".join(interp_parts),
        "suggested_actions": actions[:4],
        "simulated_data_notice": SIMULATED_NOTICE,
    }


async def analyze_with_ai(
    db: Session,
    engine: SimulationEngine,
    question: str,
    baseline_scenario_id: str | None = None,
    target_scenario_id: str | None = None,
    include_live_state: bool = True,
) -> dict[str, Any]:
    state = engine.get_state_payload()
    comparison = None
    if baseline_scenario_id and target_scenario_id:
        try:
            comparison = compare_scenarios(db, baseline_scenario_id, target_scenario_id)
        except KeyError:
            comparison = None

    fallback = _deterministic_analyst(question, state, comparison)

    if not settings.gemini_configured:
        return fallback

    # Compact telemetry packet for Gemini reasoning (strictly grounded)
    compact_context: dict[str, Any] = {
        "is_simulated_digital_twin": True,
        "question": question,
    }
    if include_live_state:
        compact_context["live_state"] = {
            "health": state["health"],
            "config": state["config"],
            "traffic": {
                k: v for k, v in state["traffic"].items() if k != "road_metrics"
            },
            "top_congested_roads": sorted(
                state["traffic"]["road_metrics"].values(),
                key=lambda r: r["congestion_score"],
                reverse=True,
            )[:6],
            "closed_roads": [r for r in state["traffic"]["road_metrics"].values() if r["status"] == "closed"],
            "electricity": {
                "total_demand_mw": state["electricity"]["total_demand_mw"],
                "total_supply_mw": state["electricity"]["total_supply_mw"],
                "estimated_deficit_mw": state["electricity"]["estimated_deficit_mw"],
                "utilization_pct": state["electricity"]["utilization_pct"],
                "overloaded_zones": state["electricity"]["overloaded_zones"],
                "zone_breakdown": state["electricity"]["zone_breakdown"],
            },
            "water": {
                "total_demand_lpm": state["water"]["total_demand_lpm"],
                "total_supply_lpm": state["water"]["total_supply_lpm"],
                "estimated_shortage_lpm": state["water"]["estimated_shortage_lpm"],
                "water_availability_pct": state["water"]["water_availability_pct"],
                "reservoir_level_pct": state["water"]["reservoir_level_pct"],
                "affected_zones": state["water"]["affected_zones"],
                "disrupted_pipelines": [p["id"] for p in state["water"]["pipelines"] if p["status"] == "disrupted"],
            },
            "active_incidents": state["active_incidents"],
        }
    if comparison:
        compact_context["scenario_comparison"] = {
            "baseline_name": comparison["baseline"]["name"],
            "target_name": comparison["target"]["name"],
            "comparisons": comparison["comparisons"],
        }

    prompt = (
        "You are CITYOS AI Urban Systems Analyst. Reason STRICTLY over the provided simulated digital twin telemetry JSON. "
        "NEVER invent numbers, road IDs, or measurements not present in the telemetry. Clearly treat all values as simulated. "
        "Return valid JSON with exact keys: "
        '{"simulation_facts": [string], "calculated_indicators": [{"name": string, "value": string, "status": string}], '
        '"ai_interpretation": string, "suggested_actions": [string]}.\n\n'
        f"TELEMETRY_JSON:\n{json.dumps(compact_context)}"
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.gemini_model}:generateContent"
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                url,
                params={"key": settings.gemini_api_key},
                json={
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {"responseMimeType": "application/json", "temperature": 0.2},
                },
            )
            resp.raise_for_status()
            data = resp.json()
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(text)
            return {
                "question": question,
                "source": "gemini",
                "model": settings.gemini_model,
                "generated_at": datetime.now(timezone.utc),
                "simulation_facts": parsed.get("simulation_facts", fallback["simulation_facts"]),
                "calculated_indicators": parsed.get("calculated_indicators", fallback["calculated_indicators"]),
                "ai_interpretation": parsed.get("ai_interpretation", fallback["ai_interpretation"]),
                "suggested_actions": parsed.get("suggested_actions", fallback["suggested_actions"]),
                "simulated_data_notice": SIMULATED_NOTICE,
            }
    except Exception as exc:
        logger.warning("Gemini API unavailable or failed (%s); using deterministic analyst fallback.", type(exc).__name__)
        return fallback
