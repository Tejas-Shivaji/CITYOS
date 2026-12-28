import {RoadOptions} from "../../roads";
import React, { useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Box, Map } from "lucide-react";
import { useCityStore } from "../../store/useCityStore";
import { CityScene3D } from "./CityScene3D";
import { TacticalFallbackMap } from "./TacticalFallbackMap";

function detectWebGL(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl2") || canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

export const CityCanvas3D: React.FC<{ heightClass?: string; onRoad?:(name:string)=>void }> = ({ onRoad, heightClass = "h-[520px]" }) => {
  const { city, simState, setSelectedObject } = useCityStore();
  const webglAvailable = useMemo(() => detectWebGL(), []);
  const [orbit,setOrbit] = useState(false);
  const [viewMode, setViewMode] = useState<"3d" | "tactical">(webglAvailable ? "3d" : "tactical");

  if (!city || !simState) {
    return (
      <div className={`flex items-center justify-center rounded-xl border border-slate-800 bg-[#090F1B] ${heightClass}`}>
        <span className="text-xs text-slate-400">Loading Aurelia Metro Digital Twin...</span>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Mode toggle & quick road selector for precision operations */}
      <div className="absolute right-3 top-3 z-20 flex items-center gap-2">
        <select
          aria-label="Quick select road"
          data-testid="quick-select-road"
          defaultValue=""
          onChange={(e) => {
            if(e.target.value.startsWith("blr:")){
              const name=e.target.value.slice(4);
              e.target.value="";
              if(onRoad) onRoad(name);
              else window.location.assign("/bengaluru?road="+encodeURIComponent(name));
              return;
            }
            if (e.target.value) setSelectedObject({ type: "road", id: e.target.value });
          }}
          className="rounded-lg border border-slate-700 bg-[#0B1220]/90 px-2 py-1 text-[11px] text-slate-200 backdrop-blur"
        >
          <option value="" disabled>
            Inspect Road...
          </option>
          <RoadOptions/>
          <optgroup label="Aurelia Metro · simulated roads">
          {city.roads.map((r) => (
            <option key={r.id} value={r.id}>
              {r.id} — {r.name} ({simState.roads_status[r.id]?.status || r.status})
            </option>
          ))}
        </optgroup></select>

        {import.meta.env.MODE === "replay" && viewMode === "3d" &&
          <button className="orbit" aria-pressed={orbit} onClick={()=>setOrbit(!orbit)}>{orbit?"Stop orbit":"Orbit"}</button>}
        {webglAvailable && (
          <button
            type="button"
            onClick={() => setViewMode(viewMode === "3d" ? "tactical" : "3d")}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0B1220]/90 px-2.5 py-1 text-[11px] font-medium text-slate-200 backdrop-blur hover:border-cyan-500/40"
          >
            {viewMode === "3d" ? <Map className="h-3.5 w-3.5" /> : <Box className="h-3.5 w-3.5" />}
            {viewMode === "3d" ? "2D Map" : "3D Twin"}
          </button>
        )}
      </div>

      {viewMode === "3d" && webglAvailable ? (
        <div
          data-testid="city-3d-canvas"
          className={`w-full overflow-hidden rounded-xl border border-slate-800 bg-[#060A12] ${heightClass}`}
        >
          <Canvas shadows camera={{ position: [215, 175, 225], fov: 46, near: 1, far: 1200 }}>
            <CityScene3D orbit={orbit} />
          </Canvas>
        </div>
      ) : (
        <TacticalFallbackMap heightClass={heightClass} />
      )}
    </div>
  );
};

