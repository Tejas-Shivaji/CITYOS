export type LayerKey =
  | "traffic"
  | "roads"
  | "buildings"
  | "electricity"
  | "water"
  | "incidents"
  | "population";

export type CameraPresetKey =
  | "overview"
  | "cbd"
  | "midtown"
  | "utilities"
  | "harbor"
  | "topdown";

export interface CityZone {
  id: string;
  name: string;
  zone_type: "residential" | "commercial" | "industrial" | "public_infrastructure" | "green_space";
  coordinates: {
    x: number;
    z: number;
    width: number;
    depth: number;
    polygon: number[][];
  };
  configuration: {
    population_density: number;
    base_power_mw: number;
    base_water_lpm: number;
    trip_weight: number;
    priority: number;
    description: string;
  };
}

export interface CityNode {
  id: string;
  name: string;
  x: number;
  z: number;
  zone_id: string;
  signal_capacity: number;
}

export interface CityRoad {
  id: string;
  name: string;
  source_node: string;
  destination_node: string;
  length: number;
  capacity: number;
  status: "open" | "closed" | "restricted";
  road_type: string;
  lanes: number;
  free_flow_speed: number;
  zone_id: string;
  coordinates: number[][];
  capacity_factor: number;
}

export interface CityBuilding {
  id: string;
  name: string;
  zone_id: string;
  building_type: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  floors: number;
  occupancy: number;
  power_rating_kw: number;
  water_rating_lpm: number;
  is_landmark: boolean;
}

export interface InfrastructureMarker {
  id: string;
  kind: string;
  name: string;
  x: number;
  z: number;
  zone_id: string;
}

export interface CityStaticData {
  is_simulated: boolean;
  city_name: string;
  disclaimer: string;
  zones: CityZone[];
  nodes: CityNode[];
  roads: CityRoad[];
  buildings: CityBuilding[];
  infrastructure_markers: InfrastructureMarker[];
  network_summary: {
    total_nodes: number;
    total_roads: number;
    directed_edges: number;
    open_roads: number;
    closed_roads: string[];
    active_connected_components: number;
  };
}

export interface VehicleTelemetry {
  id: string;
  vehicle_type: "car" | "bus" | "freight" | "emergency";
  origin_node: string;
  destination_node: string;
  current_road_id: string;
  x: number;
  z: number;
  heading_rad: number;
  speed_mps: number;
  queued: boolean;
  rerouted: boolean;
  stranded: boolean;
}

export interface RoadMetric {
  road_id: string;
  name: string;
  status: "open" | "closed" | "restricted";
  vehicle_count: number;
  queue_length: number;
  utilization_pct: number;
  speed_mps: number;
  free_flow_speed_mps: number;
  travel_time_s: number | null;
  congestion_score: number;
  lanes: number;
  capacity_vph: number;
}

export interface CongestedIntersection {
  node_id: string;
  name: string;
  zone_id: string;
  queue_length: number;
  inbound_utilization_pct: number;
  congestion_score: number;
}

export interface ZoneElectricity {
  zone_id: string;
  zone_name: string;
  zone_type: string;
  priority: number;
  demand_mw: number;
  allocated_mw: number;
  deficit_mw: number;
  feeder_capacity_mw: number;
  utilization_pct: number;
  supply_adequacy_pct: number;
  status: string;
  outage_active: boolean;
}

export interface ZoneWater {
  zone_id: string;
  zone_name: string;
  zone_type: string;
  priority: number;
  demand_lpm: number;
  allocated_lpm: number;
  shortage_lpm: number;
  availability_pct: number;
  status: string;
}

export interface WaterPipeline {
  id: string;
  name: string;
  from_node: string;
  to_node: string;
  capacity_lpm: number;
  effective_capacity_lpm: number;
  flow_lpm: number;
  utilization_pct: number;
  status: "operational" | "strained" | "disrupted";
}

export interface WaterReservoir {
  id: string;
  name: string;
  zone_id: string;
  capacity_ml: number;
  level_ml: number;
  level_pct: number;
  x: number;
  z: number;
}

export interface IncidentItem {
  id: string;
  category:
    | "road_closure"
    | "traffic_accident"
    | "power_outage"
    | "pipeline_failure"
    | "infrastructure_maintenance"
    | "high_demand_event";
  severity: "low" | "medium" | "high" | "critical";
  location: string;
  affected_infrastructure: string;
  status: "active" | "resolved";
  description: string;
  created_timestamp: string;
  resolved_timestamp: string | null;
}

export interface SimulationConfigState {
  speed_multiplier: number;
  traffic_demand: number;
  electricity_demand: number;
  water_demand: number;
  power_disruption_pct: number;
  pipeline_disruption_pct: number;
  simulation_hour: number;
  duration_steps: number;
}

