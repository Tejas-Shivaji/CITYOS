import React from "react";
import { Droplets } from "lucide-react";
import { useCityStore } from "../store/useCityStore";
import { KpiCard } from "../components/common/KpiCard";
import { StatusPill } from "../components/common/StatusPill";

export const WaterMonitoringPage: React.FC = () => {
  const { simState, updateConfig, togglePipelineStatus } = useCityStore();

  if (!simState) {
    return <div className="p-6 text-sm text-slate-400">Loading water distribution telemetry...</div>;
  }

  const water = simState.water;

  return (
    <div className="space-y-6" data-testid="water-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Water Distribution Simulation</h1>
          <p className="text-xs text-slate-400">
            Sources, reservoirs, trunk &amp; cross-tie pipelines, and priority hydraulic allocation.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#0E1626] px-4 py-2 text-xs">
          <label className="flex items-center gap-2">
            <span className="text-slate-400">Water Demand</span>
            <input
              type="range"
              min={0.5}
              max={2.4}
              step={0.1}
              value={simState.config.water_demand}
              onChange={(e) => updateConfig({ water_demand: parseFloat(e.target.value) })}
              className="accent-emerald-400"
            />
            <span className="font-mono-num text-emerald-300">{simState.config.water_demand.toFixed(1)}x</span>
          </label>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard
          title="Water Availability"
          value={water.water_availability_pct}
          unit="%"
          accent={water.water_availability_pct < 92 ? "amber" : "emerald"}
          icon={<Droplets className="h-4 w-4" />}
        />
        <KpiCard title="Reservoir Level" value={water.reservoir_level_pct} unit="%" accent="cyan" />
        <KpiCard title="Distribution Efficiency" value={water.distribution_efficiency_pct} unit="%" accent="blue" />
        <KpiCard
          title="Estimated Shortage"
          value={water.estimated_shortage_lpm}
          unit="L/min"
          accent={water.estimated_shortage_lpm > 50 ? "rose" : "emerald"}
        />
        <KpiCard
          title="Affected Zones"
          value={water.affected_zones.length}
          accent={water.affected_zones.length > 0 ? "amber" : "emerald"}
        />
      </div>

      {/* Reservoirs + Pipeline Disruption Controls */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4 lg:col-span-5">
          <h2 className="font-display text-sm font-bold text-white">Reservoirs &amp; Sources</h2>
          <div className="mt-3 space-y-3">
            {water.reservoirs.map((res) => (
              <div key={res.id} className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-100">{res.name} ({res.id})</span>
                  <span className="font-mono-num font-bold text-emerald-300">
                    {res.level_ml} / {res.capacity_ml} ML ({res.level_pct}%)
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all"
                    style={{ width: `${Math.min(100, res.level_pct)}%` }}
                  />
                </div>
              </div>
            ))}
            {water.sources.map((src) => (
              <div key={src.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-2 text-xs">
                <span className="text-slate-300">{src.name}</span>
                <span className="font-mono-num text-cyan-300">{src.active_inflow_lpm} L/min → {src.to_node}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 border-t border-slate-800 pt-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">Hydraulic Assumptions</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-[11px] text-slate-400">
              {water.assumptions.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4 lg:col-span-7">
          <h2 className="font-display text-sm font-bold text-white">Pipelines — Simulate Disruption</h2>
          <div className="mt-3 max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#0E1626] border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Pipeline</th>
                  <th className="py-2 pr-3">Route</th>
                  <th className="py-2 pr-3">Flow / Cap (L/m)</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {water.pipelines.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3 font-medium text-slate-200">{p.id}: {p.name}</td>
                    <td className="py-2 pr-3 text-slate-400">{p.from_node} → {p.to_node}</td>
                    <td className="py-2 pr-3 font-mono-num text-cyan-300">{p.flow_lpm} / {p.effective_capacity_lpm}</td>
                    <td className="py-2 pr-3"><StatusPill status={p.status} /></td>
                    <td className="py-2">
                      <button
                        onClick={() => togglePipelineStatus(p.id, p.status === "disrupted" ? "operational" : "disrupted")}
                        data-testid={`toggle-pipe-${p.id}`}
                        className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                          p.status === "disrupted"
                            ? "bg-emerald-600/80 text-white hover:bg-emerald-500"
                            : "bg-orange-600/80 text-white hover:bg-orange-500"
                        }`}
                      >
                        {p.status === "disrupted" ? "Restore" : "Disrupt"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Zone Availability Table */}
      <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4">
        <h2 className="font-display text-sm font-bold text-white">Zone Water Availability</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2 pr-3">Zone</th>
                <th className="py-2 pr-3">Demand (L/min)</th>
                <th className="py-2 pr-3">Allocated (L/min)</th>
                <th className="py-2 pr-3">Shortage</th>
                <th className="py-2 pr-3">Availability</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {water.zone_breakdown.map((z) => (
                <tr key={z.zone_id}>
                  <td className="py-2 pr-3 font-medium text-slate-200">{z.zone_id} — {z.zone_name}</td>
                  <td className="py-2 pr-3 font-mono-num">{z.demand_lpm}</td>
                  <td className="py-2 pr-3 font-mono-num text-emerald-300">{z.allocated_lpm}</td>
                  <td className="py-2 pr-3 font-mono-num text-rose-300">{z.shortage_lpm}</td>
                  <td className="py-2 pr-3 font-mono-num">{z.availability_pct}%</td>
                  <td className="py-2"><StatusPill status={z.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
