import React, { useEffect, useState } from "react";
import { Copy, Play, Plus, Radio, Save } from "lucide-react";
import { useCityStore } from "../store/useCityStore";
import type { ScenarioConfig } from "../types/cityos";

const DEFAULT_CFG: ScenarioConfig = {
  traffic_demand: 1.2,
  electricity_demand: 1.1,
  water_demand: 1.0,
  speed_multiplier: 1.0,
  start_hour: 9.0,
  duration_steps: 30,
  closed_roads: [],
  restricted_roads: [],
  power_disruption_pct: 0,
  outage_zones: [],
  pipeline_disruption_pct: 0,
  disrupted_pipelines: [],
};

export const ScenarioStudioPage: React.FC = () => {
  const {
    city,
    scenarios,
    createScenario,
    cloneScenario,
    renameScenario,
    updateScenarioConfig,
    runScenario,
    loadScenarioToLive,
  } = useCityStore();

  const [selectedId, setSelectedId] = useState<string>("SCEN-A");
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editCfg, setEditCfg] = useState<ScenarioConfig>(DEFAULT_CFG);
  const [busyId, setBusyId] = useState<string | null>(null);

  const selected = scenarios.find((s) => s.id === selectedId) || scenarios[0];

  useEffect(() => {
    if (selected) {
      setSelectedId(selected.id);
      setEditName(selected.name);
      setEditDesc(selected.description);
      setEditCfg(selected.configuration);
    }
  }, [selected?.id]);

  const handleCreateNew = async () => {
    const created = await createScenario({
      name: `Custom Urban Stress Test #${scenarios.length + 1}`,
      description: "User-configured simulation scenario",
      configuration: DEFAULT_CFG,
    });
    setSelectedId(created.id);
  };

  const handleSave = async () => {
    if (!selected) return;
    await renameScenario(selected.id, editName, editDesc);
    await updateScenarioConfig(selected.id, editCfg);
  };

  const handleRun = async (id: string) => {
    setBusyId(id);
    try {
      await runScenario(id);
    } finally {
      setBusyId(null);
    }
  };

  const toggleItem = (arr: string[], val: string) =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  return (
    <div className="space-y-6" data-testid="scenario-studio-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Scenario Simulation Studio</h1>
          <p className="text-xs text-slate-400">
            Create, clone, edit, execute, and persist counterfactual scenarios in SQLite.
          </p>
        </div>
        <button
          onClick={handleCreateNew}
          data-testid="btn-new-scenario"
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
        >
          <Plus className="h-3.5 w-3.5" />
          New Scenario
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Scenario Roster */}
        <div className="space-y-2.5 lg:col-span-5">
          {scenarios.map((s) => {
            const summary = s.latest_result?.simulation_metrics?.summary;
            const active = selected?.id === s.id;
            return (
              <div
                key={s.id}
                onClick={() => setSelectedId(s.id)}
                className={`cursor-pointer rounded-xl border p-4 transition ${
                  active
                    ? "border-cyan-400/60 bg-cyan-950/25"
                    : "border-slate-800 bg-[#0E1626] hover:border-slate-700"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm text-white">{s.name}</div>
                    <p className="mt-0.5 text-xs text-slate-400">{s.description}</p>
                  </div>
                  <span className="rounded bg-slate-800 px-2 py-0.5 font-mono-num text-[10px] text-slate-300">
                    {s.runs_count} runs
                  </span>
                </div>

                {summary && (
                  <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
                    <div className="rounded bg-slate-900/70 px-2 py-1">
                      <span className="text-slate-400">Cong: </span>
                      <span className="font-mono-num font-bold text-cyan-300">{summary.congestion_index}</span>
                    </div>
                    <div className="rounded bg-slate-900/70 px-2 py-1">
                      <span className="text-slate-400">Grid: </span>
                      <span className="font-mono-num font-bold text-blue-300">{summary.electricity_demand_mw}MW</span>
                    </div>
                    <div className="rounded bg-slate-900/70 px-2 py-1">
                      <span className="text-slate-400">Water: </span>
                      <span className="font-mono-num font-bold text-emerald-300">{summary.water_availability_pct}%</span>
                    </div>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleRun(s.id);
                    }}
                    disabled={busyId === s.id}
                    className="inline-flex items-center gap-1 rounded-md bg-cyan-600/80 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-cyan-500"
                  >
                    <Play className="h-3 w-3" />
                    {busyId === s.id ? "Running..." : "Run & Save"}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void loadScenarioToLive(s.id);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 hover:border-cyan-500/40"
                  >
                    <Radio className="h-3 w-3" />
                    Load Live
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void cloneScenario(s.id);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white"
                  >
                    <Copy className="h-3 w-3" />
                    Clone
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Scenario Editor */}
        {selected && (
          <div className="space-y-4 rounded-xl border border-slate-800 bg-[#0E1626] p-5 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                  Editing {selected.id}
                </div>
                <h2 className="font-display text-base font-bold text-white">Scenario Configuration</h2>
              </div>
              <button
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <Save className="h-3.5 w-3.5" />
                Save Changes
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div>
                <label className="text-slate-400">Scenario Name</label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
                />
              </div>
              <div>
                <label className="text-slate-400">Start Hour (0-23)</label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  step={0.5}
                  value={editCfg.start_hour}
                  onChange={(e) => setEditCfg({ ...editCfg, start_hour: parseFloat(e.target.value) || 9 })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-slate-400">Description</label>
                <input
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 text-xs">
              <label className="block">
                <div className="flex justify-between">
                  <span className="text-slate-300">Traffic Demand</span>
                  <span className="font-mono-num text-cyan-300">{editCfg.traffic_demand.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={2.6}
                  step={0.05}
                  value={editCfg.traffic_demand}
                  onChange={(e) => setEditCfg({ ...editCfg, traffic_demand: parseFloat(e.target.value) })}
                  className="mt-1 w-full accent-cyan-400"
                />
              </label>

              <label className="block">
                <div className="flex justify-between">
                  <span className="text-slate-300">Electricity Demand</span>
                  <span className="font-mono-num text-blue-300">{editCfg.electricity_demand.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.4}
                  step={0.05}
                  value={editCfg.electricity_demand}
                  onChange={(e) => setEditCfg({ ...editCfg, electricity_demand: parseFloat(e.target.value) })}
                  className="mt-1 w-full accent-blue-400"
                />
              </label>

              <label className="block">
                <div className="flex justify-between">
                  <span className="text-slate-300">Power Supply Disruption</span>
                  <span className="font-mono-num text-amber-300">{editCfg.power_disruption_pct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={80}
                  step={5}
                  value={editCfg.power_disruption_pct}
                  onChange={(e) => setEditCfg({ ...editCfg, power_disruption_pct: parseFloat(e.target.value) })}
                  className="mt-1 w-full accent-amber-400"
                />
              </label>

              <label className="block">
                <div className="flex justify-between">
                  <span className="text-slate-300">Water Demand</span>
                  <span className="font-mono-num text-emerald-300">{editCfg.water_demand.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.4}
                  step={0.05}
                  value={editCfg.water_demand}
                  onChange={(e) => setEditCfg({ ...editCfg, water_demand: parseFloat(e.target.value) })}
                  className="mt-1 w-full accent-emerald-400"
                />
              </label>
            </div>

            {city && (
              <div className="space-y-3 text-xs">
                <div>
                  <div className="text-slate-400 mb-1.5">Closed Roads</div>
                  <div className="flex flex-wrap gap-1.5">
                    {["R07", "R08", "R23", "R24", "R32", "R34"].map((rid) => {
                      const active = editCfg.closed_roads.includes(rid);
                      return (
                        <button
                          key={rid}
                          type="button"
                          onClick={() => setEditCfg({ ...editCfg, closed_roads: toggleItem(editCfg.closed_roads, rid) })}
                          className={`rounded-md border px-2.5 py-1 ${
                            active
                              ? "border-rose-500 bg-rose-950/60 text-rose-200"
                              : "border-slate-700 bg-slate-900 text-slate-400"
                          }`}
                        >
                          {rid}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-slate-400 mb-1.5">Outage Zones / Disrupted Pipelines</div>
                  <div className="flex flex-wrap gap-1.5">
                    {city.zones.slice(0, 5).map((z) => {
                      const active = editCfg.outage_zones.includes(z.id);
                      return (
                        <button
                          key={z.id}
                          type="button"
                          onClick={() => setEditCfg({ ...editCfg, outage_zones: toggleItem(editCfg.outage_zones, z.id) })}
                          className={`rounded-md border px-2.5 py-1 ${
                            active
                              ? "border-orange-500 bg-orange-950/60 text-orange-200"
                              : "border-slate-700 bg-slate-900 text-slate-400"
                          }`}
                        >
                          {z.id} Outage
                        </button>
                      );
                    })}
                    {["P04", "P06", "P09"].map((pid) => {
                      const active = editCfg.disrupted_pipelines.includes(pid);
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() =>
                            setEditCfg({ ...editCfg, disrupted_pipelines: toggleItem(editCfg.disrupted_pipelines, pid) })
                          }
                          className={`rounded-md border px-2.5 py-1 ${
                            active
                              ? "border-amber-500 bg-amber-950/60 text-amber-200"
                              : "border-slate-700 bg-slate-900 text-slate-400"
                          }`}
                        >
                          Pipe {pid}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
