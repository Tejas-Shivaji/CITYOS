from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, Field

from app.config import settings


RoadStatus = Literal["open", "closed", "restricted"]
IncidentCategory = Literal[
    "road_closure",
    "traffic_accident",
    "power_outage",
    "pipeline_failure",
    "infrastructure_maintenance",
    "high_demand_event",
]
IncidentSeverity = Literal["low", "medium", "high", "critical"]
IncidentStatus = Literal["active", "resolved"]


class SimulationConfigUpdate(BaseModel):
    speed_multiplier: float | None = Field(
        default=None, ge=settings.min_speed_multiplier, le=settings.max_speed_multiplier
    )
    traffic_demand: float | None = Field(
        default=None, ge=settings.min_demand_multiplier, le=settings.max_demand_multiplier
    )
    electricity_demand: float | None = Field(
        default=None, ge=settings.min_demand_multiplier, le=settings.max_demand_multiplier
    )
    water_demand: float | None = Field(
        default=None, ge=settings.min_demand_multiplier, le=settings.max_demand_multiplier
    )
    power_disruption_pct: float | None = Field(default=None, ge=0.0, le=90.0)
    pipeline_disruption_pct: float | None = Field(default=None, ge=0.0, le=90.0)
    simulation_hour: float | None = Field(default=None, ge=0.0, lt=24.0)
    duration_steps: int | None = Field(default=None, ge=6, le=settings.max_simulation_steps_per_request)


class SimulationStepRequest(BaseModel):
    steps: int = Field(default=1, ge=1, le=settings.max_simulation_steps_per_request)


class RoadStatusUpdate(BaseModel):
    status: RoadStatus
    reason: str | None = Field(default=None, max_length=240)


class PipelineStatusUpdate(BaseModel):
    status: Literal["operational", "disrupted"]


class IncidentCreate(BaseModel):
    category: IncidentCategory
    severity: IncidentSeverity = "high"
    location: str = Field(min_length=2, max_length=160)
    affected_infrastructure: str = Field(min_length=2, max_length=64)
    description: str = Field(min_length=4, max_length=500)


class IncidentUpdate(BaseModel):
    status: IncidentStatus | None = None
    severity: IncidentSeverity | None = None
    description: str | None = Field(default=None, min_length=4, max_length=500)


class IncidentOut(BaseModel):
    id: str
    category: str
    severity: str
    location: str
    affected_infrastructure: str
    status: str
    description: str
    created_timestamp: datetime
    resolved_timestamp: datetime | None = None

    model_config = {"from_attributes": True}


class ScenarioConfigSchema(BaseModel):
    traffic_demand: float = Field(default=1.0, ge=settings.min_demand_multiplier, le=settings.max_demand_multiplier)
    electricity_demand: float = Field(default=1.0, ge=settings.min_demand_multiplier, le=settings.max_demand_multiplier)
    water_demand: float = Field(default=1.0, ge=settings.min_demand_multiplier, le=settings.max_demand_multiplier)
    speed_multiplier: float = Field(default=1.0, ge=settings.min_speed_multiplier, le=settings.max_speed_multiplier)
    start_hour: float = Field(default=9.0, ge=0.0, lt=24.0)
    duration_steps: int = Field(default=36, ge=6, le=settings.max_simulation_steps_per_request)
    closed_roads: list[str] = Field(default_factory=list)
    restricted_roads: list[str] = Field(default_factory=list)
    power_disruption_pct: float = Field(default=0.0, ge=0.0, le=90.0)
    outage_zones: list[str] = Field(default_factory=list)
    pipeline_disruption_pct: float = Field(default=0.0, ge=0.0, le=90.0)
    disrupted_pipelines: list[str] = Field(default_factory=list)


class ScenarioCreate(BaseModel):
    name: str = Field(min_length=2, max_length=128)
    description: str = Field(default="", max_length=500)
    configuration: ScenarioConfigSchema


class ScenarioUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=128)
    description: str | None = Field(default=None, max_length=500)
    configuration: ScenarioConfigSchema | None = None


class ScenarioCloneRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=128)


class ScenarioCompareRequest(BaseModel):
    baseline_scenario_id: str = Field(min_length=1, max_length=64)
    target_scenario_id: str = Field(min_length=1, max_length=64)


class AIAnalyzeRequest(BaseModel):
    question: str = Field(min_length=3, max_length=1000)
    baseline_scenario_id: str | None = Field(default=None, max_length=64)
    target_scenario_id: str | None = Field(default=None, max_length=64)
    include_live_state: bool = True


class AIAnalyzeResponse(BaseModel):
    question: str
    source: Literal["gemini", "deterministic_fallback"]
    model: str
    generated_at: datetime
    simulation_facts: list[str]
    calculated_indicators: list[dict[str, Any]]
    ai_interpretation: str
    suggested_actions: list[str]
    simulated_data_notice: str
