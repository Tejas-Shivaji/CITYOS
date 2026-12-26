import type {
  AIAnalyzeResponse,
  CityStaticData,
  IncidentItem,
  RoadClosureComparison,
  ScenarioComparisonResult,
  ScenarioConfig,
  ScenarioItem,
  SimulationConfigState,
  SimulationStatePayload,
} from "../types/cityos";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    let msg = `API error ${res.status}`;
    try {
      const errBody = await res.json();
      msg = errBody.detail ? (typeof errBody.detail === "string" ? errBody.detail : JSON.stringify(errBody.detail)) : msg;
    } catch {
      // ignore non-json
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const cityApi = {
  health: () => apiFetch<{ status: string; is_simulated: boolean }>("/api/health"),
  getCity: () => apiFetch<CityStaticData>("/api/city"),
  getDashboard: () => apiFetch<any>("/api/dashboard"),
  getSimState: () => apiFetch<SimulationStatePayload>("/api/simulation/state"),
  startSim: () => apiFetch<SimulationStatePayload>("/api/simulation/start", { method: "POST" }),
  pauseSim: () => apiFetch<SimulationStatePayload>("/api/simulation/pause", { method: "POST" }),
  resetSim: () => apiFetch<SimulationStatePayload>("/api/simulation/reset", { method: "POST" }),
  stepSim: (steps = 1) =>
    apiFetch<SimulationStatePayload>("/api/simulation/step", {
      method: "POST",
      body: JSON.stringify({ steps }),
    }),
  updateConfig: (cfg: Partial<SimulationConfigState>) =>
    apiFetch<SimulationStatePayload>("/api/simulation/config", {
      method: "PATCH",
      body: JSON.stringify(cfg),
    }),
  loadScenario: (scenarioId: string) =>
    apiFetch<SimulationStatePayload>(`/api/simulation/load-scenario/${scenarioId}`, {
      method: "POST",
    }),
  updateRoadStatus: (roadId: string, status: "open" | "closed" | "restricted") =>
    apiFetch<{ road: any; reroute_stats: any; state: SimulationStatePayload }>(
      `/api/city/roads/${roadId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }
    ),
  compareRoadClosure: (roadId: string, steps = 28) =>
    apiFetch<RoadClosureComparison>(`/api/city/roads/${roadId}/closure-comparison?steps=${steps}`, {
      method: "POST",
    }),
  updatePipelineStatus: (pipelineId: string, status: "operational" | "disrupted") =>
    apiFetch<{ pipeline: any; water: any; state: SimulationStatePayload }>(
      `/api/city/pipelines/${pipelineId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }
    ),
  listIncidents: () => apiFetch<IncidentItem[]>("/api/incidents"),
  createIncident: (payload: {
    category: IncidentItem["category"];
    severity: IncidentItem["severity"];
    location: string;
    affected_infrastructure: string;
    description: string;
  }) =>
    apiFetch<IncidentItem>("/api/incidents", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  resolveIncident: (id: string) =>
    apiFetch<IncidentItem>(`/api/incidents/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "resolved" }),
    }),
  deleteIncident: (id: string) =>
    apiFetch<{ deleted: boolean; id: string }>(`/api/incidents/${id}`, {
      method: "DELETE",
    }),
  listScenarios: () => apiFetch<ScenarioItem[]>("/api/scenarios"),
  createScenario: (payload: { name: string; description: string; configuration: ScenarioConfig }) =>
    apiFetch<ScenarioItem>("/api/scenarios", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  cloneScenario: (id: string, name?: string) =>
    apiFetch<ScenarioItem>(`/api/scenarios/${id}/clone`, {
      method: "POST",
      body: JSON.stringify(name ? { name } : {}),
    }),
  updateScenario: (id: string, payload: Partial<{ name: string; description: string; configuration: ScenarioConfig }>) =>
    apiFetch<ScenarioItem>(`/api/scenarios/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteScenario: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/scenarios/${id}`, { method: "DELETE" }),
  runScenario: (id: string) =>
    apiFetch<{ scenario: ScenarioItem; result_id: number; simulation_metrics: any }>(
      `/api/scenarios/${id}/run`,
      { method: "POST" }
    ),
  compareScenarios: (baseline_scenario_id: string, target_scenario_id: string) =>
    apiFetch<ScenarioComparisonResult>("/api/scenarios/compare", {
      method: "POST",
      body: JSON.stringify({ baseline_scenario_id, target_scenario_id }),
    }),
  analyticsTraffic: () => apiFetch<any>("/api/analytics/traffic"),
  analyticsElectricity: () => apiFetch<any>("/api/analytics/electricity"),
  analyticsWater: () => apiFetch<any>("/api/analytics/water"),
  aiAnalyze: (payload: {
    question: string;
    baseline_scenario_id?: string | null;
    target_scenario_id?: string | null;
  }) =>
    apiFetch<AIAnalyzeResponse>("/api/ai/analyze", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  systemStatus: () => apiFetch<any>("/api/system/status"),
};
