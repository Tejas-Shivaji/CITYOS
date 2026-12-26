import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, Ban, CheckCircle2, GitCompare, Route } from "lucide-react";
import { useCityStore } from "../store/useCityStore";
import { KpiCard } from "../components/common/KpiCard";
import { StatusPill } from "../components/common/StatusPill";

export const TrafficOperationsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    city,
    simState,
    closureComparison,
    toggleRoadStatus,
    runClosureComparison,
  } = useCityStore();

  const [selectedRoadId, setSelectedRoadId] = useState(searchParams.get("road") || "R23");
  const [comparing, setComparing] = useState(false);

  useEffect(() => {
    const paramRoad = searchParams.get("road");
    if (paramRoad) setSelectedRoadId(paramRoad);
  }, [searchParams]);

  if (!city || !simState) {
    return <div className="p-6 text-sm text-slate-400">Loading traffic operations engine...</div>;
  }

  const road = simState.roads_status[selectedRoadId] || city.roads[0];
  const roadMetricsList = Object.values(simState.traffic.road_metrics).sort(
    (a, b) => b.utilization_pct - a.utilization_pct
  );

  const handleCompare = async () => {
    setComparing(true);
    try {
      await runClosureComparison(selectedRoadId, 16);
    } finally {
      setComparing(false);
    }
  };

  const handleCloseAndCompare = async () => {
    setComparing(true);
    try {
      await toggleRoadStatus(selectedRoadId, "closed");
      await runClosureComparison(selectedRoadId, 16);
    } finally {
      setComparing(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="traffic-operations-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Traffic Operations &amp; Road Closure Lab</h1>
          <p className="text-xs text-slate-400">
            Deterministic NetworkX shortest-time routing, BPR edge congestion, and counterfactual closure analysis.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelectedRoadId("R23")}
            className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-200 hover:border-cyan-500/40"
          >
            Demo: R23 Midtown Spine
          </button>
          <button
            onClick={() => setSelectedRoadId("R34")}
            className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-200 hover:border-amber-500/40"
          >
            Cut-Edge: R34 Harbor Spur
          </button>
        </div>
      </div>

      {/* Live Traffic KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard title="Active Vehicles" value={simState.traffic.active_vehicles} accent="cyan" />
        <KpiCard
          title="Congestion Index"
          value={simState.traffic.congestion_index}
          unit="/100"
          accent={simState.traffic.congestion_index > 65 ? "rose" : "amber"}
        />
        <KpiCard
          title="Avg Travel Time"
          value={simState.traffic.average_travel_time_s}
          unit="s"
          subtitle={`Free-flow: ${simState.traffic.freeflow_travel_time_s}s`}
          accent="blue"
        />
        <KpiCard
          title="Rerouted Vehicles"
          value={simState.traffic.rerouted_vehicles}
          subtitle={`Stranded: ${simState.traffic.stranded_vehicles}`}
          accent="amber"
        />
        <KpiCard
          title="Intersection Queues"
          value={simState.traffic.total_queue_length}
          unit="veh"
          subtitle={`Avg util: ${simState.traffic.average_road_utilization_pct}%`}
          accent="cyan"
        />
      </div>

      {/* Road Closure Workbench */}
      <div className="rounded-xl border border-cyan-500/30 bg-[#0E1626] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Route className="h-4 w-4 text-cyan-400" />
              <h2 className="font-display text-base font-bold text-white">
                Road Closure Impact Demonstration
              </h2>
              <StatusPill status={road.status} />
            </div>
            <p className="text-xs text-slate-400">
              Select any road segment to close it on the live NetworkX graph, recalculate vehicle routes, and compare
              before-and-after congestion.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedRoadId}
              onChange={(e) => setSelectedRoadId(e.target.value)}
              data-testid="traffic-road-select"
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
            >
              {city.roads.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id}: {r.name} ({simState.roads_status[r.id]?.status.toUpperCase()})
                </option>
              ))}
            </select>

            <button
              onClick={() =>
                toggleRoadStatus(selectedRoadId, road.status === "closed" ? "open" : "closed")
              }
              data-testid="btn-toggle-road-closure"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white transition ${
                road.status === "closed"
                  ? "bg-emerald-600 hover:bg-emerald-500"
                  : "bg-rose-600 hover:bg-rose-500"
              }`}
            >
              {road.status === "closed" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
              {road.status === "closed" ? "Reopen Road" : "Close Selected Road"}
            </button>

            <button
              onClick={handleCloseAndCompare}
              disabled={comparing}
              data-testid="btn-close-and-compare"
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-60"
            >
              <GitCompare className="h-3.5 w-3.5" />
              {comparing ? "Simulating..." : "Close & Compare Impact"}
            </button>

            <button
              onClick={handleCompare}
              disabled={comparing}
              data-testid="btn-run-closure-comparison"
              className="rounded-lg border border-cyan-500/40 bg-cyan-950/50 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/60 disabled:opacity-60"
            >
              Compare Only
            </button>
          </div>
        </div>

        {/* Comparison Results */}
        {closureComparison && (
          <div className="mt-6 space-y-5 border-t border-slate-800 pt-5" data-testid="closure-comparison-results">
            <div
              className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs ${
                closureComparison.alternate_routes_available
                  ? "border-cyan-500/30 bg-cyan-950/30 text-cyan-200"
                  : "border-rose-500/40 bg-rose-950/40 text-rose-200"
              }`}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <div className="font-semibold">
                  {closureComparison.road_id} — {closureComparison.road_name} (
                  {closureComparison.source_node} ↔ {closureComparison.destination_node})
                </div>
                <p className="mt-0.5">{closureComparison.disruption_summary}</p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                <div className="text-slate-400">Congestion Index (Before → After)</div>
                <div className="mt-1 font-mono-num text-base font-bold text-white">
                  {closureComparison.before_metrics.congestion_index} → {closureComparison.after_metrics.congestion_index}
                  <span className="ml-2 text-xs text-amber-300">
                    ({closureComparison.deltas.congestion_delta >= 0 ? "+" : ""}
                    {closureComparison.deltas.congestion_delta})
                  </span>
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                <div className="text-slate-400">Avg Travel Time</div>
                <div className="mt-1 font-mono-num text-base font-bold text-white">
                  {closureComparison.before_metrics.average_travel_time_s}s → {closureComparison.after_metrics.average_travel_time_s}s
                  <span className="ml-2 text-xs text-amber-300">
                    ({closureComparison.deltas.travel_time_delta_s >= 0 ? "+" : ""}
                    {closureComparison.deltas.travel_time_delta_s}s)
                  </span>
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                <div className="text-slate-400">Intersection Queues</div>
                <div className="mt-1 font-mono-num text-base font-bold text-white">
                  {closureComparison.before_metrics.total_queue_length} → {closureComparison.after_metrics.total_queue_length}
                  <span className="ml-2 text-xs text-cyan-300">
                    ({closureComparison.deltas.queue_delta >= 0 ? "+" : ""}
                    {closureComparison.deltas.queue_delta})
                  </span>
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                <div className="text-slate-400">Stranded / Unroutable</div>
                <div className="mt-1 font-mono-num text-base font-bold text-rose-300">
                  {closureComparison.after_metrics.stranded_vehicles} veh ({closureComparison.unreachable_od_count} O-D)
                </div>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-800 bg-[#0A101D] p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Before vs After Road Utilization (%)
                </h3>
                <div className="mt-3 h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={closureComparison.road_density_deltas.slice(0, 8)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="road_id" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: 12 }} />
                      <Legend />
                      <Bar dataKey="before_utilization_pct" name="Before (%)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="after_utilization_pct" name="After (%)" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0A101D] p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Changed O-D Routes &amp; Detours
                </h3>
                <div className="mt-3 max-h-64 space-y-2 overflow-y-auto text-xs">
                  {closureComparison.changed_routes.map((cr, idx) => (
                    <div key={idx} className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-200">
                          {cr.origin} → {cr.destination}
                        </span>
                        <StatusPill status={cr.status === "REROUTED" ? "active" : "critical"} />
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        Before: {cr.before_path.join(" → ")} ({cr.travel_time_before_s}s)
                      </div>
                      <div className="mt-0.5 text-[11px] text-cyan-300">
                        {cr.after_path
                          ? `Detour: ${cr.after_path.join(" → ")} (${cr.travel_time_after_s}s, +${cr.delay_delta_s}s)`
                          : "NO ALTERNATE PATH — Corridor isolated"}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live Road Metrics Table */}
      <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4">
        <h2 className="font-display text-sm font-bold text-white">Live Road Network Telemetry</h2>
        <div className="mt-3 max-h-80 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-[#0E1626] border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2 pr-3">Road</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Vehicles</th>
                <th className="py-2 pr-3">Utilization</th>
                <th className="py-2 pr-3">Speed</th>
                <th className="py-2 pr-3">Queue</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {roadMetricsList.map((rm) => (
                <tr key={rm.road_id} className="hover:bg-slate-900/40">
                  <td className="py-2 pr-3 font-medium text-slate-200">
                    {rm.road_id} — {rm.name}
                  </td>
                  <td className="py-2 pr-3">
                    <StatusPill status={rm.status} />
                  </td>
                  <td className="py-2 pr-3 font-mono-num text-cyan-300">{rm.vehicle_count}</td>
                  <td className="py-2 pr-3 font-mono-num">{rm.utilization_pct}%</td>
                  <td className="py-2 pr-3 font-mono-num">{rm.speed_mps} m/s</td>
                  <td className="py-2 pr-3 font-mono-num text-amber-300">{rm.queue_length}</td>
                  <td className="py-2">
                    <button
                      onClick={() => toggleRoadStatus(rm.road_id, rm.status === "closed" ? "open" : "closed")}
                      className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] hover:border-cyan-500/40"
                    >
                      {rm.status === "closed" ? "Open" : "Close"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
