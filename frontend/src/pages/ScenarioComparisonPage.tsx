import React, { useEffect, useState } from "react";
import {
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
import { GitCompare } from "lucide-react";
import { useCityStore } from "../store/useCityStore";

export const ScenarioComparisonPage: React.FC = () => {
  const { scenarios, scenarioComparison, compareScenarios } = useCityStore();
  const [baselineId, setBaselineId] = useState("SCEN-A");
  const [targetId, setTargetId] = useState("SCEN-B");
  const [loading, setLoading] = useState(false);

  const handleCompare = async () => {
    setLoading(true);
    try {
      await compareScenarios(baselineId, targetId);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (scenarios.length >= 2 && !scenarioComparison) {
      void handleCompare();
    }
  }, [scenarios.length]);

  return (
    <div className="space-y-6" data-testid="scenario-comparison-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Scenario Comparison Studio</h1>
          <p className="text-xs text-slate-400">
            Quantitative before-and-after impact analysis using persisted deterministic simulation runs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={baselineId}
            onChange={(e) => setBaselineId(e.target.value)}
            data-testid="compare-baseline-select"
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                Baseline: {s.name}
              </option>
            ))}
          </select>

          <select
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            data-testid="compare-target-select"
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                Modified: {s.name}
              </option>
            ))}
          </select>

          <button
            onClick={handleCompare}
            disabled={loading}
            data-testid="btn-compare-scenarios"
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
          >
            <GitCompare className="h-3.5 w-3.5" />
            {loading ? "Comparing..." : "Compare"}
          </button>
        </div>
      </div>

      {scenarioComparison && (
        <div className="space-y-6" data-testid="scenario-comparison-results">
          {/* Metric Delta Scorecards */}
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {scenarioComparison.comparisons.slice(0, 5).map((c) => (
              <div key={c.metric} className="rounded-xl border border-slate-800 bg-[#0E1626] p-4 text-xs">
                <div className="text-slate-400">{c.label}</div>
                <div className="mt-1.5 font-mono-num text-lg font-bold text-white">
                  {c.baseline} → {c.target} <span className="text-xs font-normal text-slate-400">{c.unit}</span>
                </div>
                <div
                  className={`mt-1 font-mono-num text-xs font-semibold ${
                    c.delta === 0 ? "text-slate-400" : c.delta > 0 ? "text-amber-300" : "text-emerald-300"
                  }`}
                >
                  {c.delta >= 0 ? "+" : ""}
                  {c.delta} ({c.pct_change >= 0 ? "+" : ""}
                  {c.pct_change}%)
                </div>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4">
              <h2 className="font-display text-sm font-bold text-white">Congestion Index Over Simulation Steps</h2>
              <div className="mt-3 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={scenarioComparison.time_series}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="sim_time_s" stroke="#94a3b8" fontSize={11} unit="s" />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: 12 }} />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="baseline_congestion"
                      name={scenarioComparison.baseline.name}
                      stroke="#3b82f6"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="target_congestion"
                      name={scenarioComparison.target.name}
                      stroke="#22d3ee"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4">
              <h2 className="font-display text-sm font-bold text-white">Before vs After Key Indicators</h2>
              <div className="mt-3 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scenarioComparison.comparisons.slice(0, 6)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="label" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: 12 }} />
                    <Legend />
                    <Bar dataKey="baseline" name="Baseline" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="target" name="Modified" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Full Engineering Delta Table */}
          <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4">
            <h2 className="font-display text-sm font-bold text-white">Full Metric Delta Breakdown</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Indicator</th>
                    <th className="py-2 pr-3">Baseline</th>
                    <th className="py-2 pr-3">Modified</th>
                    <th className="py-2 pr-3">Absolute Delta</th>
                    <th className="py-2">Impact %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {scenarioComparison.comparisons.map((c) => (
                    <tr key={c.metric}>
                      <td className="py-2 pr-3 font-medium text-slate-200">{c.label}</td>
                      <td className="py-2 pr-3 font-mono-num">{c.baseline} {c.unit}</td>
                      <td className="py-2 pr-3 font-mono-num text-cyan-300">{c.target} {c.unit}</td>
                      <td className="py-2 pr-3 font-mono-num">{c.delta >= 0 ? "+" : ""}{c.delta} {c.unit}</td>
                      <td className="py-2 font-mono-num font-semibold text-amber-300">
                        {c.pct_change >= 0 ? "+" : ""}{c.pct_change}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
