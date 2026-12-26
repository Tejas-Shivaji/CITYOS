import React from "react";

interface Props {
  status: string;
}

const STYLE_MAP: Record<string, string> = {
  optimal: "border-emerald-500/30 bg-emerald-950/50 text-emerald-300",
  normal: "border-emerald-500/30 bg-emerald-950/50 text-emerald-300",
  operational: "border-emerald-500/30 bg-emerald-950/50 text-emerald-300",
  open: "border-emerald-500/30 bg-emerald-950/50 text-emerald-300",
  running: "border-cyan-500/40 bg-cyan-950/60 text-cyan-300",
  resolved: "border-slate-600/40 bg-slate-800/70 text-slate-300",
  paused: "border-slate-600/40 bg-slate-800/70 text-slate-300",
  strained: "border-amber-500/40 bg-amber-950/50 text-amber-300",
  elevated: "border-amber-500/40 bg-amber-950/50 text-amber-300",
  restricted: "border-amber-500/40 bg-amber-950/50 text-amber-300",
  overloaded: "border-orange-500/40 bg-orange-950/50 text-orange-300",
  degraded: "border-orange-500/40 bg-orange-950/50 text-orange-300",
  active: "border-orange-500/40 bg-orange-950/50 text-orange-300",
  critical: "border-rose-500/40 bg-rose-950/60 text-rose-300",
  closed: "border-rose-500/40 bg-rose-950/60 text-rose-300",
  disrupted: "border-rose-500/40 bg-rose-950/60 text-rose-300",
  deficit: "border-rose-500/40 bg-rose-950/60 text-rose-300",
  outage: "border-rose-500/40 bg-rose-950/60 text-rose-300",
  shortage: "border-rose-500/40 bg-rose-950/60 text-rose-300",
};

export const StatusPill: React.FC<Props> = ({ status }) => {
  const key = status.toLowerCase();
  const cls = STYLE_MAP[key] || "border-slate-600/40 bg-slate-800/60 text-slate-300";
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${cls}`}>
      {status}
    </span>
  );
};
