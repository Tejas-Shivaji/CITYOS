import React, { useState } from "react";
import { useCityStore } from "../../store/useCityStore";

/**
 * Interactive SVG 2.5D Tactical City Map.
 * Serves automatically when WebGL is unavailable (e.g. headless/test environments)
 * or when users toggle Tactical 2D view, supporting all 7 layers & click selection.
 */
export const TacticalFallbackMap: React.FC<{ heightClass?: string }> = ({ heightClass = "h-[520px]" }) => {
  const { city, simState, layers, selectedObject, setSelectedObject } = useCityStore();
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  if (!city || !simState) return null;

  const zoneColors: Record<string, string> = {
    commercial: "rgba(34, 211, 238, 0.12)",
    residential: "rgba(59, 130, 246, 0.12)",
    industrial: "rgba(245, 158, 11, 0.12)",
    public_infrastructure: "rgba(16, 185, 129, 0.14)",
    green_space: "rgba(34, 197, 94, 0.16)",
  };

  const roadColor = (rid: string, status: string) => {
    if (status === "closed") return "#ef4444";
    if (status === "restricted") return "#f59e0b";
    const util = simState.traffic.road_metrics[rid]?.utilization_pct ?? 0;
    if (util > 85) return "#f97316";
    if (util > 55) return "#eab308";
    return "#22d3ee";
  };

  return (
    <div
      data-testid="tactical-city-viewport"
      className={`relative w-full overflow-hidden rounded-xl border border-slate-800 bg-[#080E1A] ${heightClass}`}
    >
      {hoveredLabel && (
        <div className="pointer-events-none absolute left-3 top-3 z-20 rounded-md border border-cyan-500/30 bg-[#0B1220]/95 px-2.5 py-1 text-xs text-cyan-200 shadow">
          {hoveredLabel}
        </div>
      )}

      <svg viewBox="-210 -170 470 340" className="h-full w-full select-none">
        {/* Background grid */}
        <defs>
          <pattern id="cityGrid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(148,163,184,0.06)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect x="-210" y="-170" width="470" height="340" fill="url(#cityGrid)" />

        {/* Zones */}
        {city.zones.map((z) => {
          const isSel = selectedObject?.type === "zone" && selectedObject.id === z.id;
          const popAlpha = layers.population
            ? Math.min(0.45, 0.12 + (z.configuration.population_density / 12000) * 0.35)
            : null;
          return (
            <g
              key={z.id}
              onClick={() => setSelectedObject({ type: "zone", id: z.id })}
              onMouseEnter={() => setHoveredLabel(`${z.name} (${z.id})`)}
              onMouseLeave={() => setHoveredLabel(null)}
              className="cursor-pointer"
            >
              <rect
                x={z.coordinates.x - z.coordinates.width / 2}
                y={z.coordinates.z - z.coordinates.depth / 2}
                width={z.coordinates.width}
                height={z.coordinates.depth}
                rx={4}
                fill={
                  popAlpha !== null
                    ? `rgba(34, 211, 238, ${popAlpha})`
                    : zoneColors[z.zone_type] || "rgba(30,41,59,0.2)"
                }
                stroke={isSel ? "#22d3ee" : "rgba(148,163,184,0.18)"}
                strokeWidth={isSel ? 1.8 : 0.7}
              />
              <text
                x={z.coordinates.x}
                y={z.coordinates.z - z.coordinates.depth / 2 + 10}
                textAnchor="middle"
                fill="rgba(203,213,225,0.65)"
                fontSize="6"
                fontWeight="600"
              >
                {z.id}
                {layers.population ? ` • ${z.configuration.population_density}/km²` : ""}
              </text>
            </g>
          );
        })}

        {/* Buildings */}
        {layers.buildings &&
          city.buildings.map((b) => {
            const isSel = selectedObject?.type === "building" && selectedObject.id === b.id;
            return (
              <rect
                key={b.id}
                x={b.x - b.width / 2}
                y={b.z - b.depth / 2}
                width={b.width}
                height={b.depth}
                rx={1.5}
                fill={b.is_landmark ? "#38bdf8" : "#1e293b"}
                fillOpacity={b.is_landmark ? 0.55 : 0.75}
                stroke={isSel ? "#ffffff" : "#475569"}
                strokeWidth={isSel ? 1.4 : 0.5}
                className="cursor-pointer"
                onClick={() => setSelectedObject({ type: "building", id: b.id })}
                onMouseEnter={() => setHoveredLabel(`${b.name} (${b.floors}F)`)}
                onMouseLeave={() => setHoveredLabel(null)}
              />
            );
          })}

        {/* Roads */}
        {layers.roads &&
          city.roads.map((r) => {
            const liveRoad = simState.roads_status[r.id] || r;
            const [[x1, z1], [x2, z2]] = r.coordinates;
            const isSel = selectedObject?.type === "road" && selectedObject.id === r.id;
            const color = roadColor(r.id, liveRoad.status);
            return (
              <g
                key={r.id}
                data-testid={`map-road-${r.id}`}
                onClick={() => setSelectedObject({ type: "road", id: r.id })}
                onMouseEnter={() =>
                  setHoveredLabel(
                    `${r.id}: ${r.name} (${liveRoad.status.toUpperCase()} • ${
                      simState.traffic.road_metrics[r.id]?.utilization_pct ?? 0
                    }% util)`
                  )
                }
                onMouseLeave={() => setHoveredLabel(null)}
                className="cursor-pointer"
              >
                <line
                  x1={x1}
                  y1={z1}
                  x2={x2}
                  y2={z2}
                  stroke={color}
                  strokeWidth={isSel ? 5.2 : r.lanes + 1.5}
                  strokeDasharray={liveRoad.status === "closed" ? "4 3" : undefined}
                  strokeLinecap="round"
                  opacity={0.9}
                />
              </g>
            );
          })}

        {/* Electricity Feeders */}
        {layers.electricity &&
          simState.electricity.feeders.map((f) => {
            const gen = simState.electricity.generators.find((g) => g.id === f.from_id);
            const zone = city.zones.find((z) => z.id === f.to_zone);
            if (!gen || !zone) return null;
            return (
              <line
                key={f.id}
                x1={gen.x}
                y1={gen.z}
                x2={zone.coordinates.x}
                y2={zone.coordinates.z}
                stroke={f.status === "normal" ? "#60a5fa" : "#f97316"}
                strokeWidth={1.6}
                strokeDasharray="3 2"
              />
            );
          })}

        {/* Water Pipelines */}
        {layers.water &&
          simState.water.pipelines.map((p) => {
            const getCoord = (id: string) => {
              const res = simState.water.reservoirs.find((r) => r.id === id);
              if (res) return [res.x, res.z];
              const z = city.zones.find((zn) => zn.id === id);
              return z ? [z.coordinates.x, z.coordinates.z] : [0, 0];
            };
            const [x1, z1] = getCoord(p.from_node);
            const [x2, z2] = getCoord(p.to_node);
            return (
              <line
                key={p.id}
                x1={x1}
                y1={z1}
                x2={x2}
                y2={z2}
                stroke={p.status === "disrupted" ? "#ef4444" : "#34d399"}
                strokeWidth={2}
                strokeDasharray={p.status === "disrupted" ? "2 2" : undefined}
              />
            );
          })}

        {/* Traffic Vehicles */}
        {layers.traffic &&
          simState.vehicles.map((v) => (
            <circle
              key={v.id}
              cx={v.x}
              cy={v.z}
              r={v.vehicle_type === "bus" || v.vehicle_type === "freight" ? 2.2 : 1.5}
              fill={
                v.stranded
                  ? "#ef4444"
                  : v.rerouted
                  ? "#c084fc"
                  : v.queued
                  ? "#f59e0b"
                  : "#38bdf8"
              }
            />
          ))}

        {/* Incident Markers */}
        {layers.incidents &&
          simState.active_incidents.map((inc) => {
            const road = city.roads.find((r) => r.id === inc.affected_infrastructure);
            const zone = city.zones.find((z) => z.id === inc.affected_infrastructure);
            const x = road ? (road.coordinates[0][0] + road.coordinates[1][0]) / 2 : zone?.coordinates.x ?? 0;
            const z = road ? (road.coordinates[0][1] + road.coordinates[1][1]) / 2 : zone?.coordinates.z ?? 0;
            return (
              <g
                key={inc.id}
                onClick={() => setSelectedObject({ type: "incident", id: inc.id })}
                className="cursor-pointer"
              >
                <circle cx={x} cy={z} r={6} fill="rgba(249,115,22,0.35)" stroke="#fb923c" strokeWidth={1.5} />
                <text x={x} y={z + 2} textAnchor="middle" fill="#fff" fontSize="6" fontWeight="bold">
                  !
                </text>
              </g>
            );
          })}
      </svg>
    </div>
  );
};
