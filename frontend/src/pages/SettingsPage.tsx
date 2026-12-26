import React, { useEffect, useState } from "react";
import { Database, RotateCcw, ShieldCheck } from "lucide-react";
import { cityApi } from "../api/client";
import { useCityStore } from "../store/useCityStore";

export const SettingsPage: React.FC = () => {
  const { resetSim } = useCityStore();
  const [sys, setSys] = useState<any>(null);

  useEffect(() => {
    cityApi.systemStatus().then(setSys).catch(() => {});
  }, []);

  return (
    <div className="space-y-6" data-testid="settings-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">System Settings &amp; Diagnostics</h1>
          <p className="text-xs text-slate-400">
            Backend configuration, AI integration status, parameter bounds, and SQLite persistence metrics.
          </p>
        </div>
        <button
          onClick={() => resetSim()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/50 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900/60"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Twin to Baseline
        </button>
      </div>

      {sys && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-5 text-xs space-y-3">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
              <ShieldCheck className="h-4 w-4 text-cyan-400" />
              Engine &amp; AI Configuration
            </div>
            <div className="space-y-2 text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400">Platform</span>
                <span>{sys.app_name} v{sys.version}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Gemini API Key Configured</span>
                <span className={sys.gemini_configured ? "text-emerald-300" : "text-amber-300"}>
                  {sys.gemini_configured ? "Yes (Server-Side)" : "No — Using Deterministic Fallback"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Configured Gemini Model</span>
                <span className="font-mono-num">{sys.gemini_model}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Max Steps Per Request</span>
                <span className="font-mono-num">{sys.limits.max_simulation_steps_per_request}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Demand Multiplier Bounds</span>
                <span className="font-mono-num">
                  {sys.limits.demand_multiplier_range[0]}x – {sys.limits.demand_multiplier_range[1]}x
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-5 text-xs space-y-3">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
              <Database className="h-4 w-4 text-emerald-400" />
              SQLite Persistence Counts
            </div>
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(sys.database_counts).map(([k, v]) => (
                <div key={k} className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                  <div className="capitalize text-slate-400">{k.replace("_", " ")}</div>
                  <div className="mt-1 font-mono-num text-lg font-bold text-cyan-300">{String(v)}</div>
                </div>
              ))}
            </div>
            <p className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-[11px] text-slate-400">
              {sys.disclaimer}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
