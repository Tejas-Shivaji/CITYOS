import React, { useState } from "react";
import { Bot, Send, Sparkles } from "lucide-react";
import { cityApi } from "../api/client";
import { useCityStore } from "../store/useCityStore";
import type { AIAnalyzeResponse } from "../types/cityos";

const SAMPLE_QUESTIONS = [
  "Which areas experience the most congestion?",
  "What happens if the central road is closed?",
  "Which zone has the highest electricity demand?",
  "What happens if water supply decreases?",
  "Compare the two scenarios.",
  "Explain the infrastructure risks.",
];

export const AiCityAnalystPage: React.FC = () => {
  const { scenarios } = useCityStore();
  const [question, setQuestion] = useState(SAMPLE_QUESTIONS[0]);
  const [baselineId, setBaselineId] = useState("SCEN-A");
  const [targetId, setTargetId] = useState("SCEN-B");
  const [result, setResult] = useState<AIAnalyzeResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const runAnalysis = async (q: string) => {
    setQuestion(q);
    setLoading(true);
    try {
      const resp = await cityApi.aiAnalyze({
        question: q,
        baseline_scenario_id: baselineId,
        target_scenario_id: targetId,
      });
      setResult(resp);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="ai-analyst-page">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">AI City Analyst</h1>
        <p className="text-xs text-slate-400">
          Reasons strictly over actual simulated telemetry and persisted scenarios. Uses Gemini when configured or
          deterministic urban rule analysis as an offline-safe fallback.
        </p>
      </div>

      {/* Prompt & Scenario Context */}
      <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {SAMPLE_QUESTIONS.map((q) => (
            <button
              key={q}
              onClick={() => runAnalysis(q)}
              className="rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-500/40 hover:text-cyan-200"
            >
              {q}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <select
            value={baselineId}
            onChange={(e) => setBaselineId(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-200"
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                Context Baseline: {s.name}
              </option>
            ))}
          </select>
          <select
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-200"
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                Context Target: {s.name}
              </option>
            ))}
          </select>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runAnalysis(question);
          }}
          className="flex gap-2"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            data-testid="ai-question-input"
            placeholder="Ask CITYOS Analyst about congestion, grid load, water shortages, or scenario impacts..."
            className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs text-slate-100"
          />
          <button
            type="submit"
            disabled={loading}
            data-testid="btn-ai-analyze"
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            {loading ? "Analyzing..." : "Analyze"}
          </button>
        </form>
      </div>

      {/* Structured 4-Section Response */}
      {result && (
        <div className="space-y-4" data-testid="ai-analysis-output">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-500/30 bg-cyan-950/30 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-cyan-200">
              <Bot className="h-4 w-4" />
              <span>
                Source: <strong>{result.source === "gemini" ? "Gemini API" : "Deterministic Fallback"}</strong> (
                {result.model})
              </span>
            </div>
            <span className="text-slate-400">{result.simulated_data_notice}</span>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4">
              <h2 className="font-display text-xs font-bold uppercase tracking-wider text-cyan-300">
                1. Simulation Facts
              </h2>
              <ul className="mt-3 list-disc space-y-2 pl-4 text-xs text-slate-300">
                {result.simulation_facts.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4">
              <h2 className="font-display text-xs font-bold uppercase tracking-wider text-blue-300">
                2. Calculated Indicators
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                {result.calculated_indicators.map((ind, i) => (
                  <div key={i} className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                    <div className="text-slate-400">{ind.name}</div>
                    <div className="mt-1 font-mono-num text-sm font-bold text-white">{ind.value}</div>
                    <div className="text-[10px] uppercase text-cyan-300">{ind.status}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4">
            <h2 className="flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              3. AI-Generated Interpretation
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-200">{result.ai_interpretation}</p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4">
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
              4. Suggested Operational Actions
            </h2>
            <ul className="mt-2.5 space-y-2 text-xs text-slate-200">
              {result.suggested_actions.map((a, i) => (
                <li key={i} className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2">
                  {a}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
