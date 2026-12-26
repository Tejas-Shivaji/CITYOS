import React from "react";
import { Pause, Play, RotateCcw, Sliders, StepForward, AlertTriangle } from "lucide-react";
import { useCityStore } from "../../store/useCityStore";
import { SimulatedBadge } from "../common/SimulatedBadge";
import { StatusPill } from "../common/StatusPill";

function formatSimHour(hour: number): string {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export const TopTelemetryBar: React.FC = () => {
  const {
    simState,
    startSim,
    pauseSim,
    stepSim,
    resetSim,
    controlDrawerOpen,
    setControlDrawerOpen,
    wsConnected,
  } = useCityStore();

  const isRunning = simState?.status === "running";
  const simHour = simState?.config.simulation_hour ?? 9.0;
  const activeIncidents = simState?.active_incidents_count ?? 0;

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-[#0A101D]/95 px-4 py-2.5 backdrop-blur">
      <div className="flex items-center gap-3">
        <SimulatedBadge />
        {simState && (
          <>
            <StatusPill status={simState.health.city_status} />
            <span className="hidden text-xs text-slate-400 md:inline">
              Scenario: <strong className="text-slate-200">{simState.active_scenario_name}</strong>
            </span>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-3 rounded-lg border border-slate-800 bg-[#0F172A] px-3 py-1.5 text-xs">
          <div>
            <span className="text-slate-400">Sim Clock </span>
            <span className="font-mono-num font-semibold text-cyan-300">{formatSimHour(simHour)}</span>
          </div>
          <span className="text-slate-700">|</span>
          <div>
            <span className="text-slate-400">Step </span>
            <span className="font-mono-num font-semibold text-slate-200" data-testid="sim-step-count">
              {simState?.step_count ?? 0}
            </span>
          </div>
          <span className="text-slate-700">|</span>
          <div className="flex items-center gap-1">
            <AlertTriangle className={`h-3.5 w-3.5 ${activeIncidents > 0 ? "text-orange-400" : "text-slate-500"}`} />
            <span className="font-mono-num font-semibold text-slate-200">{activeIncidents}</span>
          </div>
          <span
            className={`h-2 w-2 rounded-full ${wsConnected ? "bg-emerald-400" : "bg-amber-400"}`}
            title={wsConnected ? "WebSocket Live Stream" : "HTTP Telemetry Sync"}
          />
        </div>

        <div className="flex items-center gap-1.5">
          {isRunning ? (
            <button
              onClick={() => pauseSim()}
              data-testid="btn-sim-pause"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/50 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-900/60"
            >
              <Pause className="h-3.5 w-3.5" />
              Pause
            </button>
          ) : (
            <button
              onClick={() => startSim()}
              data-testid="btn-sim-start"
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/60 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-900/60"
            >
              <Play className="h-3.5 w-3.5" />
              Start
            </button>
          )}
          <button
            onClick={() => stepSim(5)}
            data-testid="btn-sim-step"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-500/40 hover:text-cyan-200"
            title="Advance 5 simulation steps (25s)"
          >
            <StepForward className="h-3.5 w-3.5" />
            +5
          </button>
          <button
            onClick={() => resetSim()}
            data-testid="btn-sim-reset"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:text-rose-200"
            title="Reset simulation to baseline"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setControlDrawerOpen(!controlDrawerOpen)}
            data-testid="btn-control-panel"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              controlDrawerOpen
                ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                : "border-slate-700 bg-slate-800/80 text-slate-200 hover:border-cyan-500/40"
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            Controls
          </button>
        </div>
      </div>
    </header>
  );
};
