import React, { useState } from "react";
import { AlertOctagon, CheckCircle2, Plus, Trash2 } from "lucide-react";
import { useCityStore } from "../store/useCityStore";
import { StatusPill } from "../components/common/StatusPill";
import type { IncidentItem } from "../types/cityos";

const CATEGORIES: Array<{ value: IncidentItem["category"]; label: string; targetType: "road" | "zone" | "pipeline" }> = [
  { value: "road_closure", label: "Road Closure", targetType: "road" },
  { value: "traffic_accident", label: "Traffic Accident", targetType: "road" },
  { value: "power_outage", label: "Power Outage", targetType: "zone" },
  { value: "pipeline_failure", label: "Pipeline Failure", targetType: "pipeline" },
  { value: "infrastructure_maintenance", label: "Infrastructure Maintenance", targetType: "road" },
  { value: "high_demand_event", label: "High-Demand Event", targetType: "zone" },
];

export const IncidentCentrePage: React.FC = () => {
  const { city, simState, incidents, createIncident, resolveIncident, deleteIncident } = useCityStore();

  const [category, setCategory] = useState<IncidentItem["category"]>("road_closure");
  const [severity, setSeverity] = useState<IncidentItem["severity"]>("high");
  const [target, setTarget] = useState("R23");
  const [description, setDescription] = useState("Emergency arterial closure for utility repair.");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "resolved">("all");
  const [submitting, setSubmitting] = useState(false);

  const selectedCatMeta = CATEGORIES.find((c) => c.value === category)!;

  const targetOptions = (() => {
    if (!city || !simState) return [];
    if (selectedCatMeta.targetType === "road") {
      return city.roads.map((r) => ({ id: r.id, label: `${r.id}: ${r.name}` }));
    }
    if (selectedCatMeta.targetType === "pipeline") {
      return simState.water.pipelines.map((p) => ({ id: p.id, label: `${p.id}: ${p.name}` }));
    }
    return city.zones.map((z) => ({ id: z.id, label: `${z.id}: ${z.name}` }));
  })();

  const handleCategoryChange = (nextCat: IncidentItem["category"]) => {
    setCategory(nextCat);
    const meta = CATEGORIES.find((c) => c.value === nextCat)!;
    if (meta.targetType === "road") setTarget("R23");
    else if (meta.targetType === "pipeline") setTarget("P04");
    else setTarget("Z-CBD");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const opt = targetOptions.find((o) => o.id === target);
      await createIncident({
        category,
        severity,
        location: opt ? opt.label : target,
        affected_infrastructure: target,
        description,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = incidents.filter((i) => statusFilter === "all" || i.status === statusFilter);

  return (
    <div className="space-y-6" data-testid="incident-centre-page">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Infrastructure Incident Centre</h1>
        <p className="text-xs text-slate-400">
          Every active incident modifies the live simulation graph, grid dispatch, or hydraulic capacities and persists
          to SQLite.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Create Incident Form */}
        <form
          onSubmit={handleSubmit}
          data-testid="incident-create-form"
          className="space-y-3 rounded-xl border border-slate-800 bg-[#0E1626] p-5 lg:col-span-4"
        >
          <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <AlertOctagon className="h-4 w-4 text-orange-400" />
            Inject Simulated Incident
          </div>

          <div>
            <label className="block text-xs text-slate-400">Category</label>
            <select
              value={category}
              onChange={(e) => handleCategoryChange(e.target.value as IncidentItem["category"])}
              data-testid="incident-category-select"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400">Target Infrastructure</label>
            <select
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              data-testid="incident-target-select"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
            >
              {targetOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400">Severity</label>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as IncidentItem["severity"])}
              data-testid="incident-severity-select"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400">Description</label>
            <textarea
              rows={3}
              required
              minLength={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              data-testid="incident-description-input"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            data-testid="btn-create-incident"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-orange-500 disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            {submitting ? "Injecting..." : "Create & Apply Incident"}
          </button>
        </form>

        {/* Incidents List */}
        <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-white">
              Recorded Incidents ({filtered.length})
            </h2>
            <div className="flex gap-1.5 text-xs">
              {(["all", "active", "resolved"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setStatusFilter(f)}
                  className={`rounded-md px-2.5 py-1 capitalize ${
                    statusFilter === f ? "bg-cyan-600 text-white" : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="mt-6 text-center text-xs text-slate-400">
              No incidents match the current filter. Inject an incident on the left to observe live impact.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5" data-testid="incident-list">
              {filtered.map((inc) => (
                <div
                  key={inc.id}
                  data-testid={`incident-row-${inc.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num font-bold text-cyan-300">{inc.id}</span>
                      <span className="font-semibold text-white">
                        {inc.category.replace("_", " ").toUpperCase()}
                      </span>
                      <StatusPill status={inc.severity} />
                      <StatusPill status={inc.status} />
                    </div>
                    <div className="text-slate-300">{inc.description}</div>
                    <div className="text-[11px] text-slate-400">
                      Target: <strong className="text-slate-200">{inc.affected_infrastructure}</strong> ({inc.location})
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {inc.status === "active" && (
                      <button
                        onClick={() => resolveIncident(inc.id)}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-600/80 px-2.5 py-1.5 font-semibold text-white hover:bg-emerald-500"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Resolve
                      </button>
                    )}
                    <button
                      onClick={() => deleteIncident(inc.id)}
                      className="rounded-md border border-slate-700 bg-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                      title="Delete incident"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
