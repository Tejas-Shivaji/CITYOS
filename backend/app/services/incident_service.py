from datetime import datetime, timezone
from uuid import uuid4
from sqlalchemy.orm import Session

from app.models.entities import Incident, Road
from app.schemas.api_schemas import IncidentCreate, IncidentUpdate
from app.simulation.engine import SimulationEngine


def _serialize_incident(inc: Incident) -> dict:
    return {
        "id": inc.id,
        "category": inc.category,
        "severity": inc.severity,
        "location": inc.location,
        "affected_infrastructure": inc.affected_infrastructure,
        "status": inc.status,
        "description": inc.description,
        "created_timestamp": inc.created_timestamp.isoformat() if inc.created_timestamp else None,
        "resolved_timestamp": inc.resolved_timestamp.isoformat() if inc.resolved_timestamp else None,
    }


def validate_infrastructure_target(engine: SimulationEngine, category: str, target: str) -> None:
    valid_roads = set(engine.city.roads.keys())
    valid_zones = set(engine.city.zones.keys())
    valid_pipes = {p["id"] for p in engine.water.pipeline_defs}

    if category in ("road_closure", "traffic_accident", "infrastructure_maintenance"):
        if target not in valid_roads:
            raise ValueError(f"Unknown road ID '{target}'. Valid examples: R08, R23, R34.")
    elif category in ("power_outage", "high_demand_event"):
        if target not in valid_zones:
            raise ValueError(f"Unknown zone ID '{target}'. Valid examples: Z-CBD, Z-TECH-E.")
    elif category == "pipeline_failure":
        if target not in valid_pipes and target not in valid_zones:
            raise ValueError(f"Unknown pipeline/zone ID '{target}'. Valid examples: P04, P06, Z-CBD.")


def sync_engine_with_db_incidents(db: Session, engine: SimulationEngine) -> list[dict]:
    active_rows = db.query(Incident).filter(Incident.status == "active").order_by(Incident.created_timestamp.desc()).all()
    serialized = [_serialize_incident(r) for r in active_rows]
    engine.sync_incidents(serialized)

    # Also persist road statuses back to Road table
    for rid, rdata in engine.city.roads.items():
        road_row = db.get(Road, rid)
        if road_row and road_row.status != rdata.status:
            road_row.status = rdata.status
    db.commit()
    return serialized


def list_incidents(db: Session) -> list[Incident]:
    return db.query(Incident).order_by(Incident.created_timestamp.desc()).all()


def create_incident(db: Session, engine: SimulationEngine, payload: IncidentCreate) -> Incident:
    validate_infrastructure_target(engine, payload.category, payload.affected_infrastructure)
    inc = Incident(
        id=f"INC-{uuid4().hex[:6].upper()}",
        category=payload.category,
        severity=payload.severity,
        location=payload.location,
        affected_infrastructure=payload.affected_infrastructure,
        status="active",
        description=payload.description,
    )
    db.add(inc)
    db.commit()
    db.refresh(inc)
    sync_engine_with_db_incidents(db, engine)
    return inc


def update_incident(db: Session, engine: SimulationEngine, incident_id: str, payload: IncidentUpdate) -> Incident | None:
    inc = db.get(Incident, incident_id)
    if not inc:
        return None
    if payload.status is not None:
        inc.status = payload.status
        inc.resolved_timestamp = datetime.now(timezone.utc) if payload.status == "resolved" else None
    if payload.severity is not None:
        inc.severity = payload.severity
    if payload.description is not None:
        inc.description = payload.description
    db.commit()
    db.refresh(inc)
    sync_engine_with_db_incidents(db, engine)
    return inc


def delete_incident(db: Session, engine: SimulationEngine, incident_id: str) -> bool:
    inc = db.get(Incident, incident_id)
    if not inc:
        return False
    db.delete(inc)
    db.commit()
    sync_engine_with_db_incidents(db, engine)
    return True
