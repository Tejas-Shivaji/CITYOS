from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.entities import Scenario
from app.schemas.api_schemas import (
    ScenarioCloneRequest,
    ScenarioCompareRequest,
    ScenarioCreate,
    ScenarioUpdate,
)
from app.services import scenario_service

router = APIRouter(prefix="/api/scenarios", tags=["scenarios"])


@router.get("")
def list_scenarios(db: Session = Depends(get_db)):
    rows = db.query(Scenario).order_by(Scenario.created_timestamp.asc()).all()
    return [scenario_service.serialize_scenario(s) for s in rows]


@router.post("", status_code=201)
def create_scenario(payload: ScenarioCreate, db: Session = Depends(get_db)):
    scen = scenario_service.create_scenario(db, payload)
    return scenario_service.serialize_scenario(scen)


@router.post("/compare")
def compare_scenarios(payload: ScenarioCompareRequest, db: Session = Depends(get_db)):
    try:
        return scenario_service.compare_scenarios(db, payload.baseline_scenario_id, payload.target_scenario_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/{scenario_id}")
def get_scenario(scenario_id: str, db: Session = Depends(get_db)):
    scen = db.get(Scenario, scenario_id)
    if not scen:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_id}' not found")
    return scenario_service.serialize_scenario(scen)


@router.patch("/{scenario_id}")
def update_scenario(scenario_id: str, payload: ScenarioUpdate, db: Session = Depends(get_db)):
    scen = scenario_service.update_scenario(db, scenario_id, payload)
    if not scen:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_id}' not found")
    return scenario_service.serialize_scenario(scen)


@router.post("/{scenario_id}/clone", status_code=201)
def clone_scenario(scenario_id: str, payload: ScenarioCloneRequest | None = None, db: Session = Depends(get_db)):
    scen = scenario_service.clone_scenario(db, scenario_id, payload.name if payload else None)
    if not scen:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_id}' not found")
    return scenario_service.serialize_scenario(scen)


@router.delete("/{scenario_id}")
def delete_scenario(scenario_id: str, db: Session = Depends(get_db)):
    scen = db.get(Scenario, scenario_id)
    if not scen:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_id}' not found")
    db.delete(scen)
    db.commit()
    return {"deleted": True, "id": scenario_id}


@router.post("/{scenario_id}/run")
def run_scenario(scenario_id: str, db: Session = Depends(get_db)):
    outcome = scenario_service.run_and_persist_scenario(db, scenario_id)
    if not outcome:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_id}' not found")
    scen, res = outcome
    return {
        "scenario": scenario_service.serialize_scenario(scen),
        "result_id": res.id,
        "simulation_metrics": res.simulation_metrics,
    }
