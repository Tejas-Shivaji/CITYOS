import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Bot,
  Box,
  Cpu,
  Droplets,
  GitCompare,
  Layers,
  Route,
  ShieldAlert,
  Zap,
} from "lucide-react";
import { useCityStore } from "../store/useCityStore";
import { CityCanvas3D } from "../components/city3d/CityCanvas3D";
import { SimulatedBadge } from "../components/common/SimulatedBadge";

const MODULES = [
  {
    title: "3D Urban Digital Twin",
    desc: "Procedural Three.js city with 8 zones, 34 bidirectional roads, 21 intersections, and 7 toggleable infrastructure layers.",
    icon: Box,
    to: "/app/map",
  },
  {
    title: "NetworkX Traffic Engine",
    desc: "Deterministic vehicle movement, BPR congestion curves, queue accumulation, road closure rerouting, and cut-edge disruption detection.",
    icon: Route,
    to: "/app/traffic",
  },
  {
    title: "Electricity Grid Dispatch",
    desc: "Diurnal zone demand modeling, solar + baseload supply balancing, priority load allocation, and overload identification.",
    icon: Zap,
    to: "/app/electricity",
  },
  {
    title: "Water Distribution Model",
    desc: "Source-to-reservoir balance, min-cost hydraulic pipeline allocation, tank levels, and targeted rupture impact analysis.",
    icon: Droplets,
    to: "/app/water",
  },
  {
    title: "Incident Command Centre",
    desc: "Inject road closures, accidents, power outages, and pipeline failures that directly mutate live simulation state.",
    icon: ShieldAlert,
    to: "/app/incidents",
  },
  {
    title: "Scenario Studio & Compare",
    desc: "Create, clone, persist, and run counterfactual scenarios A–E with before-and-after impact charts.",
    icon: GitCompare,
    to: "/app/compare",
  },
  {
    title: "AI City Analyst",
    desc: "Gemini-powered urban systems interpreter (with deterministic fallback) separating facts, indicators, and recommended actions.",
    icon: Bot,
    to: "/app/analyst",
  },
  {
    title: "Infrastructure Analytics",
    desc: "Time-series Recharts diagnostics backed exclusively by simulated engine state and persisted SQLite snapshots.",
    icon: Activity,
    to: "/app/analytics",
  },
];

