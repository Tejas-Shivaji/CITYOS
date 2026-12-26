import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AppRoutes } from "../App";
import { useCityStore } from "../store/useCityStore";
import { cityApi } from "../api/client";

const MOCK_CITY = {
  is_simulated: true,
  city_name: "Aurelia Metro (Simulated Urban Twin)",
  disclaimer: "SIMULATED DATA",
  zones: [
    {
      id: "Z-CBD",
      name: "Central Financial & Civic Core",
      zone_type: "commercial",
      coordinates: { x: 0, z: 0, width: 110, depth: 110, polygon: [] },
      configuration: {
        population_density: 9200,
        base_power_mw: 48,
        base_water_lpm: 11500,
        trip_weight: 1.6,
        priority: 2,
        description: "Downtown commercial core",
      },
    },
  ],
  nodes: [
    { id: "N08", name: "Central Square North", x: 0, z: -40, zone_id: "Z-CBD", signal_capacity: 2200 },
    { id: "N13", name: "Central Square South", x: 0, z: 40, zone_id: "Z-CBD", signal_capacity: 2200 },
  ],
  roads: [
    {
      id: "R23",
      name: "Midtown Spine Arterial",
      source_node: "N08",
      destination_node: "N13",
      length: 80,
      capacity: 2800,
      status: "open",
      road_type: "arterial",
      lanes: 3,
      free_flow_speed: 15.5,
      zone_id: "Z-CBD",
      coordinates: [
        [0, -40],
        [0, 40],
      ],
      capacity_factor: 1.0,
    },
  ],
  buildings: [
    {
      id: "BLD-001",
      name: "Central Civic Tower",
      zone_id: "Z-CBD",
      building_type: "commercial",
      x: 15,
      z: 15,
      width: 20,
      depth: 20,
      height: 45,
      floors: 13,
      occupancy: 220,
      power_rating_kw: 396,
      water_rating_lpm: 99,
      is_landmark: true,
    },
  ],
  infrastructure_markers: [],
  network_summary: {
    total_nodes: 2,
    total_roads: 1,
    directed_edges: 2,
    open_roads: 1,
    closed_roads: [],
    active_connected_components: 1,
  },
};

