from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.api_schemas import AIAnalyzeRequest, AIAnalyzeResponse
from app.services.gemini_service import analyze_with_ai
from app.simulation.engine import simulation_engine

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.post("/analyze", response_model=AIAnalyzeResponse)
async def ai_analyze(payload: AIAnalyzeRequest, db: Session = Depends(get_db)):
    return await analyze_with_ai(
        db=db,
        engine=simulation_engine,
        question=payload.question,
        baseline_scenario_id=payload.baseline_scenario_id,
        target_scenario_id=payload.target_scenario_id,
        include_live_state=payload.include_live_state,
    )