export const LandingPage: React.FC = () => {
  const { city, simState, initialize } = useCityStore();

  useEffect(() => {
    if (!city) {
      void initialize();
    }
  }, [city, initialize]);

  return (
    <div className="min-h-screen bg-[#070B12] text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070B12]/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/20">
              <Cpu className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="font-display text-lg font-bold tracking-wider text-white">CITYOS</span>
              <span className="ml-2 text-xs text-slate-400">Urban Simulation Platform</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <SimulatedBadge />
            <Link
              to="/app/command"
              data-testid="landing-enter-cta"
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400"
            >
              Enter Control Centre
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-6 pb-14 pt-12">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-950/40 px-3 py-1 text-xs font-medium text-cyan-300">
              <Layers className="h-3.5 w-3.5" />
              Aurelia Metro — Deterministic Digital Twin
            </div>
            <h1 className="font-display text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
              Understand. Simulate.{" "}
              <span className="bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">
                Transform the City.
              </span>
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              CITYOS unifies a 3D urban geometry twin with a NetworkX traffic simulator, priority power grid dispatch,
              hydraulic water network allocation, and counterfactual scenario comparison—so planners observe real impact
              the moment infrastructure changes.
            </p>
            <div className="rounded-lg border border-slate-800 bg-[#0D1526] p-3 text-xs text-slate-400">
              <strong className="text-cyan-300">Transparency Notice:</strong> All traffic, power, and water telemetry in
              CITYOS is generated by our deterministic simulation engine for Aurelia Metro and does not monitor live
              Bengaluru or external municipal sensors.
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/bengaluru" className="rounded-xl border border-cyan-500 px-5 py-3 text-sm font-bold text-cyan-200">Explore Bengaluru</Link>
              <Link
                to="/app/command"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-cyan-500/20 transition hover:brightness-110"
              >
                Launch Command Centre
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/app/traffic"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0E1626] px-5 py-3 text-sm font-semibold text-slate-200 transition hover:border-cyan-500/40"
              >
                Run Road Closure Demo
              </Link>
            </div>
            {simState && (
              <div className="grid grid-cols-3 gap-3 pt-2 text-xs">
                <div className="rounded-lg border border-slate-800 bg-[#0D1422] p-2.5">
                  <div className="text-slate-400">Sim Vehicles</div>
                  <div className="font-mono-num text-lg font-bold text-cyan-300">
                    {simState.traffic.active_vehicles}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0D1422] p-2.5">
                  <div className="text-slate-400">Grid Load</div>
                  <div className="font-mono-num text-lg font-bold text-blue-300">
                    {simState.electricity.total_demand_mw} MW
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0D1422] p-2.5">
                  <div className="text-slate-400">Water Avail</div>
                  <div className="font-mono-num text-lg font-bold text-emerald-300">
                    {simState.water.water_availability_pct}%
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-cyan-500/20 bg-[#0B1220] p-2 shadow-2xl">
              <div className="mb-2 flex items-center justify-between px-2 text-xs text-slate-400">
                <span>Interactive City Preview — Orbit, Zoom &amp; Inspect</span>
                <Link to="/app/map" className="text-cyan-300 hover:underline">
                  Open Fullscreen Twin →
                </Link>
              </div>
              <CityCanvas3D heightClass="h-[380px] sm:h-[430px]" />
            </div>
          </div>
        </div>
      </section>

      {/* Core Simulation Modules */}
      <section className="border-t border-slate-800/80 bg-[#0A101D]/60 py-14">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="font-display text-2xl font-bold text-white">Core Simulation Modules</h2>
          <p className="mt-1 text-sm text-slate-400">
            Every view reads directly from the unified FastAPI + NetworkX simulation state.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MODULES.map((m) => {
              const Icon = m.icon;
              return (
                <Link
                  key={m.title}
                  to={m.to}
                  className="group rounded-xl border border-slate-800 bg-[#0E1626] p-5 transition hover:border-cyan-500/40"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cyan-950/60 text-cyan-400 group-hover:bg-cyan-500/20">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-sm font-bold text-white">{m.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{m.desc}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* How the Digital Twin Works & Tech Overview */}
      <section className="mx-auto max-w-7xl px-6 py-14">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">How the Digital Twin Works</h2>
            <div className="mt-6 space-y-4">
              {[
                ["1. Procedural Urban Topology", "Generates 8 zones, 21 intersections, 34 bidirectional roads, and zoned buildings with deterministic initial conditions."],
                ["2. Coupled Simulation Tick", "Each 5-second step updates NetworkX shortest-time routes, BPR edge speeds, intersection queues, diurnal grid dispatch, and hydraulic pipeline flows."],
                ["3. Incident & Closure Injection", "Closing a road or rupturing a pipeline mutates the active graph immediately, rerouting vehicles or flagging isolated corridors honestly."],
                ["4. Scenario Persistence & AI Audit", "SQLite persists scenarios, results, and incidents across restarts while Gemini or deterministic logic explains tradeoffs."],
              ].map(([heading, copy]) => (
                <div key={heading} className="rounded-xl border border-slate-800 bg-[#0D1422] p-4">
                  <div className="text-sm font-semibold text-cyan-300">{heading}</div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{copy}</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="font-display text-2xl font-bold text-white">Engineering Stack</h2>
            <div className="mt-6 grid grid-cols-2 gap-3 text-xs">
              {[
                ["Frontend Core", "React 18, TypeScript, Vite, Tailwind CSS, Zustand"],
                ["3D & Visualization", "Three.js, React Three Fiber, Drei, Recharts, Lucide"],
                ["Backend API", "Python 3.12, FastAPI, Pydantic v2, WebSockets"],
                ["Simulation & Graph", "NetworkX, NumPy, Deterministic BPR & Hydraulic Flow"],
                ["Persistence", "SQLAlchemy ORM + SQLite WAL Database"],
                ["AI & Testing", "Gemini API + Rule Fallback, Pytest, Vitest, Playwright"],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-slate-800 bg-[#0D1422] p-4">
                  <div className="font-semibold text-slate-200">{k}</div>
                  <div className="mt-1 text-slate-400">{v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

