import React from "react";

interface KpiCardProps {
  title: string;
  value: string | number;
  unit?: string;
  subtitle?: string;
  accent?: "cyan" | "emerald" | "amber" | "rose" | "blue";
  icon?: React.ReactNode;
  badge?: string;
}

const ACCENTS: Record<string, string> = {
  cyan: "text-cyan-400 border-cyan-500/20",
  emerald: "text-emerald-400 border-emerald-500/20",
  amber: "text-amber-400 border-amber-500/20",
  rose: "text-rose-400 border-rose-500/20",
  blue: "text-blue-400 border-blue-500/20",
};

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  unit,
  subtitle,
  accent = "cyan",
  icon,
  badge,
}) => {
  return (
    <div className={`rounded-xl border bg-[#0E1626]/90 p-4 shadow-lg backdrop-blur transition-colors hover:border-cyan-500/35 ${ACCENTS[accent]}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-400">{title}</span>
        {icon && <span className="text-slate-400">{icon}</span>}
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="font-mono-num text-2xl font-bold text-slate-100">{value}</span>
        {unit && <span className="text-xs font-medium text-slate-400">{unit}</span>}
        {badge && (
          <span className="ml-auto rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
            {badge}
          </span>
        )}
      </div>
      {subtitle && <p className="mt-1.5 text-xs text-slate-400">{subtitle}</p>}
    </div>
  );
};
