from dataclasses import dataclass, field
from typing import Any


@dataclass
class ZoneData:
    id: str
    name: str
    zone_type: str  # residential, commercial, industrial, public_infrastructure, green_space
    x: float
    z: float
    width: float
    depth: float
    polygon: list[list[float]]
    population_density: float
    base_power_mw: float
    base_water_lpm: float
    trip_weight: float
    priority: int  # 1 = critical public infra, 4 = deferrable industrial
    description: str

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "zone_type": self.zone_type,
            "coordinates": {
                "x": self.x,
                "z": self.z,
                "width": self.width,
                "depth": self.depth,
                "polygon": self.polygon,
            },
            "configuration": {
                "population_density": self.population_density,
                "base_power_mw": self.base_power_mw,
                "base_water_lpm": self.base_water_lpm,
                "trip_weight": self.trip_weight,
                "priority": self.priority,
                "description": self.description,
            },
        }


@dataclass
class NodeData:
    id: str
    name: str
    x: float
    z: float
    zone_id: str
    signal_capacity: int = 1800

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "x": self.x,
            "z": self.z,
            "zone_id": self.zone_id,
            "signal_capacity": self.signal_capacity,
        }


@dataclass
class RoadData:
    id: str
    name: str
    source_node: str
    destination_node: str
    length: float
    capacity: int  # vehicles/hr
    status: str  # open | closed | restricted
    road_type: str  # arterial | avenue | collector | spur
    lanes: int
    free_flow_speed: float  # m/s
    zone_id: str
    coordinates: list[list[float]]
    capacity_factor: float = 1.0  # modified by incidents (e.g., 0.45 for accident, 0.0 for closed)

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "source_node": self.source_node,
            "destination_node": self.destination_node,
            "length": round(self.length, 2),
            "capacity": self.capacity,
            "status": self.status,
            "road_type": self.road_type,
            "lanes": self.lanes,
            "free_flow_speed": self.free_flow_speed,
            "zone_id": self.zone_id,
            "coordinates": self.coordinates,
            "capacity_factor": round(self.capacity_factor, 2),
        }


@dataclass
class BuildingData:
    id: str
    name: str
    zone_id: str
    building_type: str
    x: float
    z: float
    width: float
    depth: float
    height: float
    floors: int
    occupancy: int
    power_rating_kw: float
    water_rating_lpm: float
    is_landmark: bool = False

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "zone_id": self.zone_id,
            "building_type": self.building_type,
            "x": round(self.x, 2),
            "z": round(self.z, 2),
            "width": round(self.width, 2),
            "depth": round(self.depth, 2),
            "height": round(self.height, 2),
            "floors": self.floors,
            "occupancy": self.occupancy,
            "power_rating_kw": round(self.power_rating_kw, 1),
            "water_rating_lpm": round(self.water_rating_lpm, 1),
            "is_landmark": self.is_landmark,
        }


@dataclass
class VehicleState:
    id: str
    vehicle_type: str  # car | bus | freight | emergency
    origin_node: str
    destination_node: str
    path: list[str]
    path_index: int
    current_road_id: str
    progress: float  # 0.0 to 1.0 on edge path[path_index] -> path[path_index + 1]
    x: float
    z: float
    heading_rad: float
    speed_mps: float
    queued: bool = False
    rerouted: bool = False
    stranded: bool = False
    elapsed_time_s: float = 0.0
    baseline_freeflow_s: float = 0.0

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "vehicle_type": self.vehicle_type,
            "origin_node": self.origin_node,
            "destination_node": self.destination_node,
            "current_road_id": self.current_road_id,
            "x": round(self.x, 2),
            "z": round(self.z, 2),
            "heading_rad": round(self.heading_rad, 3),
            "speed_mps": round(self.speed_mps, 2),
            "queued": self.queued,
            "rerouted": self.rerouted,
            "stranded": self.stranded,
        }


@dataclass
class SimulationConfig:
    speed_multiplier: float = 1.0
    traffic_demand: float = 1.0
    electricity_demand: float = 1.0
    water_demand: float = 1.0
    power_disruption_pct: float = 0.0
    pipeline_disruption_pct: float = 0.0
    simulation_hour: float = 9.0
    duration_steps: int = 120

    def to_dict(self) -> dict[str, Any]:
        return {
            "speed_multiplier": self.speed_multiplier,
            "traffic_demand": self.traffic_demand,
            "electricity_demand": self.electricity_demand,
            "water_demand": self.water_demand,
            "power_disruption_pct": self.power_disruption_pct,
            "pipeline_disruption_pct": self.pipeline_disruption_pct,
            "simulation_hour": round(self.simulation_hour, 2),
            "duration_steps": self.duration_steps,
        }


@dataclass
class CityInfrastructureState:
    city_name: str
    disclaimer: str
    zones: dict[str, ZoneData] = field(default_factory=dict)
    nodes: dict[str, NodeData] = field(default_factory=dict)
    roads: dict[str, RoadData] = field(default_factory=dict)
    buildings: list[BuildingData] = field(default_factory=list)
    infrastructure_markers: list[dict[str, Any]] = field(default_factory=list)
