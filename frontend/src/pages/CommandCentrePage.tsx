import React from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Car,
  Droplets,
  GitCompare,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { useCityStore } from "../store/useCityStore";
import { KpiCard } from "../components/common/KpiCard";
import { StatusPill } from "../components/common/StatusPill";
import { CityCanvas3D } from "../components/city3d/CityCanvas3D";
import { LayerToggleBar } from "../components/city3d/LayerToggleBar";
import { ObjectInspectorPanel } from "../components/city3d/ObjectInspectorPanel";

export const CommandCentrePage: React.FC = () => {
  const { simState, scenarios, resolveIncident, loadScenarioToLive } = useCityStore();

  if (!simState) {
    return <div className="p-6 text-sm text-slate-400">Initializing CITYOS Command Centre...</div>;
  }

  const { traffic, electricity, water, health, active_incidents } = simState;

  return (
    <div className="space-y-6" data-testid="command-centre-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">City Command Centre</h1>
          <p className="text-xs text-slate-400">
            Unified simulated urban operations telemetry for {simState.city_name}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/app/traffic"
            className="rounded-lg border border-cyan-500/40 bg-cyan-950/50 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/60"
          >
            Road Closure Workbench →
          </Link>
          <Link
            to="/app/compare"
            className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
          >
            Compare Scenarios
          </Link>
        </div>
      </div>

      {/* Top KPI Row (all from live simulation state) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <KpiCard
          title="Resilience Score"
          value={health.overall_score}
          unit="/100"
          subtitle={`Status: ${health.city_status}`}
          accent={health.overall_score >= 75 ? "emerald" : health.overall_score >= 55 ? "amber" : "rose"}
          icon={<ShieldCheck className="h-4 w-4" />}
        />
        <KpiCard
          title="Congestion Index"
          value={traffic.congestion_index}
          unit="/100"
          subtitle={`Avg util ${traffic.average_road_utilization_pct}% • Q: ${traffic.total_queue_length}`}
          accent={traffic.congestion_index > 65 ? "rose" : traffic.congestion_index > 40 ? "amber" : "cyan"}
          icon={<Activity className="h-4 w-4" />}
        />
        <KpiCard
          title="Active Vehicles"
          value={traffic.active_vehicles}
          subtitle={`Avg trip ${traffic.average_travel_time_s}s • Rerouted: ${traffic.rerouted_vehicles}`}
          accent="cyan"
          icon={<Car className="h-4 w-4" />}
        />
        <KpiCard
          title="Electricity Load"
          value={electricity.total_demand_mw}
          unit="MW"
          subtitle={`Supply ${electricity.total_supply_mw} MW (${electricity.utilization_pct}%)`}
          accent={electricity.estimated_deficit_mw > 0 ? "rose" : "blue"}
          icon={<Zap className="h-4 w-4" />}
        />
        <KpiCard
          title="Water Availability"
          value={water.water_availability_pct}
          unit="%"
          subtitle={`Reservoirs ${water.reservoir_level_pct}% • Short ${water.estimated_shortage_lpm} L/m`}
          accent={water.water_availability_pct < 90 ? "amber" : "emerald"}
          icon={<Droplets className="h-4 w-4" />}
        />
        <KpiCard
          title="Active Incidents"
          value={simState.active_incidents_count}
          subtitle={`Closed roads: ${traffic.closed_roads_count}`}
          accent={simState.active_incidents_count > 0 ? "amber" : "emerald"}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
      </div>

      {/* Central Interactive 3D City + Inspector */}
      <div className="space-y-3">
        <LayerToggleBar />
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8 xl:col-span-9">
            <CityCanvas3D heightClass="h-[460px]" />
          </div>
          <div className="space-y-4 lg:col-span-4 xl:col-span-3">
            <ObjectInspectorPanel />

            <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                  Active Incidents
                </h2>
                <Link to="/app/incidents" className="text-[11px] text-cyan-300 hover:underline">
                  Manage All
                </Link>
              </div>
              {active_incidents.length === 0 ? (
                <p className="mt-3 text-xs text-slate-400">
                  No active infrastructure incidents. City operating under current scenario baseline.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {active_incidents.slice(0, 4).map((inc) => (
                    <div key={inc.id} className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-orange-300">{inc.affected_infrastructure}</span>
                        <StatusPill status={inc.severity} />
                      </div>
                      <p className="mt-1 text-slate-300">{inc.description}</p>
                      <button
                        onClick={() => resolveIncident(inc.id)}
                        className="mt-2 text-[11px] font-semibold text-emerald-400 hover:underline"
                      >
                        Resolve Incident
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Zone Health Matrix & Recent Scenarios */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4 lg:col-span-7">
          <h2 className="font-display text-sm font-bold text-white">Zone Infrastructure Health</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Zone</th>
                  <th className="py-2 pr-3">Power (MW)</th>
                  <th className="py-2 pr-3">Grid Status</th>
                  <th className="py-2 pr-3">Water Avail</th>
                  <th className="py-2">Water Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {electricity.zone_breakdown.map((ez) => {
                  const wz = water.zone_breakdown.find((w) => w.zone_id === ez.zone_id);
                  return (
                    <tr key={ez.zone_id}>
                      <td className="py-2 pr-3 font-medium text-slate-200">
                        {ez.zone_id} <span className="text-slate-400">({ez.zone_name.split(" ")[0]})</span>
                      </td>
                      <td className="py-2 pr-3 font-mono-num text-cyan-300">
                        {ez.allocated_mw}/{ez.demand_mw}
                      </td>
                      <td className="py-2 pr-3">
                        <StatusPill status={ez.status} />
                      </td>
                      <td className="py-2 pr-3 font-mono-num text-emerald-300">
                        {wz?.availability_pct ?? 100}%
                      </td>
                      <td className="py-2">
                        <StatusPill status={wz?.status || "normal"} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-white">Recent Scenarios</h2>
            <Link to="/app/scenarios" className="text-xs text-cyan-300 hover:underline">
              Open Studio →
            </Link>
          </div>
          <div className="mt-3 space-y-2.5">
            {scenarios.slice(0, 5).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-slate-100">{s.name}</div>
                  <div className="truncate text-[11px] text-slate-400">{s.description}</div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    onClick={() => loadScenarioToLive(s.id)}
                    className="rounded-md border border-cyan-500/40 bg-cyan-950/60 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-900/70"
                  >
                    Load Live
                  </button>
                  <Link
                    to="/app/compare"
                    className="rounded-md border border-slate-700 bg-slate-800 p-1 text-slate-300 hover:text-white"
                    title="Compare"
                  >
                    <GitCompare className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
