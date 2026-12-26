import React from "react";
import { useNavigate } from "react-router-dom";
import { X, Ban, CheckCircle2, AlertTriangle, GitCompare } from "lucide-react";
import { useCityStore } from "../../store/useCityStore";
import { StatusPill } from "../common/StatusPill";

export const ObjectInspectorPanel: React.FC = () => {
  const navigate = useNavigate();
  const {
    city,
    simState,
    selectedObject,
    setSelectedObject,
    toggleRoadStatus,
    runClosureComparison,
    createIncident,
    resolveIncident,
  } = useCityStore();

  if (!selectedObject || !city || !simState) return null;

  let title = "Object Telemetry";
  let subtitle = "";
  let body: React.ReactNode = null;

  if (selectedObject.type === "road") {
    const road = simState.roads_status[selectedObject.id] || city.roads.find((r) => r.id === selectedObject.id);
    const metric = simState.traffic.road_metrics[selectedObject.id];
    if (road) {
      title = `${road.id} — ${road.name}`;
      subtitle = `${road.road_type.toUpperCase()} • ${road.lanes} lanes • ${road.length}m`;
      const isClosed = road.status === "closed";
      body = (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Operational Status</span>
            <StatusPill status={road.status} />
          </div>
          {metric && (
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-slate-900/80 p-2">
                <div className="text-slate-400">Active Vehicles</div>
                <div className="font-mono-num text-sm font-bold text-cyan-300">{metric.vehicle_count}</div>
              </div>
              <div className="rounded-lg bg-slate-900/80 p-2">
                <div className="text-slate-400">Utilization</div>
                <div className="font-mono-num text-sm font-bold text-slate-100">{metric.utilization_pct}%</div>
              </div>
              <div className="rounded-lg bg-slate-900/80 p-2">
                <div className="text-slate-400">Effective Speed</div>
                <div className="font-mono-num text-sm font-bold text-slate-100">{metric.speed_mps} m/s</div>
              </div>
              <div className="rounded-lg bg-slate-900/80 p-2">
                <div className="text-slate-400">Queue Length</div>
                <div className="font-mono-num text-sm font-bold text-amber-300">{metric.queue_length}</div>
              </div>
            </div>
          )}
          <div className="flex flex-col gap-2 pt-1">
            <button hidden={import.meta.env.MODE === "replay"}
              onClick={() => toggleRoadStatus(road.id, isClosed ? "open" : "closed")}
              data-testid="inspector-toggle-road"
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white transition ${
                isClosed ? "bg-emerald-600 hover:bg-emerald-500" : "bg-rose-600 hover:bg-rose-500"
              }`}
            >
              {isClosed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
              {isClosed ? "Reopen Selected Road" : "Close Selected Road"}
            </button>
            <button hidden={import.meta.env.MODE === "replay"}
              onClick={async () => {
                await runClosureComparison(road.id, 24);
                navigate(`/app/traffic?road=${road.id}`);
              }}
              data-testid="inspector-compare-closure"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/50 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/60"
            >
              <GitCompare className="h-3.5 w-3.5" />
              Simulate Closure Before/After
            </button>
            <button hidden={import.meta.env.MODE === "replay"}
              onClick={() =>
                createIncident({
                  category: "traffic_accident",
                  severity: "high",
                  location: road.name,
                  affected_infrastructure: road.id,
                  description: `Reported lane obstruction on ${road.name} (${road.id}).`,
                })
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/40 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-900/50"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Log Traffic Incident Here
            </button>
          </div>
        </div>
      );
    }
  } else if (selectedObject.type === "zone") {
    const zone = city.zones.find((z) => z.id === selectedObject.id);
    const elec = simState.electricity.zone_breakdown.find((z) => z.zone_id === selectedObject.id);
    const water = simState.water.zone_breakdown.find((z) => z.zone_id === selectedObject.id);
    if (zone) {
      title = zone.name;
      subtitle = `${zone.id} • ${zone.zone_type.replace("_", " ").toUpperCase()} • Priority ${zone.configuration.priority}`;
      body = (
        <div className="space-y-3 text-xs">
          <p className="text-slate-300">{zone.configuration.description}</p>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-slate-900/80 p-2">
              <div className="text-slate-400">Pop. Density</div>
              <div className="font-mono-num font-bold text-cyan-300">
                {zone.configuration.population_density.toLocaleString()}/km²
              </div>
            </div>
            <div className="rounded-lg bg-slate-900/80 p-2">
              <div className="text-slate-400">Power Load</div>
              <div className="font-mono-num font-bold text-blue-300">
                {elec?.demand_mw ?? zone.configuration.base_power_mw} MW
              </div>
            </div>
            <div className="rounded-lg bg-slate-900/80 p-2">
              <div className="text-slate-400">Power Status</div>
              <StatusPill status={elec?.status || "normal"} />
            </div>
            <div className="rounded-lg bg-slate-900/80 p-2">
              <div className="text-slate-400">Water Avail</div>
              <div className="font-mono-num font-bold text-emerald-300">
                {water?.availability_pct ?? 100}%
              </div>
            </div>
          </div>
          <button hidden={import.meta.env.MODE === "replay"}
            onClick={() =>
              createIncident({
                category: "power_outage",
                severity: "high",
                location: zone.name,
                affected_infrastructure: zone.id,
                description: `Simulated feeder outage in ${zone.name}.`,
              })
            }
            className="w-full rounded-lg border border-orange-500/40 bg-orange-950/50 px-3 py-2 text-xs font-semibold text-orange-200 hover:bg-orange-900/60"
          >
            Trigger Zone Power Outage
          </button>
        </div>
      );
    }
  } else if (selectedObject.type === "building") {
    const bld = city.buildings.find((b) => b.id === selectedObject.id);
    if (bld) {
      title = bld.name;
      subtitle = `${bld.id} • ${bld.building_type.replace("_", " ").toUpperCase()} • ${bld.zone_id}`;
      body = (
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg bg-slate-900/80 p-2">
            <div className="text-slate-400">Floors / Height</div>
            <div className="font-mono-num font-semibold text-slate-100">
              {bld.floors}F ({bld.height}m)
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/80 p-2">
            <div className="text-slate-400">Est. Occupancy</div>
            <div className="font-mono-num font-semibold text-slate-100">{bld.occupancy}</div>
          </div>
          <div className="rounded-lg bg-slate-900/80 p-2">
            <div className="text-slate-400">Power Rating</div>
            <div className="font-mono-num font-semibold text-cyan-300">{bld.power_rating_kw} kW</div>
          </div>
          <div className="rounded-lg bg-slate-900/80 p-2">
            <div className="text-slate-400">Water Demand</div>
            <div className="font-mono-num font-semibold text-emerald-300">{bld.water_rating_lpm} L/min</div>
          </div>
        </div>
      );
    }
  } else if (selectedObject.type === "intersection") {
    const node = city.nodes.find((n) => n.id === selectedObject.id);
    const intMetric = simState.traffic.congested_intersections.find((i) => i.node_id === selectedObject.id);
    if (node) {
      title = `${node.id} — ${node.name}`;
      subtitle = `Intersection Node • Zone ${node.zone_id}`;
      body = (
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg bg-slate-900/80 p-2">
            <div className="text-slate-400">Signal Capacity</div>
            <div className="font-mono-num font-semibold text-slate-100">{node.signal_capacity} vph</div>
          </div>
          <div className="rounded-lg bg-slate-900/80 p-2">
            <div className="text-slate-400">Queue Length</div>
            <div className="font-mono-num font-semibold text-amber-300">{intMetric?.queue_length ?? 0} veh</div>
          </div>
        </div>
      );
    }
  } else if (selectedObject.type === "incident") {
    const inc = simState.active_incidents.find((i) => i.id === selectedObject.id);
    if (inc) {
      title = `${inc.id} — ${inc.category.replace("_", " ").toUpperCase()}`;
      subtitle = `${inc.location} • Target: ${inc.affected_infrastructure}`;
      body = (
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <StatusPill status={inc.severity} />
            <StatusPill status={inc.status} />
          </div>
          <p className="text-slate-300">{inc.description}</p>
          <button hidden={import.meta.env.MODE === "replay"}
            onClick={() => resolveIncident(inc.id)}
            className="w-full rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white hover:bg-emerald-500"
          >
            Mark Resolved &amp; Restore Infrastructure
          </button>
        </div>
      );
    }
  }

  return (
    <div
      data-testid="object-inspector-panel"
      className="rounded-xl border border-cyan-500/30 bg-[#0D1526]/95 p-4 shadow-xl backdrop-blur"
    >
      <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-widest text-cyan-400">
            Selected {selectedObject.type}
          </div>
          <h3 className="font-display text-sm font-bold text-white">{title}</h3>
          <p className="text-[11px] text-slate-400">{subtitle}</p>
        </div>
        <button
          onClick={() => setSelectedObject(null)}
          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="Close inspector"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-3">{body}</div>
    </div>
  );
};
