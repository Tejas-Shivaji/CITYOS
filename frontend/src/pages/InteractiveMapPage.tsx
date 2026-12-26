import React from "react";
import { useCityStore } from "../store/useCityStore";
import { CityCanvas3D } from "../components/city3d/CityCanvas3D";
import { LayerToggleBar } from "../components/city3d/LayerToggleBar";
import { ObjectInspectorPanel } from "../components/city3d/ObjectInspectorPanel";

export const InteractiveMapPage: React.FC = () => {
  const { city, simState, setSelectedObject } = useCityStore();

  return (
    <div className="space-y-4" data-testid="interactive-map-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Interactive 3D City Twin</h1>
          <p className="text-xs text-slate-400">
            Click any road, building, intersection, zone, or incident marker to inspect live simulated telemetry.
          </p>
        </div>
        {city && (
          <div className="flex flex-wrap gap-1.5">
            {city.zones.slice(0, 4).map((z) => (
              <button
                key={z.id}
                onClick={() => setSelectedObject({ type: "zone", id: z.id })}
                className="rounded-md border border-slate-800 bg-[#0E1626] px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-500/40"
              >
                {z.id}
              </button>
            ))}
          </div>
        )}
      </div>

      <LayerToggleBar />

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8 xl:col-span-9">
          <CityCanvas3D heightClass="h-[620px]" />
        </div>
        <div className="space-y-4 lg:col-span-4 xl:col-span-3">
          <ObjectInspectorPanel />
          {simState && (
            <div className="rounded-xl border border-slate-800 bg-[#0E1626] p-4 text-xs">
              <div className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                Top Congested Intersections
              </div>
              <div className="mt-2.5 space-y-2">
                {simState.traffic.congested_intersections.slice(0, 5).map((node) => (
                  <button
                    key={node.node_id}
                    onClick={() => setSelectedObject({ type: "intersection", id: node.node_id })}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-2 text-left hover:border-cyan-500/40"
                  >
                    <div>
                      <div className="font-semibold text-slate-200">{node.node_id}: {node.name}</div>
                      <div className="text-[11px] text-slate-400">Util {node.inbound_utilization_pct}%</div>
                    </div>
                    <span className="font-mono-num font-bold text-amber-300">Q:{node.queue_length}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
