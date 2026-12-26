from datetime import datetime, timezone
from sqlalchemy import DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class CityZone(Base):
    __tablename__ = "city_zones"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    zone_type: Mapped[str] = mapped_column(String(48), nullable=False)
    coordinates: Mapped[dict] = mapped_column(JSON, nullable=False)
    configuration: Mapped[dict] = mapped_column(JSON, nullable=False)


class Road(Base):
    __tablename__ = "roads"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    source_node: Mapped[str] = mapped_column(String(32), nullable=False)
    destination_node: Mapped[str] = mapped_column(String(32), nullable=False)
    length: Mapped[float] = mapped_column(Float, nullable=False)
    capacity: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="open")
    road_type: Mapped[str] = mapped_column(String(32), nullable=False, default="arterial")
    lanes: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    free_flow_speed: Mapped[float] = mapped_column(Float, nullable=False, default=14.0)
    zone_id: Mapped[str] = mapped_column(String(32), nullable=False, default="Z-CBD")
    coordinates: Mapped[list] = mapped_column(JSON, nullable=False)


class Simulation(Base):
    __tablename__ = "simulations"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="paused")
    configuration: Mapped[dict] = mapped_column(JSON, nullable=False)
    started_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    completed_timestamp: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    snapshots: Mapped[list["SimulationSnapshot"]] = relationship(
        back_populates="simulation", cascade="all, delete-orphan"
    )


class Incident(Base):
    __tablename__ = "incidents"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    category: Mapped[str] = mapped_column(String(48), nullable=False)
    severity: Mapped[str] = mapped_column(String(24), nullable=False)
    location: Mapped[str] = mapped_column(String(160), nullable=False)
    affected_infrastructure: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="active")
    description: Mapped[str] = mapped_column(Text, nullable=False)
    created_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    resolved_timestamp: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Scenario(Base):
    __tablename__ = "scenarios"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    configuration: Mapped[dict] = mapped_column(JSON, nullable=False)
    created_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    results: Mapped[list["ScenarioResult"]] = relationship(
        back_populates="scenario", cascade="all, delete-orphan", order_by="ScenarioResult.id.desc()"
    )


class ScenarioResult(Base):
    __tablename__ = "scenario_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    scenario_id: Mapped[str] = mapped_column(String(64), ForeignKey("scenarios.id", ondelete="CASCADE"), nullable=False)
    simulation_metrics: Mapped[dict] = mapped_column(JSON, nullable=False)
    result_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    scenario: Mapped["Scenario"] = relationship(back_populates="results")


class SimulationSnapshot(Base):
    __tablename__ = "simulation_snapshots"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    simulation_id: Mapped[str] = mapped_column(String(64), ForeignKey("simulations.id", ondelete="CASCADE"), nullable=False)
    simulation_time: Mapped[float] = mapped_column(Float, nullable=False)
    traffic_metrics: Mapped[dict] = mapped_column(JSON, nullable=False)
    electricity_metrics: Mapped[dict] = mapped_column(JSON, nullable=False)
    water_metrics: Mapped[dict] = mapped_column(JSON, nullable=False)
    created_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    simulation: Mapped["Simulation"] = relationship(back_populates="snapshots")
