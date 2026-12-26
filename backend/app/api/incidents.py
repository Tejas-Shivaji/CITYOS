from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.api_schemas import IncidentCreate, IncidentOut, IncidentUpdate
from app.services import incident_service
from app.simulation.engine import simulation_engine

router = APIRouter(prefix="/api/incidents", tags=["incidents"])


@router.get("", response_model=list[IncidentOut])
def get_incidents(db: Session = Depends(get_db)):
    return incident_service.list_incidents(db)


@router.post("", response_model=IncidentOut, status_code=201)
def create_incident(payload: IncidentCreate, db: Session = Depends(get_db)):
    try:
        return incident_service.create_incident(db, simulation_engine, payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.patch("/{incident_id}", response_model=IncidentOut)
def update_incident(incident_id: str, payload: IncidentUpdate, db: Session = Depends(get_db)):
    inc = incident_service.update_incident(db, simulation_engine, incident_id, payload)
    if not inc:
        raise HTTPException(status_code=404, detail=f"Incident '{incident_id}' not found")
    return inc


@router.delete("/{incident_id}")
def delete_incident(incident_id: str, db: Session = Depends(get_db)):
    ok = incident_service.delete_incident(db, simulation_engine, incident_id)
    if not ok:
        raise HTTPException(status_code=404, detail=f"Incident '{incident_id}' not found")
    return {"deleted": True, "id": incident_id}
