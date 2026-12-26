import React, { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cityApi } from "../api/client";
import { useCityStore } from "../store/useCityStore";

export const AnalyticsPage: React.FC = () => {
  const { simState, scenarios } = useCityStore();
  const [tab, setTab] = useState<"traffic" | "electricity" | "water" | "scenarios">("traffic");
  const [trafficData, setTrafficData] = useState<any>(null);
  const [elecData, setElecData] = useState<any>(null);
  const [waterData, setWaterData] = useState<any>(null);

  useEffect(() => {
    Promise.all([
      cityApi.analyticsTraffic(),
      cityApi.analyticsElectricity(),
      cityApi.analyticsWater(),
    ])
      .then(([t, e, w]) => {
        setTrafficData(t);
        setElecData(e);
        setWaterData(w);
      })
      .catch(() => {});
  }, [simState?.step_count]);

  const scenarioBars = scenarios
    .filter((s) => s.latest_result?.simulation_metrics?.summary)
    .map((s) => ({
      name: s.id,
      congestion: s.latest_result!.simulation_metrics.summary.congestion_index,
      health: s.latest_result!.simulation_metrics.summary.overall_health_score,
      water_avail: s.latest_result!.simulation_metrics.summary.water_availability_pct,
    }));

  return (
    <div className="space-y-6" data-testid="analytics-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Simulation Analytics</h1>
          <p className="text-xs text-slate-400">
            All charts derive strictly from live engine outputs and persisted scenario runs.
          </p>
        </div>

        <div className="flex gap-1.5 rounded-xl border border-slate-800 bg-[#0E1626] p-1 text-xs">
          {(["traffic", "electricity", "water", "scenarios"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              data-testid={`analytics-tab-${t}`}
              className={`rounded-lg px-3 py-1.5 font-semibold capitalize transition ${
                tab === t ? "bg-cyan-500 text-slate-950" : "text-slate-300 hover:text-white"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {tab === "traffic" && trafficData && (
        <div className="grid gap-6 lg:grid-cols-2" data-testid="analytics-traffic-panel">
          <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4">
            <h2 className="font-display text-sm font-bold text-white">Congestion &amp; Utilization Over Time</h2>
            <div className="mt-3 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trafficData.history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="sim_time_s" stroke="#94a3b8" fontSize={11} unit="s" />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: 12 }} />
                  <Legend />
                  <Line type="monotone" dataKey="congestion_index" name="Congestion Index" stroke="#22d3ee" dot={false} />
                  <Line type="monotone" dataKey="avg_utilization_pct" name="Avg Utilization %" stroke="#f59e0b" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4">
            <h2 className="font-display text-sm font-bold text-white">Top Road Utilization (%) &amp; Vehicle Fleet</h2>
            <div className="mt-3 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trafficData.road_utilization.slice(0, 10)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="road_id" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: 12 }} />
                  <Bar dataKey="utilization_pct" name="Utilization %" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === "electricity" && elecData && (
        <div className="grid gap-6 lg:grid-cols-2" data-testid="analytics-electricity-panel">
          <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4">
            <h2 className="font-display text-sm font-bold text-white">Zone Demand vs Allocated Power (MW)</h2>
            <div className="mt-3 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={elecData.zone_breakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="zone_id" stroke="#94a3b8" fontSize={10} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: 12 }} />
                  <Legend />
                  <Bar dataKey="demand_mw" name="Demand (MW)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="allocated_mw" name="Supplied (MW)" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4">
            <h2 className="font-display text-sm font-bold text-white">Diurnal Demand vs Supply (24h)</h2>
            <div className="mt-3 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={elecData.hourly_profile}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="hour" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: 12 }} />
                  <Area type="monotone" dataKey="supply_mw" name="Supply MW" stroke="#10b981" fill="#10b981" fillOpacity={0.18} />
                  <Area type="monotone" dataKey="demand_mw" name="Demand MW" stroke="#22d3ee" fill="#22d3ee" fillOpacity={0.25} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === "water" && waterData && (
        <div className="grid gap-6 lg:grid-cols-2" data-testid="analytics-water-panel">
          <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4">
            <h2 className="font-display text-sm font-bold text-white">Zone Water Demand vs Delivery (L/min)</h2>
            <div className="mt-3 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={waterData.zone_breakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="zone_id" stroke="#94a3b8" fontSize={10} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: 12 }} />
                  <Legend />
                  <Bar dataKey="demand_lpm" name="Demand L/min" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="allocated_lpm" name="Allocated L/min" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4">
            <h2 className="font-display text-sm font-bold text-white">Reservoir Level &amp; Availability History</h2>
            <div className="mt-3 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={waterData.history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="sim_time_s" stroke="#94a3b8" fontSize={11} unit="s" />
                  <YAxis stroke="#94a3b8" fontSize={11} domain={[0, 100]} />
                  <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: 12 }} />
                  <Legend />
                  <Line type="monotone" dataKey="water_availability_pct" name="Availability %" stroke="#10b981" dot={false} />
                  <Line type="monotone" dataKey="reservoir_level_pct" name="Reservoir %" stroke="#22d3ee" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === "scenarios" && (
        <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4" data-testid="analytics-scenarios-panel">
          <h2 className="font-display text-sm font-bold text-white">Persisted Scenario Outcomes</h2>
          <div className="mt-3 h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scenarioBars}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: 12 }} />
                <Legend />
                <Bar dataKey="congestion" name="Congestion Index" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="health" name="Resilience Score" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                <Bar dataKey="water_avail" name="Water Avail %" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};
