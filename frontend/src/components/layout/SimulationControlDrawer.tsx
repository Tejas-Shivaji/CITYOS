import React, { useState } from "react";
import { X, Play, Pause, RotateCcw, StepForward } from "lucide-react";
import { useCityStore } from "../../store/useCityStore";
import { StatusPill } from "../common/StatusPill";

export const SimulationControlDrawer: React.FC = () => {
  const {
    city,
    simState,
    controlDrawerOpen,
    setControlDrawerOpen,
    startSim,
    pauseSim,
    resetSim,
    stepSim,
    updateConfig,
    toggleRoadStatus,
    togglePipelineStatus,
    selectedObject,
  } = useCityStore();

  const [roadChoice, setRoadChoice] = useState("R23");
  const [pipeChoice, setPipeChoice] = useState("P04");

  if (!controlDrawerOpen || !simState) return null;
  const cfg = simState.config;
  const currentRoad = simState.roads_status[roadChoice];
  const currentPipe = simState.water.pipelines.find((p) => p.id === pipeChoice);

  return (
    <aside
      data-testid="simulation-control-panel"
      className="fixed right-0 top-0 z-50 flex h-full w-80 flex-col border-l border-slate-800 bg-[#0B1220]/98 p-4 shadow-2xl backdrop-blur-xl sm:w-96"
    >
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div>
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-cyan-300">
            Simulation Control Panel
          </h2>
          <p className="text-[11px] text-slate-400">Live deterministic engine parameters</p>
        </div>
        <button
          onClick={() => setControlDrawerOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          aria-label="Close control panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex-1 space-y-4 overflow-y-auto pr-1 text-xs">
        {/* Status summary */}
        <div className="rounded-xl border border-slate-800 bg-[#111A2C] p-3">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Engine State</span>
            <StatusPill status={simState.status} />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded bg-slate-900/70 p-2">
              <div className="text-slate-400">Sim Time</div>
              <div className="font-mono-num font-semibold text-slate-100">{simState.sim_time_s}s</div>
            </div>
            <div className="rounded bg-slate-900/70 p-2">
              <div className="text-slate-400">Progress</div>
              <div className="font-mono-num font-semibold text-cyan-300">{simState.progress_pct}%</div>
            </div>
            <div className="rounded bg-slate-900/70 p-2">
              <div className="text-slate-400">Active Incidents</div>
              <div className="font-mono-num font-semibold text-orange-300">{simState.active_incidents_count}</div>
            </div>
            <div className="rounded bg-slate-900/70 p-2">
              <div className="text-slate-400">Selected</div>
              <div className="truncate font-mono-num font-semibold text-slate-200">
                {selectedObject ? `${selectedObject.type}:${selectedObject.id}` : "None"}
              </div>
            </div>
          </div>
          <div className="mt-3 flex gap-1.5">
            <button
              onClick={() => (simState.status === "running" ? pauseSim() : startSim())}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-600/90 px-2.5 py-1.5 font-semibold text-white hover:bg-cyan-500"
            >
              {simState.status === "running" ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {simState.status === "running" ? "Pause" : "Start"}
            </button>
            <button
              onClick={() => stepSim(6)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-slate-200 hover:border-cyan-500/40"
            >
              <StepForward className="h-3.5 w-3.5" />
              Step
            </button>
            <button
              onClick={() => resetSim()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-slate-300 hover:border-rose-500/40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Sliders */}
        <div className="space-y-3 rounded-xl border border-slate-800 bg-[#111A2C] p-3">
          <div className="font-semibold uppercase tracking-wider text-slate-300">Demand &amp; Speed Controls</div>

          <label className="block">
            <div className="flex justify-between text-slate-300">
              <span>Simulation Speed</span>
              <span className="font-mono-num text-cyan-300">{cfg.speed_multiplier.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={6.0}
              step={0.5}
              value={cfg.speed_multiplier}
              onChange={(e) => updateConfig({ speed_multiplier: parseFloat(e.target.value) })}
              className="mt-1 w-full accent-cyan-400"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-slate-300">
              <span>Traffic Demand</span>
              <span className="font-mono-num text-cyan-300">{cfg.traffic_demand.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.3}
              max={2.6}
              step={0.1}
              data-testid="slider-traffic-demand"
              value={cfg.traffic_demand}
              onChange={(e) => updateConfig({ traffic_demand: parseFloat(e.target.value) })}
              className="mt-1 w-full accent-cyan-400"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-slate-300">
              <span>Electricity Demand</span>
              <span className="font-mono-num text-cyan-300">{cfg.electricity_demand.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.4}
              step={0.1}
              value={cfg.electricity_demand}
              onChange={(e) => updateConfig({ electricity_demand: parseFloat(e.target.value) })}
              className="mt-1 w-full accent-blue-400"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-slate-300">
              <span>Water Demand</span>
              <span className="font-mono-num text-cyan-300">{cfg.water_demand.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.4}
              step={0.1}
              value={cfg.water_demand}
              onChange={(e) => updateConfig({ water_demand: parseFloat(e.target.value) })}
              className="mt-1 w-full accent-emerald-400"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-slate-300">
              <span>Power Supply Disruption</span>
              <span className="font-mono-num text-amber-300">{cfg.power_disruption_pct.toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={80}
              step={5}
              value={cfg.power_disruption_pct}
              onChange={(e) => updateConfig({ power_disruption_pct: parseFloat(e.target.value) })}
              className="mt-1 w-full accent-amber-400"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-slate-300">
              <span>Pipeline Supply Disruption</span>
              <span className="font-mono-num text-orange-300">{cfg.pipeline_disruption_pct.toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={80}
              step={5}
              value={cfg.pipeline_disruption_pct}
              onChange={(e) => updateConfig({ pipeline_disruption_pct: parseFloat(e.target.value) })}
              className="mt-1 w-full accent-orange-400"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-slate-300">
              <span>Duration Target (Steps)</span>
              <span className="font-mono-num text-slate-200">{cfg.duration_steps}</span>
            </div>
            <input
              type="range"
              min={20}
              max={300}
              step={10}
              value={cfg.duration_steps}
              onChange={(e) => updateConfig({ duration_steps: parseInt(e.target.value, 10) })}
              className="mt-1 w-full accent-slate-400"
            />
          </label>
        </div>

        {/* Direct Road & Pipeline toggles */}
        <div className="space-y-3 rounded-xl border border-slate-800 bg-[#111A2C] p-3">
          <div className="font-semibold uppercase tracking-wider text-slate-300">Quick Infrastructure Overrides</div>
          <div>
            <label className="text-slate-400">Road Closure Control</label>
            <div className="mt-1 flex gap-1.5">
              <select
                value={roadChoice}
                onChange={(e) => setRoadChoice(e.target.value)}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-200"
              >
                {city?.roads.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id}: {r.name}
                  </option>
                ))}
              </select>
              <button
                onClick={() =>
                  toggleRoadStatus(roadChoice, currentRoad?.status === "closed" ? "open" : "closed")
                }
                className={`rounded-lg px-2.5 py-1.5 font-semibold ${
                  currentRoad?.status === "closed"
                    ? "bg-emerald-600/80 text-white hover:bg-emerald-500"
                    : "bg-rose-600/80 text-white hover:bg-rose-500"
                }`}
              >
                {currentRoad?.status === "closed" ? "Reopen" : "Close"}
              </button>
            </div>
          </div>

          <div>
            <label className="text-slate-400">Pipeline Disruption Control</label>
            <div className="mt-1 flex gap-1.5">
              <select
                value={pipeChoice}
                onChange={(e) => setPipeChoice(e.target.value)}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-200"
              >
                {simState.water.pipelines.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id}: {p.name}
                  </option>
                ))}
              </select>
              <button
                onClick={() =>
                  togglePipelineStatus(
                    pipeChoice,
                    currentPipe?.status === "disrupted" ? "operational" : "disrupted"
                  )
                }
                className={`rounded-lg px-2.5 py-1.5 font-semibold ${
                  currentPipe?.status === "disrupted"
                    ? "bg-emerald-600/80 text-white hover:bg-emerald-500"
                    : "bg-orange-600/80 text-white hover:bg-orange-500"
                }`}
              >
                {currentPipe?.status === "disrupted" ? "Restore" : "Disrupt"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
