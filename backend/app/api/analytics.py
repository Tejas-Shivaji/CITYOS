from fastapi import APIRouter

from app.services import analytics_service
from app.simulation.engine import simulation_engine

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/traffic")
def analytics_traffic():
    return analytics_service.get_traffic_analytics(simulation_engine)


@router.get("/electricity")
def analytics_electricity():
    return analytics_service.get_electricity_analytics(simulation_engine)


@router.get("/water")
def analytics_water():
    return analytics_service.get_water_analytics(simulation_engine)
