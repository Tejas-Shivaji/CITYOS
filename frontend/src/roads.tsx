import {memo} from "react";
import raw from "./bengaluru-roads.json";
import type {LatLngTuple} from "leaflet";

// OpenStreetMap contributors, ODbL 1.0. See README for coverage.
export const roads = raw as unknown as Record<string,LatLngTuple[][]>;
const priority=["Mahatma Gandhi Road","Brigade Road","Church Street","Commercial Street","Outer Ring Road","Hosur Road","Bannerghatta Road","Whitefield Main Road","Mysore Road","Richmond Road","HAL Old Airport Road","Sarjapur Road","Bellary Road","Old Madras Road"];
export const names=[...new Set([...priority.filter(n=>roads[n]),...Object.keys(roads).sort((a,b)=>a.localeCompare(b,"en",{numeric:true}))])];
export const display=(n:string)=>n==="Mahatma Gandhi Road"?"MG Road (Mahatma Gandhi Road)":n;
export const normalize=(s:string)=>s.toLowerCase().replace(/[.\s-]/g,"").replace(/bengaluru|bangalore/g,"").replace(/road/g,"rd");
export const RoadOptions=memo(function RoadOptions(){
  return <optgroup label="Bengaluru · open street map">{names.map(n=><option key={n} value={"blr:"+n}>{display(n)}</option>)}</optgroup>;
});


