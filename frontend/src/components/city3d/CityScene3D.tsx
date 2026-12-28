import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html, Line, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useCityStore } from "../../store/useCityStore";
import type { CameraPresetKey } from "../../types/cityos";

// Use world coordinates so windows keep a consistent scale across towers.
function facade(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = "varying vec3 facadePos;\n" + shader.vertexShader.replace(
    "#include <begin_vertex>", "#include <begin_vertex>\nfacadePos = (modelMatrix * vec4(position,1.)).xyz;"
  );
  shader.fragmentShader = "varying vec3 facadePos;\n" + shader.fragmentShader.replace(
    "#include <emissivemap_fragment>", `
    #include <emissivemap_fragment>
    vec2 grid = vec2((facadePos.x + facadePos.z)/2.1, facadePos.y/2.8);
    vec2 pane = abs(fract(grid) - .5);
    float light = fract(sin(dot(floor(grid),vec2(13.11,71.27))) * 1341.18);
    float mask = (1.-smoothstep(.21,.33,pane.x))*(1.-smoothstep(.16,.26,pane.y));
    float wall = 1.-step(.1,abs(normalize(cross(dFdx(facadePos),dFdy(facadePos))).y));
    totalEmissiveRadiance += wall*mask*mix(vec3(.05,.32,.6),vec3(.98,.74,.32),step(.92,light))*(.09+step(.59,light)*.86);
    `
  );
}

const PRESET_VIEWS: Record<CameraPresetKey, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [215, 175, 225], target: [10, 0, 0] },
  cbd: { pos: [70, 75, 95], target: [0, 8, 0] },
  midtown: { pos: [60, 58, 70], target: [0, 0, 0] },
  utilities: { pos: [-75, 85, -35], target: [-135, 0, -95] },
  harbor: { pos: [245, 95, 195], target: [155, 0, 105] },
  topdown: { pos: [0, 340, 12], target: [0, 0, 0] },
};

const CameraRig: React.FC<{ preset: CameraPresetKey; orbit:boolean }> = ({ preset, orbit }) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3(...PRESET_VIEWS.overview.pos));
  const desiredTarget = useRef(new THREE.Vector3(...PRESET_VIEWS.overview.target));
  const animating = useRef(false);

  useEffect(() => {
    const view = PRESET_VIEWS[preset] || PRESET_VIEWS.overview;
    desiredPos.current.set(...view.pos);
    desiredTarget.current.set(...view.target);
    animating.current = true;
  }, [preset]);

  useFrame((_, delta) => {
    if (!animating.current || !controlsRef.current) return;
    const t = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : Math.min(1, delta * 4.5);
    camera.position.lerp(desiredPos.current, t);
    controlsRef.current.target.lerp(desiredTarget.current, t);
    controlsRef.current.update();
    if (camera.position.distanceTo(desiredPos.current) < 0.8) {
      animating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      autoRotate={orbit}
      autoRotateSpeed={0.42}
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2.08}
      minDistance={35}
      maxDistance={460}
      onStart={() => {
        animating.current = false;
      }}
    />
  );
};