export interface SimulationStatePayload {
  is_simulated: boolean;
  city_name: string;
  status: "paused" | "running";
  step_count: number;
  sim_time_s: number;
  progress_pct: number;
  active_scenario_id: string | null;
  active_scenario_name: string;
  config: SimulationConfigState;
  health: {
    overall_score: number;
    city_status: string;
    traffic_health_score: number;
    electricity_health_score: number;
    water_health_score: number;
  };
  traffic: {
    active_vehicles: number;
    completed_trips: number;
    rerouted_vehicles: number;
    stranded_vehicles: number;
    average_road_utilization_pct: number;
    congestion_index: number;
    average_travel_time_s: number;
    freeflow_travel_time_s: number;
    total_queue_length: number;
    closed_roads_count: number;
    congested_intersections: CongestedIntersection[];
    road_metrics: Record<string, RoadMetric>;
  };
  electricity: {
    total_demand_mw: number;
    total_supply_mw: number;
    total_capacity_mw: number;
    total_delivered_mw: number;
    estimated_deficit_mw: number;
    utilization_pct: number;
    reserve_margin_mw: number;
    overloaded_zones: ZoneElectricity[];
    zone_breakdown: ZoneElectricity[];
    generators: Array<{
      id: string;
      name: string;
      kind: string;
      capacity_mw: number;
      available_mw: number;
      x: number;
      z: number;
    }>;
    feeders: Array<{
      id: string;
      name: string;
      from_id: string;
      to_zone: string;
      capacity_mw: number;
      flow_mw: number;
      demand_mw: number;
      utilization_pct: number;
      status: string;
    }>;
    assumptions: string[];
  };
  water: {
    total_demand_lpm: number;
    total_supply_lpm: number;
    total_source_capacity_lpm: number;
    estimated_shortage_lpm: number;
    water_availability_pct: number;
    reservoir_level_pct: number;
    distribution_efficiency_pct: number;
    reservoirs: WaterReservoir[];
    sources: Array<{
      id: string;
      name: string;
      capacity_lpm: number;
      active_inflow_lpm: number;
      to_node: string;
    }>;
    pipelines: WaterPipeline[];
    zone_breakdown: ZoneWater[];
    affected_zones: ZoneWater[];
    assumptions: string[];
  };
  vehicles: VehicleTelemetry[];
  roads_status: Record<string, CityRoad>;
  active_incidents_count: number;
  active_incidents: IncidentItem[];
  timestamp: string;
}

export interface RoadClosureComparison {
  is_simulated: boolean;
  road_id: string;
  road_name: string;
  source_node: string;
  destination_node: string;
  alternate_routes_available: boolean;
  unreachable_od_count: number;
  disruption_summary: string;
  before_metrics: {
    congestion_index: number;
    average_travel_time_s: number;
    average_road_utilization_pct: number;
    total_queue_length: number;
    stranded_vehicles: number;
  };
  after_metrics: {
    congestion_index: number;
    average_travel_time_s: number;
    average_road_utilization_pct: number;
    total_queue_length: number;
    stranded_vehicles: number;
  };
  deltas: {
    congestion_delta: number;
    travel_time_delta_s: number;
    utilization_delta_pct: number;
    queue_delta: number;
  };
  road_density_deltas: Array<{
    road_id: string;
    name: string;
    before_utilization_pct: number;
    after_utilization_pct: number;
    delta_utilization_pct: number;
    before_vehicles: number;
    after_vehicles: number;
    status: string;
  }>;
  changed_routes: Array<{
    origin: string;
    destination: string;
    origin_name: string;
    destination_name: string;
    before_path: string[];
    before_roads: string[];
    after_path: string[] | null;
    after_roads: string[];
    travel_time_before_s: number;
    travel_time_after_s: number | null;
    delay_delta_s: number | null;
    status: "REROUTED" | "NO_ALTERNATE_PATH";
  }>;
  affected_intersections: Array<{
    node_id: string;
    name: string;
    queue_before: number;
    queue_after: number;
    queue_delta: number;
    congestion_score_after: number;
  }>;
}

export interface ScenarioConfig {
  traffic_demand: number;
  electricity_demand: number;
  water_demand: number;
  speed_multiplier: number;
  start_hour: number;
  duration_steps: number;
  closed_roads: string[];
  restricted_roads: string[];
  power_disruption_pct: number;
  outage_zones: string[];
  pipeline_disruption_pct: number;
  disrupted_pipelines: string[];
}

export interface ScenarioItem {
  id: string;
  name: string;
  description: string;
  configuration: ScenarioConfig;
  created_timestamp: string;
  runs_count: number;
  latest_result: {
    id: number;
    result_timestamp: string;
    simulation_metrics: {
      is_simulated: boolean;
      steps_executed: number;
      summary: Record<string, any>;
      time_series: Array<Record<string, number>>;
      electricity: SimulationStatePayload["electricity"];
      water: SimulationStatePayload["water"];
    };
  } | null;
}

export interface ScenarioComparisonResult {
  is_simulated: boolean;
  baseline: {
    id: string;
    name: string;
    summary: Record<string, any>;
    electricity_zones: ZoneElectricity[];
    water_zones: ZoneWater[];
  };
  target: {
    id: string;
    name: string;
    summary: Record<string, any>;
    electricity_zones: ZoneElectricity[];
    water_zones: ZoneWater[];
  };
  comparisons: Array<{
    metric: string;
    label: string;
    unit: string;
    baseline: number;
    target: number;
    delta: number;
    pct_change: number;
  }>;
  time_series: Array<{
    step: number;
    sim_time_s: number;
    baseline_congestion: number;
    target_congestion: number;
    baseline_travel_time: number;
    target_travel_time: number;
    baseline_water_avail: number;
    target_water_avail: number;
    baseline_health: number;
    target_health: number;
  }>;
}

export interface AIAnalyzeResponse {
  question: string;
  source: "gemini" | "deterministic_fallback";
  model: string;
  generated_at: string;
  simulation_facts: string[];
  calculated_indicators: Array<{ name: string; value: string; status: string }>;
  ai_interpretation: string;
  suggested_actions: string[];
  simulated_data_notice: string;
}

export type SelectedEntity =
  | { type: "road"; id: string }
  | { type: "building"; id: string }
  | { type: "zone"; id: string }
  | { type: "incident"; id: string }
  | { type: "intersection"; id: string }
  | null;
