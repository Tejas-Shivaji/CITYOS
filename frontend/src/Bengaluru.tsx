import {roads,names,display,normalize} from "./roads";
import {Route} from "lucide-react";
import {useEffect,useRef,useState} from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {Aperture,Box,Crosshair,Landmark,MapPin,Moon,Search,Sun,Trees,Waves,ArrowUpRight} from "lucide-react";
import "./bengaluru.css";

const sites = [
  ["Vidhana Soudha","Government",12.9796,77.5906,Landmark],
  ["Bengaluru Palace","Heritage",12.9987,77.5921,Landmark],
  ["Lalbagh Botanical Garden","Garden",12.9507,77.5848,Trees],
  ["Ulsoor Lake","Lake",12.982,77.619,Waves],
  ["Sankey Tank","Lake",13.011,77.574,Waves],
  ["KSR Bengaluru","Railway station",12.9784,77.5695,MapPin],
  ["M. Chinnaswamy Stadium","Stadium",12.9788,77.5996,MapPin],
  ["Cubbon Park","Park",12.9763,77.5929,Trees]
] as const;
const center:L.LatLngTuple=[12.98,77.593];
const coords=(i:number):L.LatLngTuple=>[sites[i][2],sites[i][3]];
const motion=()=>!window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Bengaluru({onExit,initialRoad}:{onExit:()=>void;initialRoad?:string}){
  const container=useRef<HTMLDivElement>(null);
  const map=useRef<L.Map|null>(null);
  const pins=useRef<L.Marker[]>([]);
  const [selected,select]=useState(0);
  const [night,setNight]=useState(true);
  const [query,search]=useState("");
  const [error,fail]=useState(false);
  const [zoom,setZoom]=useState(13);
  const requested=initialRoad??new URLSearchParams(location.search).get("road")??"";
  const [road,setRoad]=useState(names.includes(requested)?requested:names[0]);
  const [limit,more]=useState(40);
  const point=road?L.latLngBounds(roads[road].flat()).getCenter():null;
  const [name,kind,lat,lng]=sites[selected];
  const term=normalize(query);
  const matches=names.filter(n=>normalize(display(n)).includes(term)||(n==="Outer Ring Road"&&"orr".includes(term))||(n==="Mahatma Gandhi Road"&&"mgrd".includes(term)));
  const fit=(m:L.Map,n:string,animate:boolean)=>{
    m.stop();
    m.fitBounds(L.latLngBounds(roads[n].flat()),{padding:[32,32],maxZoom:17,animate});
  };
  function pick(n:string){
    if(n===road&&map.current)fit(map.current,n,motion());
    setRoad(n);
  }
  function focus(i:number){
    setRoad(""); select(i);
    map.current?.flyTo(coords(i),15,{animate:motion(),duration:1});
  }
  function reset(){
    const m=map.current;
    if(m)m.flyTo(center,13,{animate:motion(),duration:.8});
    search("");
  }
  useEffect(()=>{
    const el=container.current!;
    const m=L.map(el,{zoomControl:false,minZoom:10,maxZoom:19,maxBounds:[[12.6,77.1],[13.4,78.1]]});
    map.current=m;
    m.on("zoomend",()=>setZoom(m.getZoom()));
    m.setView(center,13);
    L.control.zoom({position:"topright"}).addTo(m);
    L.control.scale({imperial:false}).addTo(m);
    m.attributionControl.setPrefix(false);
    const tiles=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
      attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',maxZoom:19
    });
    tiles.on("load",()=>fail(!el.querySelector(".leaflet-tile-loaded")));
    tiles.addTo(m);
    pins.current=sites.map(([title],i)=>L.marker(coords(i),{
      title,alt:title,icon:L.divIcon({className:"blrPin",iconSize:[28,28],html:"<span>"+(i+1)+"</span>"})
    }).addTo(m).on("click",()=>focus(i)));
    const observer=new ResizeObserver(()=>m.invalidateSize());
    observer.observe(el);
    return ()=>{observer.disconnect();m.remove();map.current=null};
  },[]);
  useEffect(()=>{
    container.current?.closest(".atlas")?.querySelector("nav [aria-pressed=true]")?.scrollIntoView({block:"nearest",inline:"nearest"});
    pins.current.forEach((pin,i)=>{
      if(road){pin.remove();return}
      if(map.current&&!map.current.hasLayer(pin))pin.addTo(map.current);
      pin.getElement()?.classList.toggle("picked",i===selected);
      pin.setZIndexOffset(i===selected?900:0);
      if(pin.getTooltip())pin.unbindTooltip();
      if(i===selected)pin.bindTooltip(name,{permanent:true,direction:"top",offset:[0,-15],className:"blrLabel"}).openTooltip();
    });
  },[selected,road]);
  useEffect(()=>{
    const m=map.current;
    if(!m||!road)return;
    const paths=roads[road];
    const outline=L.polyline(paths,{color:"#071523",weight:9,opacity:.88,interactive:false}).addTo(m);
    const line=L.polyline(paths,{color:"#ffb348",weight:5,opacity:1,className:"roadTrace"}).addTo(m);
    line.bindTooltip(Object.assign(document.createElement("span"),{textContent:display(road)}),{sticky:true});
    const refit=()=>fit(m,road,false);
    m.on("resize",refit);
    refit();
    return ()=>{m.off("resize",refit);line.remove();outline.remove()};
  },[road]);
  const results=sites.map((_,i)=>i).filter(i=>(sites[i][0]+" "+sites[i][1]).toLowerCase().includes(query.trim().toLowerCase()));
  return <main className="blr">
    <svg width="0" height="0" aria-hidden="true" style={{position:"absolute"}}>
      <defs><filter id="blueprint" colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values="-.19 -.64 -.07 0 .94
          -.23 -.76 -.08 0 1.18
          -.27 -.84 -.10 0 1.39
          0 0 0 1 0"/>
      </filter></defs>
    </svg>
    <header><strong><Aperture/>CITY<span>OS</span></strong><small>Urban intelligence</small>
      <button onClick={onExit}><Box size={17}/>3D simulation</button>
    </header>
    <div className="atlas">
      <aside>
        <div className="blrTitle"><small>Karnataka &nbsp; / &nbsp; India</small><h1>Bengaluru</h1></div>
        <div className="modes">
          <button aria-pressed={!!road} onClick={()=>{search("");pick(names[0])}}>Roads</button>
          <button aria-pressed={!road} onClick={()=>{search("");focus(0)}}>Landmarks</button>
        </div>
        <label><Search size={17}/><input type="search" aria-label={road?"Find roads":"Find landmarks"} placeholder={road?"Search Bengaluru roads":"Find a landmark"} value={query} onChange={e=>{more(40);search(e.target.value)}} onKeyDown={e=>{if(e.key==="Enter"){if(road&&matches.length)pick(matches[0]);else if(!road&&results.length)focus(results[0])}}}/></label>
        {road?<nav aria-label="Bengaluru roads">
          {matches.slice(0,limit).map(n=><button key={n} aria-pressed={road===n} onClick={()=>pick(n)}><Route size={17}/><span>{display(n)}</span></button>)}
          {matches.length>limit&&<button onClick={()=>more(limit+40)}>More roads ({matches.length-limit})</button>}
          {!matches.length&&<p>No matches in this collection. <button onClick={()=>search("")}>Clear search</button></p>}
        </nav>:<nav aria-label="Landmarks">
          {results.map(i=>{const [title,type,,,Icon]=sites[i];return <button key={i} onClick={()=>focus(i)} aria-pressed={selected===i}>
            <Icon size={18}/><span>{title}<small>{type}</small></span><em>0{i+1}</em>
          </button>})}
          {!results.length&&<p>No matching landmarks. <button onClick={()=>search("")}>Clear search</button></p>}
        </nav>}
      </aside>
      <section>
        <div className="mapbar"><small>Street map · Z{zoom}</small>
          <button onClick={()=>setNight(!night)}>{night?<Sun size={16}/>:<Moon size={16}/>} {night?"Day":"Night"}</button>
          <button onClick={reset}><Crosshair size={16}/>Reset</button></div>
        <div className={"streets "+(night?"night":"")} ref={container} aria-label="Bengaluru street map" role="region"/>
        {error&&<p role="alert">Map tiles unavailable. Check your connection or open the location below.</p>}
        {point?<footer key={road}>
          <div><small>Bengaluru · Mapped segments</small><h2>{display(road)}</h2></div>
          <div className="coordinates">{roads[road].length} segments</div>
          <a href={`https://www.openstreetmap.org/#map=${zoom}/${point.lat}/${point.lng}`} target="_blank" rel="noreferrer" aria-label="Open road in OpenStreetMap"><ArrowUpRight/></a>
        </footer>:<footer key={name}><div><small>{kind} · 0{selected+1}</small><h2>{name}</h2></div>
          <div className="coordinates">{lat.toFixed(4)}° N &nbsp; {lng.toFixed(4)}° E</div>
          <a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`} target="_blank" rel="noreferrer" aria-label="Open location in OpenStreetMap"><ArrowUpRight/></a>
        </footer>}
      </section>
    </div>
  </main>
}