const makeSimState = (overrides: Record<string, any> = {}) => ({
  is_simulated: true,
  city_name: "Aurelia Metro (Simulated Urban Twin)",
  status: "paused",
  step_count: 10,
  sim_time_s: 50,
  progress_pct: 8.3,
  active_scenario_id: "SCEN-A",
  active_scenario_name: "Scenario A: Normal Weekday Traffic",
  config: {
    speed_multiplier: 1.0,
    traffic_demand: 1.0,
    electricity_demand: 1.0,
    water_demand: 1.0,
    power_disruption_pct: 0,
    pipeline_disruption_pct: 0,
    simulation_hour: 9.0,
    duration_steps: 120,
  },
  health: {
    overall_score: 88.5,
    city_status: "OPTIMAL",
    traffic_health_score: 86.0,
    electricity_health_score: 94.0,
    water_health_score: 96.0,
  },
  traffic: {
    active_vehicles: 150,
    completed_trips: 12,
    rerouted_vehicles: 0,
    stranded_vehicles: 0,
    average_road_utilization_pct: 28.5,
    congestion_index: 22.4,
    average_travel_time_s: 34.5,
    freeflow_travel_time_s: 28.0,
    total_queue_length: 4,
    closed_roads_count: 0,
    congested_intersections: [
      {
        node_id: "N08",
        name: "Central Square North",
        zone_id: "Z-CBD",
        queue_length: 2,
        inbound_utilization_pct: 32.0,
        congestion_score: 34.4,
      },
    ],
    road_metrics: {
      R23: {
        road_id: "R23",
        name: "Midtown Spine Arterial",
        status: "open",
        vehicle_count: 8,
        queue_length: 1,
        utilization_pct: 46.7,
        speed_mps: 13.8,
        free_flow_speed_mps: 15.5,
        travel_time_s: 5.8,
        congestion_score: 38.0,
        lanes: 3,
        capacity_vph: 2800,
      },
    },
  },
  electricity: {
    total_demand_mw: 182.4,
    total_supply_mw: 244.0,
    total_capacity_mw: 252.0,
    total_delivered_mw: 182.4,
    estimated_deficit_mw: 0,
    utilization_pct: 74.8,
    reserve_margin_mw: 61.6,
    overloaded_zones: [],
    zone_breakdown: [
      {
        zone_id: "Z-CBD",
        zone_name: "Central Financial & Civic Core",
        zone_type: "commercial",
        priority: 2,
        demand_mw: 48.0,
        allocated_mw: 48.0,
        deficit_mw: 0,
        feeder_capacity_mw: 68.0,
        utilization_pct: 70.6,
        supply_adequacy_pct: 100,
        status: "normal",
        outage_active: false,
      },
    ],
    generators: [{ id: "GEN-MAIN", name: "Baseload", kind: "thermal", capacity_mw: 150, available_mw: 150, x: -160, z: -135 }],
    feeders: [{ id: "FEED-01", name: "CBD Trunk", from_id: "GEN-MAIN", to_zone: "Z-CBD", capacity_mw: 68, flow_mw: 48, demand_mw: 48, utilization_pct: 70.6, status: "normal" }],
    assumptions: ["Simplified nodal energy balance."],
  },
  water: {
    total_demand_lpm: 54000,
    total_supply_lpm: 54000,
    total_source_capacity_lpm: 78000,
    estimated_shortage_lpm: 0,
    water_availability_pct: 100.0,
    reservoir_level_pct: 80.8,
    distribution_efficiency_pct: 100.0,
    reservoirs: [{ id: "RES-HIGHLAND", name: "Highland Reservoir", zone_id: "Z-CBD", capacity_ml: 12, level_ml: 9.84, level_pct: 82.0, x: -145, z: -95 }],
    sources: [{ id: "WS-RIVER", name: "River Intake", capacity_lpm: 52000, active_inflow_lpm: 52000, to_node: "RES-HIGHLAND" }],
    pipelines: [{ id: "P04", name: "Central CBD Primary Main", from_node: "RES-HIGHLAND", to_node: "Z-CBD", capacity_lpm: 14500, effective_capacity_lpm: 14500, flow_lpm: 11500, utilization_pct: 79.3, status: "operational" }],
    zone_breakdown: [{ zone_id: "Z-CBD", zone_name: "Central Core", zone_type: "commercial", priority: 2, demand_lpm: 11500, allocated_lpm: 11500, shortage_lpm: 0, availability_pct: 100, status: "normal" }],
    affected_zones: [],
    assumptions: ["Simplified min-cost max-flow distribution."],
  },
  vehicles: [
    {
      id: "VEH-00001",
      vehicle_type: "car",
      origin_node: "N08",
      destination_node: "N13",
      current_road_id: "R23",
      x: 2.1,
      z: 0,
      heading_rad: 0,
      speed_mps: 13.8,
      queued: false,
      rerouted: false,
      stranded: false,
    },
  ],
  roads_status: {
    R23: MOCK_CITY.roads[0],
  },
  active_incidents_count: 0,
  active_incidents: [],
  timestamp: "2026-11-28T13:00:00Z",
  ...overrides,
});

const MOCK_SCENARIOS = [
  {
    id: "SCEN-A",
    name: "Scenario A: Normal Weekday Traffic",
    description: "Baseline",
    configuration: makeSimState().config,
    created_timestamp: "2026-11-28T12:00:00Z",
    runs_count: 1,
    latest_result: {
      id: 1,
      result_timestamp: "2026-11-28T12:01:00Z",
      simulation_metrics: {
        is_simulated: true,
        steps_executed: 30,
        summary: {
          congestion_index: 22.4,
          overall_health_score: 88.5,
          water_availability_pct: 100.0,
          electricity_demand_mw: 182.4,
        },
        time_series: [],
        electricity: makeSimState().electricity,
        water: makeSimState().water,
      },
    },
  },
  {
    id: "SCEN-B",
    name: "Scenario B: Central Arterial Road Closed (R23)",
    description: "R23 closed",
    configuration: makeSimState().config,
    created_timestamp: "2026-11-28T12:00:00Z",
    runs_count: 1,
    latest_result: {
      id: 2,
      result_timestamp: "2026-11-28T12:02:00Z",
      simulation_metrics: {
        is_simulated: true,
        steps_executed: 30,
        summary: {
          congestion_index: 31.2,
          overall_health_score: 81.0,
          water_availability_pct: 100.0,
          electricity_demand_mw: 182.4,
        },
        time_series: [],
        electricity: makeSimState().electricity,
        water: makeSimState().water,
      },
    },
  },
];