export const CityScene3D: React.FC<{orbit?: boolean}> = ({orbit=false}) => {
  const { city, simState, layers, cameraPreset, selectedObject, setSelectedObject } = useCityStore();
  const [hovered, setHovered] = useState<{ label: string; pos: [number, number, number] } | null>(null);

  const zoneElecMap = useMemo(() => {
    const m: Record<string, { status: string; adequacy: number }> = {};
    simState?.electricity.zone_breakdown.forEach((z) => {
      m[z.zone_id] = { status: z.status, adequacy: z.supply_adequacy_pct };
    });
    return m;
  }, [simState?.electricity.zone_breakdown]);

  if (!city || !simState) return null;

  const zoneColors: Record<string, string> = {
    commercial: "#15324c",
    residential: "#162a47",
    industrial: "#2f2416",
    public_infrastructure: "#12352c",
    green_space: "#133a27",
  };

  const buildingColors: Record<string, string> = {
    commercial: "#263c57",
    residential: "#1e324d",
    industrial: "#3a3026",
    public_infrastructure: "#1d423a",
    green_space: "#1e4b36",
  };

  return (
    <>
      <color attach="background" args={["#060A12"]} />
      <fog attach="fog" args={["#060A12", 260, 620]} />
      <ambientLight intensity={0.65} />
      <directionalLight position={[140, 220, 120]} intensity={1.35} color="#dbeafe" castShadow />
      <directionalLight position={[-160, 110, -130]} intensity={0.45} color="#38bdf8" />

      <CameraRig preset={cameraPreset} orbit={orbit} />

      {/* Ground Base & Tactical Grid */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[10, -0.35, 0]} receiveShadow>
        <planeGeometry args={[560, 420]} />
        <meshStandardMaterial color="#090f1b" roughness={0.92} metalness={0.1} />
      </mesh>
      <gridHelper args={[520, 26, "#16263f", "#0e1726"]} position={[10, -0.25, 0]} />

      {/* Emerald Riverfront Water Channel */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[45, -0.18, 55]}>
        <planeGeometry args={[54, 46]} />
        <meshStandardMaterial color="#0c4a6e" emissive="#0369a1" emissiveIntensity={0.25} roughness={0.2} />
      </mesh>

      {/* City Zones */}
      {city.zones.map((z) => {
        const isSel = selectedObject?.type === "zone" && selectedObject.id === z.id;
        const popHeight = Math.max(2, (z.configuration.population_density / 12000) * 28);
        return (
          <group key={z.id}>
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[z.coordinates.x, -0.12, z.coordinates.z]}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedObject({ type: "zone", id: z.id });
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHovered({ label: `${z.name} (${z.id})`, pos: [z.coordinates.x, 8, z.coordinates.z] });
              }}
              onPointerOut={() => setHovered(null)}
            >
              <planeGeometry args={[z.coordinates.width, z.coordinates.depth]} />
              <meshStandardMaterial
                color={isSel ? "#0891b2" : zoneColors[z.zone_type] || "#152033"}
                transparent
                opacity={isSel ? 0.52 : 0.34}
              />
            </mesh>

            {/* Population Density Volumetric Overlay */}
            {layers.population && (
              <mesh position={[z.coordinates.x, popHeight / 2, z.coordinates.z]}>
                <boxGeometry args={[z.coordinates.width * 0.72, popHeight, z.coordinates.depth * 0.72]} />
                <meshStandardMaterial
                  color="#22d3ee"
                  emissive="#0ea5e9"
                  emissiveIntensity={0.35}
                  transparent
                  opacity={0.22}
                  depthWrite={false}
                />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Roads & Intersections */}
      {layers.roads && (
        <group>
          {city.roads.map((r) => {
            const liveRoad = simState.roads_status[r.id] || r;
            const [[x1, z1], [x2, z2]] = r.coordinates;
            const dx = x2 - x1;
            const dz = z2 - z1;
            const len = Math.hypot(dx, dz);
            const angle = Math.atan2(dx, dz);
            const mx = (x1 + x2) / 2;
            const mz = (z1 + z2) / 2;
            const util = simState.traffic.road_metrics[r.id]?.utilization_pct ?? 0;
            const isSel = selectedObject?.type === "road" && selectedObject.id === r.id;

            let stripeColor = "#10b981";
            if (liveRoad.status === "closed") stripeColor = "#ef4444";
            else if (liveRoad.status === "restricted") stripeColor = "#f59e0b";
            else if (util > 85) stripeColor = "#f97316";
            else if (util > 55) stripeColor = "#eab308";
            else stripeColor = "#22d3ee";

            return (
              <group key={r.id} position={[mx, 0.04, mz]} rotation={[0, angle, 0]}>
                {/* Road Asphalt Deck */}
                <mesh
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedObject({ type: "road", id: r.id });
                  }}
                  onPointerOver={(e) => {
                    e.stopPropagation();
                    setHovered({
                      label: `${r.id}: ${r.name} (${liveRoad.status.toUpperCase()} • ${util}% util)`,
                      pos: [mx, 6, mz],
                    });
                  }}
                  onPointerOut={() => setHovered(null)}
                >
                  <boxGeometry args={[r.lanes * 2.5 + 1.5, 0.16, len]} />
                  <meshStandardMaterial
                    color={isSel ? "#1e3a5f" : "#111827"}
                    emissive={isSel ? "#0284c7" : "#000000"}
                    emissiveIntensity={isSel ? 0.45 : 0}
                  />
                </mesh>

                {/* Center Telemetry Congestion Line */}
                <mesh position={[0, 0.12, 0]}>
                  <boxGeometry args={[0.9, 0.08, Math.max(1, len - 4)]} />
                  <meshStandardMaterial
                    color={stripeColor}
                    emissive={stripeColor}
                    emissiveIntensity={liveRoad.status === "closed" ? 1.1 : 0.65}
                  />
                </mesh>

                {/* Closed Road Hazard Barricade */}
                {liveRoad.status === "closed" && (
                  <mesh position={[0, 1.8, 0]}>
                    <boxGeometry args={[r.lanes * 3.0, 3.2, 3.5]} />
                    <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={1.0} />
                  </mesh>
                )}
              </group>
            );
          })}

          {/* Intersection Nodes */}
          {city.nodes.map((n) => {
            const isSel = selectedObject?.type === "intersection" && selectedObject.id === n.id;
            return (
              <mesh
                key={n.id}
                position={[n.x, 0.14, n.z]}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedObject({ type: "intersection", id: n.id });
                }}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  setHovered({ label: `${n.id}: ${n.name}`, pos: [n.x, 5, n.z] });
                }}
                onPointerOut={() => setHovered(null)}
              >
                <cylinderGeometry args={[isSel ? 5.6 : 4.2, isSel ? 5.6 : 4.2, 0.25, 16]} />
                <meshStandardMaterial color={isSel ? "#22d3ee" : "#1e293b"} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* Procedural City Buildings */}
      {layers.buildings && (
        <group>
          {city.buildings.map((b) => {
            const isSel = selectedObject?.type === "building" && selectedObject.id === b.id;
            const zPower = zoneElecMap[b.zone_id];
            const blackout = zPower && (zPower.status === "outage" || zPower.adequacy < 45);
            return (
              <group key={b.id} position={[b.x, b.height / 2, b.z]}>
                <mesh
                  castShadow
                  receiveShadow
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedObject({ type: "building", id: b.id });
                  }}
                  onPointerOver={(e) => {
                    e.stopPropagation();
                    setHovered({ label: `${b.name} (${b.floors}F • ${b.zone_id})`, pos: [b.x, b.height + 4, b.z] });
                  }}
                  onPointerOut={() => setHovered(null)}
                >
                  <boxGeometry args={[b.width, b.height, b.depth]} />
                  <meshStandardMaterial
                    {...(!blackout ? {onBeforeCompile: facade} : {})}
                    color={isSel ? "#38bdf8" : buildingColors[b.building_type] || "#24344d"}
                    roughness={0.45}
                    metalness={0.35}
                    emissive={blackout ? "#451a03" : b.is_landmark ? "#0c4a6e" : "#071426"}
                    emissiveIntensity={blackout ? 0.35 : 0.5}
                  />
                </mesh>
                {/* Rooftop Accent Cap */}
                <mesh position={[0, b.height / 2 + 0.35, 0]}>
                  <boxGeometry args={[b.width * 0.8, 0.5, b.depth * 0.8]} />
                  <meshStandardMaterial
                    color={blackout ? "#f97316" : b.is_landmark ? "#22d3ee" : "#3b82f6"}
                    emissive={blackout ? "#ea580c" : b.is_landmark ? "#06b6d4" : "#1d4ed8"}
                    emissiveIntensity={blackout ? 0.7 : 0.18}
                  />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {/* Dynamic Traffic Vehicles */}
      {layers.traffic && (
        <group>
          {simState.vehicles.map((v) => {
            const isHeavy = v.vehicle_type === "bus" || v.vehicle_type === "freight";
            const color = v.stranded
              ? "#ef4444"
              : v.rerouted
              ? "#c084fc"
              : v.queued
              ? "#f59e0b"
              : v.vehicle_type === "emergency"
              ? "#ffffff"
              : isHeavy
              ? "#60a5fa"
              : "#22d3ee";
            return (
              <mesh
                key={v.id}
                position={[v.x, 1.1, v.z]}
                rotation={[0, v.heading_rad, 0]}
              >
                <boxGeometry args={[isHeavy ? 2.4 : 1.7, isHeavy ? 1.8 : 1.2, isHeavy ? 4.8 : 3.2]} />
                <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.65} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* Electricity Grid Layer */}
      {layers.electricity && (
        <group>
          {simState.electricity.generators.map((g) => (
            <group key={g.id} position={[g.x, 8, g.z]}>
              <mesh>
                <cylinderGeometry args={[3.5, 4.5, 16, 8]} />
                <meshStandardMaterial color="#3b82f6" emissive="#2563eb" emissiveIntensity={0.6} />
              </mesh>
              <Html position={[0, 12, 0]} center distanceFactor={240}>
                <div className="whitespace-nowrap rounded bg-blue-950/90 px-2 py-0.5 text-[10px] font-semibold text-blue-200 border border-blue-400/40">
                  {g.id}: {g.available_mw} MW
                </div>
              </Html>
            </group>
          ))}
          {simState.electricity.feeders.map((f) => {
            const gen = simState.electricity.generators.find((g) => g.id === f.from_id);
            const zone = city.zones.find((z) => z.id === f.to_zone);
            if (!gen || !zone) return null;
            return (
              <Line
                key={f.id}
                points={[
                  [gen.x, 15, gen.z],
                  [(gen.x + zone.coordinates.x) / 2, 26, (gen.z + zone.coordinates.z) / 2],
                  [zone.coordinates.x, 12, zone.coordinates.z],
                ]}
                color={f.status === "normal" ? "#60a5fa" : "#f97316"}
                lineWidth={2}
                dashed={f.status !== "normal"}
              />
            );
          })}
        </group>
      )}

      {/* Water Distribution Layer */}
      {layers.water && (
        <group>
          {simState.water.reservoirs.map((res) => {
            const fillH = Math.max(1.5, (res.level_pct / 100) * 14);
            return (
              <group key={res.id} position={[res.x, 0, res.z]}>
                <mesh position={[0, 7, 0]}>
                  <cylinderGeometry args={[6, 6, 14, 20]} />
                  <meshStandardMaterial color="#0f172a" transparent opacity={0.45} wireframe />
                </mesh>
                <mesh position={[0, fillH / 2, 0]}>
                  <cylinderGeometry args={[5.4, 5.4, fillH, 20]} />
                  <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.45} />
                </mesh>
                <Html position={[0, 17, 0]} center distanceFactor={240}>
                  <div className="whitespace-nowrap rounded bg-emerald-950/90 px-2 py-0.5 text-[10px] font-semibold text-emerald-200 border border-emerald-400/40">
                    {res.id}: {res.level_pct}%
                  </div>
                </Html>
              </group>
            );
          })}
          {simState.water.pipelines.map((p) => {
            const getPos = (id: string): [number, number, number] => {
              const r = simState.water.reservoirs.find((x) => x.id === id);
              if (r) return [r.x, 4, r.z];
              const z = city.zones.find((x) => x.id === id);
              return z ? [z.coordinates.x, 4, z.coordinates.z] : [0, 4, 0];
            };
            return (
              <Line
                key={p.id}
                points={[getPos(p.from_node), getPos(p.to_node)]}
                color={p.status === "disrupted" ? "#ef4444" : "#34d399"}
                lineWidth={2.2}
                dashed={p.status === "disrupted"}
              />
            );
          })}
        </group>
      )}

      {/* Incident Beacons */}
      {layers.incidents &&
        simState.active_incidents.map((inc) => {
          const road = city.roads.find((r) => r.id === inc.affected_infrastructure);
          const zone = city.zones.find((z) => z.id === inc.affected_infrastructure);
          const x = road ? (road.coordinates[0][0] + road.coordinates[1][0]) / 2 : zone?.coordinates.x ?? 0;
          const z = road ? (road.coordinates[0][1] + road.coordinates[1][1]) / 2 : zone?.coordinates.z ?? 0;
          return (
            <group
              key={inc.id}
              position={[x, 12, z]}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedObject({ type: "incident", id: inc.id });
              }}
            >
              <mesh>
                <octahedronGeometry args={[4, 0]} />
                <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={1.2} />
              </mesh>
              <mesh position={[0, -6, 0]}>
                <cylinderGeometry args={[0.35, 0.35, 12, 8]} />
                <meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={0.8} />
              </mesh>
            </group>
          );
        })}

      {/* Hover Tooltip */}
      {hovered && (
        <Html position={hovered.pos} center distanceFactor={230}>
          <div className="pointer-events-none whitespace-nowrap rounded-lg border border-cyan-500/40 bg-[#0A111E]/95 px-2.5 py-1 text-xs font-medium text-cyan-200 shadow-xl">
            {hovered.label}
          </div>
        </Html>
      )}
    </>
  );
};


