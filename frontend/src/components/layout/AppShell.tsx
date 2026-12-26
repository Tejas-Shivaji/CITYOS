import React, { useEffect } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  Activity,
  AlertOctagon,
  BarChart3,
  Bot,
  Box,
  Cpu,
  Droplets,
  GitCompare,
  Layers,
  LayoutDashboard,
  Route,
  Settings,
  Zap,
} from "lucide-react";
import { useCityStore } from "../../store/useCityStore";
import { TopTelemetryBar } from "./TopTelemetryBar";
import { SimulationControlDrawer } from "./SimulationControlDrawer";

const NAV_ITEMS = [
  { to: "/app/command", label: "Command Centre", icon: LayoutDashboard },
  { to: "/app/map", label: "3D City Twin", icon: Box },
  { to: "/app/traffic", label: "Traffic Ops", icon: Route },
  { to: "/app/electricity", label: "Electricity Grid", icon: Zap },
  { to: "/app/water", label: "Water Network", icon: Droplets },
  { to: "/app/incidents", label: "Incident Centre", icon: AlertOctagon },
  { to: "/app/scenarios", label: "Scenario Studio", icon: Layers },
  { to: "/app/compare", label: "Compare Scenarios", icon: GitCompare },
  { to: "/app/analyst", label: "AI City Analyst", icon: Bot },
  { to: "/app/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/app/settings", label: "Settings", icon: Settings },
];

export const AppShell: React.FC = () => {
  const { city, initialize, error, clearError } = useCityStore();

  useEffect(() => {
    if (!city) {
      void initialize();
    }
  }, [city, initialize]);

  return (
    <div className="flex min-h-screen bg-[#070B12] text-slate-100">
      {/* Left Navigation Rail */}
      <aside className="hidden w-56 shrink-0 flex-col border-r border-slate-800/80 bg-[#0A101D] lg:flex">
        <NavLink to="/" className="flex items-center gap-2.5 border-b border-slate-800/80 px-4 py-3.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/20">
            <Cpu className="h-4 w-4 text-white" />
          </div>
          <div>
            <div className="font-display text-sm font-bold tracking-wider text-white">CITYOS</div>
            <div className="text-[10px] uppercase tracking-widest text-cyan-400">Digital Twin</div>
          </div>
        </NavLink>

        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
                    isActive
                      ? "border border-cyan-500/30 bg-cyan-950/50 text-cyan-200 shadow-sm"
                      : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-800/80 p-3 text-[11px] text-slate-400">
          <div className="flex items-center gap-1.5 text-cyan-300">
            <Activity className="h-3.5 w-3.5" />
            <span className="font-semibold">Aurelia Metro</span>
          </div>
          <p className="mt-1 leading-relaxed text-slate-500">
            Deterministic simulated twin. Not live municipal telemetry.
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopTelemetryBar />

        {/* Mobile Nav Bar */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-slate-800/80 bg-[#0A101D] px-3 py-2 lg:hidden">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium ${
                  isActive ? "bg-cyan-950/70 text-cyan-300 border border-cyan-500/30" : "text-slate-400 bg-slate-900"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>

        {error && (
          <div className="mx-4 mt-3 flex items-center justify-between rounded-lg border border-rose-500/40 bg-rose-950/60 px-4 py-2 text-xs text-rose-200">
            <span>{error}</span>
            <button onClick={clearError} className="underline">
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <Outlet />
        </main>
      </div>

      <SimulationControlDrawer />
    </div>
  );
};