describe("CITYOS Frontend Application Tests", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useCityStore.setState({
      city: MOCK_CITY as any,
      simState: makeSimState() as any,
      incidents: [],
      scenarios: MOCK_SCENARIOS as any,
      closureComparison: null,
      scenarioComparison: null,
      selectedObject: null,
      cameraPreset: "overview",
      layers: {
        traffic: true,
        roads: true,
        buildings: true,
        electricity: false,
        water: false,
        incidents: true,
        population: false,
      },
      controlDrawerOpen: false,
      loading: false,
      error: null,
      wsConnected: false,
    });
  });

  it("1. renders Landing Page with branding, simulated disclaimer, preview and CTA", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppRoutes />
      </MemoryRouter>
    );
    expect(screen.getByText(/Understand\. Simulate\./i)).toBeInTheDocument();
    expect(screen.getByTestId("simulated-badge")).toBeInTheDocument();
    expect(screen.getByTestId("landing-enter-cta")).toBeInTheDocument();
    expect(screen.getByTestId("tactical-city-viewport")).toBeInTheDocument();
  });

  it("2. renders Command Centre with simulated KPIs from state", () => {
    render(
      <MemoryRouter initialEntries={["/app/command"]}>
        <AppRoutes />
      </MemoryRouter>
    );
    expect(screen.getByTestId("command-centre-page")).toBeInTheDocument();
    expect(screen.getByText("150")).toBeInTheDocument();
    expect(screen.getByText("182.4")).toBeInTheDocument();
    expect(screen.getByText("88.5")).toBeInTheDocument();
  });

  it("3 & 4. renders 3D/Tactical city viewport and toggles all 7 map layers", () => {
    render(
      <MemoryRouter initialEntries={["/app/map"]}>
        <AppRoutes />
      </MemoryRouter>
    );
    expect(screen.getByTestId("interactive-map-page")).toBeInTheDocument();
    const layers = ["traffic", "roads", "buildings", "electricity", "water", "incidents", "population"] as const;
    for (const key of layers) {
      const btn = screen.getByTestId(`layer-toggle-${key}`);
      const before = btn.getAttribute("aria-pressed");
      fireEvent.click(btn);
      expect(btn.getAttribute("aria-pressed")).not.toBe(before);
    }
  });

  it("5. selects a road on the map and triggers road closure", async () => {
    const spy = vi.spyOn(cityApi, "updateRoadStatus").mockResolvedValue({
      road: { ...MOCK_CITY.roads[0], status: "closed" },
      reroute_stats: { rerouted: 5, stranded: 0, unaffected: 145 },
      state: makeSimState({
        roads_status: { R23: { ...MOCK_CITY.roads[0], status: "closed" } },
      }) as any,
    });

    render(
      <MemoryRouter initialEntries={["/app/map"]}>
        <AppRoutes />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByTestId("map-road-R23"));
    expect(screen.getByTestId("object-inspector-panel")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("inspector-toggle-road"));

    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith("R23", "closed");
    });
  });

  it("6. opens Simulation Controls and triggers Start / Pause / Demand changes", async () => {
    const startSpy = vi.spyOn(cityApi, "startSim").mockResolvedValue(makeSimState({ status: "running" }) as any);
    const cfgSpy = vi.spyOn(cityApi, "updateConfig").mockResolvedValue(makeSimState() as any);

    render(
      <MemoryRouter initialEntries={["/app/command"]}>
        <AppRoutes />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByTestId("btn-sim-start"));
    await waitFor(() => expect(startSpy).toHaveBeenCalled());

    fireEvent.click(screen.getByTestId("btn-control-panel"));
    const panel = screen.getByTestId("simulation-control-panel");
    expect(panel).toBeInTheDocument();
    fireEvent.change(screen.getByTestId("slider-traffic-demand"), { target: { value: "1.8" } });
    await waitFor(() => expect(cfgSpy).toHaveBeenCalledWith({ traffic_demand: 1.8 }));
  });

  it("7. creates a new incident in Incident Centre", async () => {
    const newInc = {
      id: "INC-TEST01",
      category: "road_closure" as const,
      severity: "high" as const,
      location: "R23: Midtown Spine Arterial",
      affected_infrastructure: "R23",
      status: "active" as const,
      description: "Emergency arterial closure for utility repair.",
      created_timestamp: "2026-11-28T13:00:00Z",
      resolved_timestamp: null,
    };
    const createSpy = vi.spyOn(cityApi, "createIncident").mockResolvedValue(newInc);
    vi.spyOn(cityApi, "listIncidents").mockResolvedValue([newInc]);
    vi.spyOn(cityApi, "getSimState").mockResolvedValue(
      makeSimState({ active_incidents_count: 1, active_incidents: [newInc] }) as any
    );

    render(
      <MemoryRouter initialEntries={["/app/incidents"]}>
        <AppRoutes />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByTestId("btn-create-incident"));
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalled();
      expect(screen.getByTestId("incident-row-INC-TEST01")).toBeInTheDocument();
    });
  });

  it("8. runs Scenario Comparison and displays delta metrics", async () => {
    const compSpy = vi.spyOn(cityApi, "compareScenarios").mockResolvedValue({
      is_simulated: true,
      baseline: { id: "SCEN-A", name: "Scenario A", summary: {}, electricity_zones: [], water_zones: [] },
      target: { id: "SCEN-B", name: "Scenario B", summary: {}, electricity_zones: [], water_zones: [] },
      comparisons: [
        { metric: "congestion_index", label: "Congestion Index", unit: "pts", baseline: 22.4, target: 31.2, delta: 8.8, pct_change: 39.3 },
      ],
      time_series: [
        { step: 1, sim_time_s: 5, baseline_congestion: 22, target_congestion: 30, baseline_travel_time: 34, target_travel_time: 40, baseline_water_avail: 100, target_water_avail: 100, baseline_health: 88, target_health: 81 },
      ],
    });

    render(
      <MemoryRouter initialEntries={["/app/compare"]}>
        <AppRoutes />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(compSpy).toHaveBeenCalledWith("SCEN-A", "SCEN-B");
      expect(screen.getByTestId("scenario-comparison-results")).toBeInTheDocument();
    });
  });

  it("9. renders Analytics charts across Traffic, Electricity, and Water tabs", async () => {
    vi.spyOn(cityApi, "analyticsTraffic").mockResolvedValue({
      history: [{ sim_time_s: 5, congestion_index: 22, avg_utilization_pct: 28 }],
      road_utilization: [{ road_id: "R23", utilization_pct: 46.7 }],
    });
    vi.spyOn(cityApi, "analyticsElectricity").mockResolvedValue({
      zone_breakdown: makeSimState().electricity.zone_breakdown,
      hourly_profile: [{ hour: "08:00", demand_mw: 180, supply_mw: 244 }],
    });
    vi.spyOn(cityApi, "analyticsWater").mockResolvedValue({
      zone_breakdown: makeSimState().water.zone_breakdown,
      history: [{ sim_time_s: 5, water_availability_pct: 100, reservoir_level_pct: 80.8 }],
    });

    render(
      <MemoryRouter initialEntries={["/app/analytics"]}>
        <AppRoutes />
      </MemoryRouter>
    );
    await waitFor(() => expect(screen.getByTestId("analytics-traffic-panel")).toBeInTheDocument());
    fireEvent.click(screen.getByTestId("analytics-tab-electricity"));
    expect(screen.getByTestId("analytics-electricity-panel")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("analytics-tab-water"));
    expect(screen.getByTestId("analytics-water-panel")).toBeInTheDocument();
  });
});
