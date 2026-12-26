from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.entities import Incident, Scenario, ScenarioResult, SimulationSnapshot
from app.simulation.engine import simulation_engine

router = APIRouter(prefix="/api", tags=["system"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.version,
        "simulation_status": simulation_engine.status,
        "is_simulated": True,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/system/status")
def system_status(db: Session = Depends(get_db)):
    # Never return gemini_api_key; only boolean status and model identifier
    return {
        "app_name": settings.app_name,
        "version": settings.version,
        "is_simulated": True,
        "disclaimer": simulation_engine.city.disclaimer,
        "gemini_configured": settings.gemini_configured,
        "gemini_model": settings.gemini_model,
        "ai_mode": "gemini" if settings.gemini_configured else "deterministic_fallback",
        "simulation": {
            "status": simulation_engine.status,
            "step_count": simulation_engine.step_count,
            "sim_time_s": simulation_engine.sim_time_s,
            "active_vehicles": len(simulation_engine.traffic.vehicles),
            "roads_count": len(simulation_engine.city.roads),
            "zones_count": len(simulation_engine.city.zones),
        },
        "database_counts": {
            "scenarios": db.query(Scenario).count(),
            "scenario_results": db.query(ScenarioResult).count(),
            "incidents": db.query(Incident).count(),
            "snapshots": db.query(SimulationSnapshot).count(),
        },
        "limits": {
            "max_simulation_steps_per_request": settings.max_simulation_steps_per_request,
            "demand_multiplier_range": [settings.min_demand_multiplier, settings.max_demand_multiplier],
            "speed_multiplier_range": [settings.min_speed_multiplier, settings.max_speed_multiplier],
        },
    }
