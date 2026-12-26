import React, { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Zap } from "lucide-react";
import { cityApi } from "../api/client";
import { useCityStore } from "../store/useCityStore";
import { KpiCard } from "../components/common/KpiCard";
import { StatusPill } from "../components/common/StatusPill";

export const ElectricityMonitoringPage: React.FC = () => {
  const { simState, updateConfig, createIncident } = useCityStore();
  const [hourlyProfile, setHourlyProfile] = useState<any[]>([]);

  useEffect(() => {
    cityApi
      .analyticsElectricity()
      .then((res) => setHourlyProfile(res.hourly_profile || []))
      .catch(() => {});
  }, [simState?.config.electricity_demand, simState?.config.power_disruption_pct]);

  if (!simState) {
    return <div className="p-6 text-sm text-slate-400">Loading electricity grid telemetry...</div>;
  }

  const elec = simState.electricity;

  return (
    <div className="space-y-6" data-testid="electricity-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Electricity Grid Simulation</h1>
          <p className="text-xs text-slate-400">
            Simplified diurnal demand, priority dispatch, feeder capacity limits, and supply disruption modeling.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#0E1626] px-4 py-2 text-xs">
          <label className="flex items-center gap-2">
            <span className="text-slate-400">Demand</span>
            <input
              type="range"
              min={0.5}
              max={2.4}
              step={0.1}
              value={simState.config.electricity_demand}
              onChange={(e) => updateConfig({ electricity_demand: parseFloat(e.target.value) })}
              className="accent-blue-400"
            />
            <span className="font-mono-num text-cyan-300">{simState.config.electricity_demand.toFixed(1)}x</span>
          </label>
          <label className="flex items-center gap-2">
            <span className="text-slate-400">Supply Disruption</span>
            <input
              type="range"
              min={0}
              max={75}
              step={5}
              value={simState.config.power_disruption_pct}
              onChange={(e) => updateConfig({ power_disruption_pct: parseFloat(e.target.value) })}
              className="accent-orange-400"
            />
            <span className="font-mono-num text-orange-300">{simState.config.power_disruption_pct}%</span>
          </label>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard title="Total Demand" value={elec.total_demand_mw} unit="MW" accent="blue" icon={<Zap className="h-4 w-4" />} />
        <KpiCard title="Available Supply" value={elec.total_supply_mw} unit="MW" accent="cyan" />
        <KpiCard
          title="Grid Utilization"
          value={elec.utilization_pct}
          unit="%"
          accent={elec.utilization_pct > 90 ? "rose" : "emerald"}
        />
        <KpiCard
          title="Estimated Deficit"
          value={elec.estimated_deficit_mw}
          unit="MW"
          accent={elec.estimated_deficit_mw > 0 ? "rose" : "emerald"}
        />
        <KpiCard
          title="Overloaded Zones"
          value={elec.overloaded_zones.length}
          accent={elec.overloaded_zones.length > 0 ? "amber" : "emerald"}
        />
      </div>

      {/* Interactive Power Distribution Network + 24h Diurnal Profile */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4 lg:col-span-6">
          <h2 className="font-display text-sm font-bold text-white">Interactive Grid Topology</h2>
          <svg viewBox="0 0 540 280" className="mt-3 w-full rounded-lg border border-slate-800/80 bg-[#080E1A]">
            {elec.feeders.map((f, idx) => {
              const genIndex = elec.generators.findIndex((g) => g.id === f.from_id);
              const gy = 55 + Math.max(0, genIndex) * 85;
              const zy = 24 + idx * 32;
              return (
                <g key={f.id}>
                  <line
                    x1={145}
                    y1={gy}
                    x2={360}
                    y2={zy}
                    stroke={f.status === "normal" ? "#3b82f6" : "#f97316"}
                    strokeWidth={Math.max(1.5, Math.min(4.5, f.utilization_pct / 25))}
                    strokeDasharray={f.status === "normal" ? undefined : "4 3"}
                  />
                  <text x={252} y={(gy + zy) / 2 - 4} fill="#94a3b8" fontSize="9" textAnchor="middle">
                    {f.flow_mw} MW
                  </text>
                </g>
              );
            })}
            {elec.generators.map((g, idx) => {
              const y = 55 + idx * 85;
              return (
                <g key={g.id}>
                  <rect x={16} y={y - 22} width={130} height={44} rx={8} fill="#111C33" stroke="#38bdf8" strokeWidth={1.2} />
                  <text x={26} y={y - 4} fill="#f8fafc" fontSize="10" fontWeight="bold">
                    {g.id}
                  </text>
                  <text x={26} y={y + 11} fill="#38bdf8" fontSize="9">
                    {g.available_mw} / {g.capacity_mw} MW
                  </text>
                </g>
              );
            })}
            {elec.zone_breakdown.map((z, idx) => {
              const y = 24 + idx * 32;
              return (
                <g
                  key={z.zone_id}
                  className="cursor-pointer"
                  onClick={() =>
                    createIncident({
                      category: "power_outage",
                      severity: "high",
                      location: z.zone_name,
                      affected_infrastructure: z.zone_id,
                      description: `Feeder outage test triggered on ${z.zone_id}.`,
                    })
                  }
                >
                  <rect
                    x={360}
                    y={y - 12}
                    width={165}
                    height={24}
                    rx={5}
                    fill="#111C33"
                    stroke={z.status === "normal" ? "#10b981" : "#f97316"}
                  />
                  <text x={368} y={y + 3} fill="#e2e8f0" fontSize="9" fontWeight="600">
                    {z.zone_id}: {z.allocated_mw}/{z.demand_mw} MW
                  </text>
                </g>
              );
            })}
          </svg>
          <p className="mt-2 text-[11px] text-slate-400">
            Click any zone substation node on the right to simulate a feeder outage incident.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4 lg:col-span-6">
          <h2 className="font-display text-sm font-bold text-white">24-Hour Diurnal Load vs Supply Profile</h2>
          <div className="mt-3 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourlyProfile}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="hour" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} unit=" MW" />
                <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: 12 }} />
                <Area type="monotone" dataKey="supply_mw" name="Available Supply" stroke="#10b981" fill="#10b981" fillOpacity={0.18} />
                <Area type="monotone" dataKey="demand_mw" name="Total Demand" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.28} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Zone Breakdown & Assumptions */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4 lg:col-span-8">
          <h2 className="font-display text-sm font-bold text-white">Zone-Level Electricity Breakdown</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Zone</th>
                  <th className="py-2 pr-3">Priority</th>
                  <th className="py-2 pr-3">Demand (MW)</th>
                  <th className="py-2 pr-3">Allocated (MW)</th>
                  <th className="py-2 pr-3">Deficit</th>
                  <th className="py-2 pr-3">Feeder Util</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {elec.zone_breakdown.map((z) => (
                  <tr key={z.zone_id}>
                    <td className="py-2 pr-3 font-medium text-slate-200">{z.zone_id} — {z.zone_name}</td>
                    <td className="py-2 pr-3 font-mono-num">P{z.priority}</td>
                    <td className="py-2 pr-3 font-mono-num text-blue-300">{z.demand_mw}</td>
                    <td className="py-2 pr-3 font-mono-num text-emerald-300">{z.allocated_mw}</td>
                    <td className="py-2 pr-3 font-mono-num text-rose-300">{z.deficit_mw}</td>
                    <td className="py-2 pr-3 font-mono-num">{z.utilization_pct}%</td>
                    <td className="py-2"><StatusPill status={z.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4 lg:col-span-4">
          <h2 className="font-display text-sm font-bold text-white">Model Assumptions</h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-400 list-disc pl-4">
            {elec.assumptions.map((a, idx) => (
              <li key={idx}>{a}</li>
            ))}
          </ul>
          <p className="mt-3 rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 text-[11px] text-slate-400">
            Disclaimer: CITYOS uses simplified nodal energy balance equations and does not perform certified AC power
            flow or transient grid engineering.
          </p>
        </div>
      </div>
    </div>
  );
};
