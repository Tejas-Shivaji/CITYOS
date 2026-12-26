import React from "react";
import {
  Activity,
  AlertTriangle,
  Building2,
  Camera,
  Droplets,
  Route,
  Users,
  Zap,
} from "lucide-react";
import { useCityStore } from "../../store/useCityStore";
import type { CameraPresetKey, LayerKey } from "../../types/cityos";

const LAYER_META: Array<{ key: LayerKey; label: string; icon: React.ReactNode }> = [
  { key: "traffic", label: "Traffic", icon: <Activity className="h-3.5 w-3.5" /> },
  { key: "roads", label: "Road Network", icon: <Route className="h-3.5 w-3.5" /> },
  { key: "buildings", label: "Buildings", icon: <Building2 className="h-3.5 w-3.5" /> },
  { key: "electricity", label: "Electricity", icon: <Zap className="h-3.5 w-3.5" /> },
  { key: "water", label: "Water", icon: <Droplets className="h-3.5 w-3.5" /> },
  { key: "incidents", label: "Incidents", icon: <AlertTriangle className="h-3.5 w-3.5" /> },
  { key: "population", label: "Population Density", icon: <Users className="h-3.5 w-3.5" /> },
];

const CAMERA_PRESETS: Array<{ key: CameraPresetKey; label: string }> = [
  { key: "overview", label: "Overview" },
  { key: "cbd", label: "Central CBD" },
  { key: "midtown", label: "Midtown Spine" },
  { key: "utilities", label: "Highland Utilities" },
  { key: "harbor", label: "Harbor Zone" },
  { key: "topdown", label: "Top-Down" },
];

export const LayerToggleBar: React.FC = () => {
  const { layers, toggleLayer, cameraPreset, setCameraPreset } = useCityStore();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0D1526]/90 px-3 py-2 backdrop-blur">
      <div className="flex flex-wrap items-center gap-1.5" data-testid="layer-toggle-bar">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Layers
        </span>
        {LAYER_META.map((l) => {
          const active = layers[l.key];
          return (
            <button
              key={l.key}
              type="button"
              onClick={() => toggleLayer(l.key)}
              data-testid={`layer-toggle-${l.key}`}
              aria-pressed={active}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                active
                  ? "border-cyan-400/50 bg-cyan-950/60 text-cyan-200"
                  : "border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              {l.icon}
              {l.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1" data-testid="camera-preset-bar">
        <Camera className="mr-1 h-3.5 w-3.5 text-slate-400" />
        {CAMERA_PRESETS.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => setCameraPreset(p.key)}
            data-testid={`camera-preset-${p.key}`}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
              cameraPreset === p.key
                ? "bg-blue-600/80 text-white"
                : "bg-slate-900/70 text-slate-400 hover:text-slate-200"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
};
