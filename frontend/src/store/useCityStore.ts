import { create } from "zustand";
import { cityApi } from "../api/client";
import type {
  CameraPresetKey,
  CityStaticData,
  IncidentItem,
  LayerKey,
  RoadClosureComparison,
  ScenarioComparisonResult,
  ScenarioConfig,
  ScenarioItem,
  SelectedEntity,
  SimulationConfigState,
  SimulationStatePayload,
} from "../types/cityos";

interface CityStore {
  city: CityStaticData | null;
  simState: SimulationStatePayload | null;
  incidents: IncidentItem[];
  scenarios: ScenarioItem[];
  closureComparison: RoadClosureComparison | null;
  scenarioComparison: ScenarioComparisonResult | null;
  selectedObject: SelectedEntity;
  cameraPreset: CameraPresetKey;
  layers: Record<LayerKey, boolean>;
  controlDrawerOpen: boolean;
  loading: boolean;
  error: string | null;
  wsConnected: boolean;

  initialize: () => Promise<void>;
  refreshState: () => Promise<void>;
  refreshIncidents: () => Promise<void>;
  refreshScenarios: () => Promise<void>;

  setSelectedObject: (obj: SelectedEntity) => void;
  setCameraPreset: (preset: CameraPresetKey) => void;
  toggleLayer: (layer: LayerKey) => void;
  setControlDrawerOpen: (open: boolean) => void;
  clearError: () => void;

  startSim: () => Promise<void>;
  pauseSim: () => Promise<void>;
  resetSim: () => Promise<void>;
  stepSim: (steps?: number) => Promise<void>;
  updateConfig: (cfg: Partial<SimulationConfigState>) => Promise<void>;
  toggleRoadStatus: (roadId: string, status: "open" | "closed" | "restricted") => Promise<void>;
  runClosureComparison: (roadId: string, steps?: number) => Promise<RoadClosureComparison>;
  togglePipelineStatus: (pipelineId: string, status: "operational" | "disrupted") => Promise<void>;

  createIncident: (payload: {
    category: IncidentItem["category"];
    severity: IncidentItem["severity"];
    location: string;
    affected_infrastructure: string;
    description: string;
  }) => Promise<void>;
  resolveIncident: (id: string) => Promise<void>;
  deleteIncident: (id: string) => Promise<void>;

  createScenario: (payload: { name: string; description: string; configuration: ScenarioConfig }) => Promise<ScenarioItem>;
  cloneScenario: (id: string, name?: string) => Promise<ScenarioItem>;
  renameScenario: (id: string, name: string, description?: string) => Promise<void>;
  updateScenarioConfig: (id: string, configuration: ScenarioConfig) => Promise<void>;
  runScenario: (id: string) => Promise<void>;
  loadScenarioToLive: (id: string) => Promise<void>;
  compareScenarios: (baselineId: string, targetId: string) => Promise<ScenarioComparisonResult>;
}

let pollTimer: number | null = null;
let wsInstance: WebSocket | null = null;

