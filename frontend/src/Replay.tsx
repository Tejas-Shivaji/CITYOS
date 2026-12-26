import { useEffect, useState } from "react";
import { useCityStore } from "./store/useCityStore";
import { InteractiveMapPage } from "./pages/InteractiveMapPage";
import type { SimulationStatePayload } from "./types/cityos";

export function Replay() {
  const [frames, setFrames] = useState<SimulationStatePayload[]>([]);
  const [index, select] = useState(0);
  const [playing, play] = useState(true);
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
    const id = setTimeout(() => select((index + 1) % frames.length), 2000);
    return () => clearTimeout(id);
  }, [frames, index, playing]);
  return <main className="mx-auto max-w-[1600px] p-4 md:p-8">
    <header className="mb-6 flex flex-wrap items-center gap-4 border-b border-slate-800 pb-4">
      <strong className="text-xl tracking-widest text-cyan-300">CITYOS</strong>
      <span>Simulation replay</span>
      {!!frames.length && <>
        <button className="rounded border border-cyan-700 px-4 py-1" onClick={() => play(!playing)}>{playing ? "Pause" : "Play"}</button>
        <input type="range" aria-label="Simulation frame" min={0} max={frames.length-1} value={index}
          onChange={e => { play(false); select(+e.target.value); }} />
        <span>{frames[index].sim_time_s}s</span>
      </>}
      <a className="ml-auto text-cyan-300" href="https://github.com/Tejas-Shivaji/CITYOS">Full project ↗</a>
    </header>
    {failed ? "Replay unavailable. Please refresh." : frames.length ? <InteractiveMapPage /> : "Loading city…"}
  </main>;
}
