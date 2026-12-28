import {Bengaluru} from "./Bengaluru";
import { useEffect, useState } from "react";
import { useCityStore } from "./store/useCityStore";
import {CityCanvas3D} from "./components/city3d/CityCanvas3D";
import {ObjectInspectorPanel} from "./components/city3d/ObjectInspectorPanel";
import {LayerToggleBar} from "./components/city3d/LayerToggleBar";
import { Layers3, Pause, Play, ArrowUpRight, SkipBack, SkipForward, Aperture, X } from "lucide-react";
import "./replay.css";
import type { SimulationStatePayload } from "./types/cityos";

export function Replay() {
  const [road,setRoad]=useState<string|null>("Mahatma Gandhi Road");
  return road!==null ? <Bengaluru initialRoad={road} onExit={()=>setRoad(null)}/> : <Simulation back={setRoad}/>;
}

function Simulation({back}:{back:(name:string)=>void}) {
  const [frames, setFrames] = useState<SimulationStatePayload[]>([]);
  const [index, select] = useState(0);
  const [playing, play] = useState(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [speed,setSpeed]=useState(1);
  const [failed, fail] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("./replay.json", { signal: controller.signal })
      .then(r => r.json()).then(({city, frames}) => {
        useCityStore.setState({city, simState: frames[0]});
        setFrames(frames);
      }).catch(() => { if (!controller.signal.aborted) fail(true); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!frames.length) return;
    useCityStore.setState({simState: frames[index]});
    if (!playing) return;
    const id = setTimeout(() => select((index + 1) % frames.length), 2000/speed);
    return () => clearTimeout(id);
  }, [frames, index, playing, speed]);

  const {selectedObject,setSelectedObject}=useCityStore();
  const [open,setOpen]=useState(false);

  const f=frames[index];
  if(!f) return <div className="grid h-screen place-items-center">{failed?"Replay unavailable. Refresh to retry.":"Loading Aurelia Metro…"}</div>;
  const metrics = [
    ["Active vehicles",frames.map(v=>v.traffic.active_vehicles),""],
    ["Power demand",frames.map(v=>v.electricity.total_demand_mw),"MW"],
    ["Reservoir",frames.map(v=>v.water.reservoir_level_pct),"%"]
  ] as const;
  function jump(i:number){play(false);select((i+frames.length)%frames.length)}
  return <main className="metro">
    <header><strong><Aperture/> CITY<span>OS</span></strong><button onClick={()=>back("Mahatma Gandhi Road")} className="rounded-lg border border-sky-800 px-3 py-2 text-sky-200">Bengaluru map</button><a href="https://github.com/Tejas-Shivaji/CITYOS">Source <ArrowUpRight size={16}/></a></header>
    <div className="arena">
      <CityCanvas3D onRoad={back} heightClass="viewport"/>
      <div className="location"><small><i/>Simulation replay</small><h1>Aurelia Metro</h1></div>
      <button className="layersBtn" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?<X/>:<Layers3/>} View controls</button>
      {open&&<div className="switches"><LayerToggleBar/></div>}
      {selectedObject?<div className="inspect" key={selectedObject.id}><ObjectInspectorPanel/></div>:<aside>
        <small>Network health</small>
        <div className="score">{f.health.overall_score}<em>/100</em> <b>{f.health.city_status}</b></div>
        {metrics.map(([name,values,unit])=>{
          const min=Math.min(...values), range=Math.max(...values)-min||1;
          const y=(v:number)=>26-23*(v-min)/range;
          return <div className="metric" key={name}><small>{name}</small><div>{+values[index].toFixed(1)} <em>{unit}</em></div>
            <svg viewBox="0 0 96 30"><polyline fill="none" stroke="currentColor" strokeWidth="1.5" points={values.map((v,i)=>[4+i*8,y(v)].join(",")).join(" ")}/><circle cx={4+index*8} cy={y(values[index])} r="3.5" fill="currentColor"/></svg></div>
        })}
      </aside>}
      <div className="hotspots"><small>Intersection queues</small>
        {f.traffic.congested_intersections.slice(0,3).map(n=><button key={n.node_id} onClick={()=>setSelectedObject({type:"intersection",id:n.node_id})}>{n.name}<b>{n.queue_length}</b></button>)}
      </div>
    </div>
    <footer>
      <button aria-label="Previous frame" onClick={()=>jump(index-1)}><SkipBack/></button>
      <button className="run" aria-label={playing?"Pause":"Play"} onClick={()=>play(!playing)}>{playing?<Pause/>:<Play/>}</button>
      <button aria-label="Next frame" onClick={()=>jump(index+1)}><SkipForward/></button>
      <div className="track"><small>Simulation time <b>{f.sim_time_s}s</b></small>
      <input aria-label="Simulation frame" type="range" value={index} onChange={e=>jump(+e.target.value)} min={0} max={frames.length-1}/></div>
      <button aria-label="Playback speed" onClick={()=>setSpeed(speed===2?0.5:speed*2)}>{speed}×</button>
    </footer>
    <details className="mobileQueues"><summary>Intersection queues</summary>
      {f.traffic.congested_intersections.slice(0,3).map(n=><button key={n.node_id} onClick={()=>setSelectedObject({type:"intersection",id:n.node_id})}>{n.name}<b>{n.queue_length}</b></button>)}
    </details>
  </main>
}