export const useCityStore = create<CityStore>((set, get) => ({
  city: null,
  simState: null,
  incidents: [],
  scenarios: [],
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

  initialize: async () => {
    set({ loading: true, error: null });
    try {
      const [city, simState, incidents, scenarios] = await Promise.all([
        cityApi.getCity(),
        cityApi.getSimState(),
        cityApi.listIncidents(),
        cityApi.listScenarios(),
      ]);
      set({ city, simState, incidents, scenarios, loading: false });

      // Connect WebSocket for live push updates with HTTP polling fallback
      if (typeof window !== "undefined" && !wsInstance && typeof WebSocket !== "undefined") {
        try {
          const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
          wsInstance = new WebSocket(`${proto}//${window.location.host}/api/ws/simulation`);
          wsInstance.onopen = () => set({ wsConnected: true });
          wsInstance.onmessage = (ev) => {
            try {
              const payload = JSON.parse(ev.data) as SimulationStatePayload;
              set({ simState: payload });
            } catch {
              // ignore malformed message
            }
          };
          wsInstance.onclose = () => {
            wsInstance = null;
            set({ wsConnected: false });
          };
          wsInstance.onerror = () => {
            wsInstance?.close();
          };
        } catch {
          // fallback to polling below
        }
      }

      if (typeof window !== "undefined" && pollTimer === null) {
        pollTimer = window.setInterval(async () => {
          const st = get();
          if (st.simState?.status === "running" && !st.wsConnected) {
            try {
              const fresh = await cityApi.getSimState();
              set({ simState: fresh });
            } catch {
              // quiet poll retry
            }
          }
        }, 1000);
      }
    } catch (err: any) {
      set({ loading: false, error: err?.message || "Failed to connect to CITYOS backend" });
    }
  },

  refreshState: async () => {
    const simState = await cityApi.getSimState();
    set({ simState });
  },

  refreshIncidents: async () => {
    const incidents = await cityApi.listIncidents();
    set({ incidents });
  },

  refreshScenarios: async () => {
    const scenarios = await cityApi.listScenarios();
    set({ scenarios });
  },

  setSelectedObject: (obj) => set({ selectedObject: obj }),
  setCameraPreset: (preset) => set({ cameraPreset: preset }),
  toggleLayer: (layer) =>
    set((s) => ({ layers: { ...s.layers, [layer]: !s.layers[layer] } })),
  setControlDrawerOpen: (open) => set({ controlDrawerOpen: open }),
  clearError: () => set({ error: null }),

  startSim: async () => {
    const simState = await cityApi.startSim();
    set({ simState });
  },

  pauseSim: async () => {
    const simState = await cityApi.pauseSim();
    set({ simState });
  },

  resetSim: async () => {
    const simState = await cityApi.resetSim();
    const incidents = await cityApi.listIncidents();
    set({ simState, incidents, closureComparison: null });
  },

  stepSim: async (steps = 4) => {
    const simState = await cityApi.stepSim(steps);
    set({ simState });
  },

  updateConfig: async (cfg) => {
    const simState = await cityApi.updateConfig(cfg);
    set({ simState });
  },

  toggleRoadStatus: async (roadId, status) => {
    const res = await cityApi.updateRoadStatus(roadId, status);
    set({ simState: res.state });
  },

  runClosureComparison: async (roadId, steps = 24) => {
    const comp = await cityApi.compareRoadClosure(roadId, steps);
    set({ closureComparison: comp });
    return comp;
  },

  togglePipelineStatus: async (pipelineId, status) => {
    const res = await cityApi.updatePipelineStatus(pipelineId, status);
    set({ simState: res.state });
  },

  createIncident: async (payload) => {
    await cityApi.createIncident(payload);
    const [incidents, simState] = await Promise.all([
      cityApi.listIncidents(),
      cityApi.getSimState(),
    ]);
    set({ incidents, simState });
  },

  resolveIncident: async (id) => {
    await cityApi.resolveIncident(id);
    const [incidents, simState] = await Promise.all([
      cityApi.listIncidents(),
      cityApi.getSimState(),
    ]);
    set({ incidents, simState });
  },

  deleteIncident: async (id) => {
    await cityApi.deleteIncident(id);
    const [incidents, simState] = await Promise.all([
      cityApi.listIncidents(),
      cityApi.getSimState(),
    ]);
    set({ incidents, simState });
  },

  createScenario: async (payload) => {
    const created = await cityApi.createScenario(payload);
    await get().refreshScenarios();
    return created;
  },

  cloneScenario: async (id, name) => {
    const cloned = await cityApi.cloneScenario(id, name);
    await get().refreshScenarios();
    return cloned;
  },

  renameScenario: async (id, name, description) => {
    await cityApi.updateScenario(id, { name, description });
    await get().refreshScenarios();
  },

  updateScenarioConfig: async (id, configuration) => {
    await cityApi.updateScenario(id, { configuration });
    await get().refreshScenarios();
  },

  runScenario: async (id) => {
    await cityApi.runScenario(id);
    await get().refreshScenarios();
  },

  loadScenarioToLive: async (id) => {
    const simState = await cityApi.loadScenario(id);
    set({ simState });
  },

  compareScenarios: async (baselineId, targetId) => {
    const res = await cityApi.compareScenarios(baselineId, targetId);
    set({ scenarioComparison: res });
    return res;
  },
}));
