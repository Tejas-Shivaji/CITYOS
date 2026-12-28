import {roads,names,display,normalize} from "./roads";
import {Route} from "lucide-react";
import {useEffect,useRef,useState} from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {Aperture,TrainFront,Link2,Check,Crosshair,Landmark,MapPin,Moon,Search,Sun,Trees,Waves,ArrowUpRight} from "lucide-react";
import "./bengaluru.css";

import lines from "./metro.json";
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

type Mode = "Roads"|"Metro"|"Landmarks";
const params=new URLSearchParams(location.search);
const initialRoad=params.get("road")||"";
const stations=lines.flatMap(line=>line.stops.map(stop=>({...stop,line:line.name,color:line.color})));
const modes:Mode[]=["Roads","Metro","Landmarks"];
const motion=()=>!matchMedia("(prefers-reduced-motion: reduce)").matches;
const position=(point:number[]):L.LatLngTuple=>[point[0],point[1]];
const label=(s:string)=>Object.assign(document.createElement("span"),{textContent:s});
const stationKey=(s:typeof stations[number])=>s.line+"."+s.name;

export function Bengaluru(){
  const container=useRef<HTMLDivElement>(null);
  const map=useRef<L.Map|null>(null);
  const [mode,switchTo]=useState<Mode>(params.has("metro")?"Metro":params.has("landmark")?"Landmarks":"Roads");
  const [road,setRoad]=useState(names.includes(initialRoad)?initialRoad:names[0]);
  const [place,setPlace]=useState(Math.max(0,sites.findIndex(s=>s[0]===params.get("landmark"))));
  const [station,setStation]=useState(stations.find(s=>stationKey(s)===params.get("metro")));
  const [line,setLine]=useState(station?.line||lines.find(l=>l.name===params.get("metro"))?.name||"");
  const [night,setNight]=useState(true);
  const [query,search]=useState("");
  const [limit,more]=useState(40);
  const [error,fail]=useState(false);
  const [zoom,setZoom]=useState(13);
  const [link,setLink]=useState("");
  const [revision,refresh]=useState(0);
  const term=normalize(query);
  const matches=names.filter(n=>normalize(display(n)).includes(term)||(n==="Outer Ring Road"&&"orr".includes(term))||(n==="Mahatma Gandhi Road"&&"mgrd".includes(term)));
  const places=sites.map((_,i)=>i).filter(i=>normalize(sites[i][0]+sites[i][1]).includes(term));
  const stops=stations.filter(s=>(!line||s.line===line)&&normalize(s.name+s.kn+(s.name==="Mahatma Gandhi Road"?"MG Road":"")).includes(term));
  const total=mode==="Roads"?matches.length:mode==="Metro"?stops.length:places.length;
  const [name,kind,lat,lng]=sites[place];
  const title=mode==="Roads"?display(road):mode==="Landmarks"?name:station?.name||(line?line+" Line":"Namma Metro");
  const detail=mode==="Roads"?"Bengaluru · Road":mode==="Landmarks"?kind:station?station.line+" Line":"Metro · Mapped routes";
  const info=mode==="Roads"?roads[road].length+" mapped segments":mode==="Landmarks"?lat.toFixed(4)+"° N  "+lng.toFixed(4)+"° E":station?station.kn:"Map only · No live timings";
  function change(next:Mode){
    search("");more(40);switchTo(next);
    refresh(r=>r+1);
  }
  function selectLine(value:string){
    setLine(value);setStation(undefined);search("");refresh(r=>r+1);
  }
  function selectFirst(){
    if(!total)return;
    if(mode==="Roads")setRoad(matches[0]);
    else if(mode==="Metro")setStation(stops[0]);
    else setPlace(places[0]);
    refresh(r=>r+1);
  }
  useEffect(()=>{
    const url=new URL(location.href);
    url.search="";
    if(mode==="Roads")url.searchParams.set("road",road);
    else if(mode==="Landmarks")url.searchParams.set("landmark",name);
    else url.searchParams.set("metro",station?stationKey(station):line||"network");
    history.replaceState(null,"",url);
    setLink("");
  },[road,mode,name,station,line]);
  async function copy(){
    try{await navigator.clipboard.writeText(location.href);setLink("Copied")}
    catch{setLink("Copy URL")}
    setTimeout(()=>setLink(""),2200);
  }
  useEffect(()=>{
    const el=container.current!;
    const m=L.map(el,{zoomControl:false,minZoom:11,maxZoom:19,maxBounds:[[12.71,77.31],[13.25,77.94]],maxBoundsViscosity:1});
    map.current=m;
    m.on("zoomend",()=>setZoom(m.getZoom()));
    m.setView([12.98,77.593],13);
    L.control.zoom({position:"topright"}).addTo(m);
    L.control.scale({imperial:false}).addTo(m);
    m.attributionControl.setPrefix(false);
    const tiles=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
      attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',maxZoom:19
    });
    tiles.on("load",()=>fail(!el.querySelector(".leaflet-tile-loaded")));
    tiles.addTo(m);
    const observer=new ResizeObserver(()=>m.invalidateSize());
    observer.observe(el);
    return ()=>{observer.disconnect();m.remove();map.current=null};
  },[]);
  useEffect(()=>{
    const m=map.current!;
    const layer=L.layerGroup().addTo(m);
    const options={animate:motion(),duration:.55};
    m.stop();
    let refit:()=>void;
    if(mode==="Roads"){
      const paths=roads[road];
      const bounds=L.latLngBounds(paths.flat());
      L.polyline(paths,{color:"#071523",weight:9,opacity:.88,interactive:false}).addTo(layer);
      L.polyline(paths,{color:"#ffb348",weight:5,opacity:1,className:"roadTrace"}).addTo(layer)
        .bindTooltip(label(display(road)),{sticky:true});
      refit=()=>m.fitBounds(bounds,{padding:[30,30],maxZoom:17,animate:false});
    }else if(mode==="Landmarks"){
      sites.forEach(([text],i)=>{
        const pt=sites[i];
        const marker=L.marker([pt[2],pt[3]],{title:text,alt:text,zIndexOffset:i===place?900:0,
          icon:L.divIcon({className:"blrPin"+(i===place?" picked":""),iconSize:[28,28],html:"<span>"+(i+1)+"</span>"})
        }).addTo(layer).on("click",()=>{setPlace(i);search("")});
        if(i===place)marker.bindTooltip(label(text),{permanent:true,direction:"top",offset:[0,-15],className:"blrLabel"}).openTooltip();
      });
      refit=()=>m.setView([lat,lng],15,options);
    }else{
      const bounds=L.latLngBounds([]);
      for(const route of lines){
        if(line&&route.name!==line)continue;
        const paths=route.track.map(path=>path.map(position));
        L.polyline(paths,{color:"#061722",weight:8,interactive:false}).addTo(layer);
        L.polyline(paths,{color:route.color,weight:4,opacity:1}).addTo(layer)
          .bindTooltip(label(route.name+" Line"),{sticky:true}).on("click",()=>selectLine(route.name));
      }
      for(const stop of stations){
        if(line&&line!==stop.line)continue;
        const active=station===stop;
        const pt=position(stop.point);
        bounds.extend(pt);
        const dot=L.circleMarker(pt,{radius:active?8:4,weight:2,color:active?"#fff":stop.color,fillColor:active?stop.color:"#0b1824",fillOpacity:1})
          .addTo(layer).on("click",()=>{setStation(stop);search("")});
        dot.bindTooltip(label(stop.name),{permanent:active,direction:"top",offset:[0,-8],className:"blrLabel"});
        if(active)dot.openTooltip();
      }
      refit=()=>station?m.setView(position(station.point),15,options):m.fitBounds(bounds,{padding:[24,24],animate:false});
    }
    refit();
    m.on("resize",refit);
    container.current?.closest(".atlas")?.querySelector("nav [aria-pressed=true]")?.scrollIntoView({block:"nearest",inline:"nearest"});
    return ()=>{m.off("resize",refit);layer.remove()};
  },[mode,road,place,line,station,revision]);
  const placeholder=mode==="Roads"?"Search Bengaluru roads":mode==="Metro"?"Find a station":"Find a landmark";
  return <main className="blr">
    <svg width="0" height="0" aria-hidden="true" style={{position:"absolute"}}>
      <defs><filter id="blueprint" colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values="-.19 -.64 -.07 0 .94
          -.23 -.76 -.08 0 1.18
          -.27 -.84 -.10 0 1.39
          0 0 0 1 0"/>
      </filter></defs>
    </svg>
    <header><strong><Aperture/>CITY<span>OS</span></strong><small>Bengaluru / <span lang="kn">ಬೆಂಗಳೂರು</span></small>
      <button onClick={copy}>{link?<Check size={16}/>:<Link2 size={16}/>}{link||"Copy link"}</button>
    </header>
    <div className="atlas">
      <aside>
        <div className="blrTitle"><small>Karnataka &nbsp; / &nbsp; India</small><h1>Bengaluru</h1></div>
        <div className="modes">
          {modes.map(v=><button key={v} aria-pressed={v===mode} onClick={()=>change(v)}>{v}</button>)}
        </div>
        <label><Search size={17}/><input type="search" aria-label={placeholder} placeholder={placeholder} value={query} onChange={e=>{more(40);search(e.target.value)}} onKeyDown={e=>{if(e.key==="Enter")selectFirst()}}/></label>
        {mode==="Metro"&&<div className="linePicker"><button aria-pressed={!line} onClick={()=>selectLine("")}>All</button>
          {lines.map(l=><button style={{color:l.color}} key={l.name} aria-pressed={line===l.name} onClick={()=>selectLine(l.name)}>{l.name}</button>)}
        </div>}
        <small className="resultCount">{total.toLocaleString("en-IN")} {mode==="Metro"?"line stops":mode.toLowerCase()}</small>
        <nav aria-label={"Bengaluru "+mode}>
          {mode==="Roads"&&matches.slice(0,limit).map(n=><button key={n} aria-pressed={road===n} onClick={()=>{setRoad(n);refresh(r=>r+1)}}><Route size={17}/><span>{display(n)}</span></button>)}
          {mode==="Roads"&&matches.length>limit&&<button onClick={()=>more(limit+40)}>More roads ({matches.length-limit})</button>}
          {mode==="Landmarks"&&places.map(i=>{const [title,type,,,Icon]=sites[i];return <button key={i} onClick={()=>{setPlace(i);refresh(r=>r+1)}} aria-pressed={place===i}>
            <Icon size={18}/><span>{title}<small>{type}</small></span><em>0{i+1}</em>
          </button>})}
          {mode==="Metro"&&stops.map(s=><button key={stationKey(s)} aria-pressed={station===s} onClick={()=>{setStation(s);refresh(r=>r+1)}}>
            <TrainFront size={17} style={{color:s.color}}/><span>{s.name}<small lang="kn">{s.kn}</small></span>
          </button>)}
          {!total&&<p>No matches here. <button onClick={()=>{search("");if(mode==="Metro")selectLine("")}}>Clear filters</button></p>}
        </nav>
      </aside>
      <section>
        <div className="mapbar"><small>{mode==="Metro"?"Namma Metro":"Bengaluru"} · Z{zoom}</small>
          <button onClick={()=>setNight(!night)}>{night?<Sun size={16}/>:<Moon size={16}/>} {night?"Day":"Night"}</button>
          <button onClick={()=>{search("");if(mode==="Metro")selectLine("");else if(mode==="Landmarks")map.current?.setView([12.98,77.593],13);else refresh(r=>r+1)}}><Crosshair size={16}/>Reset</button></div>
        <div className={"streets "+(night?"night":"")} ref={container} aria-label="Bengaluru street map" role="region"/>
        {error&&<p role="alert">Street tiles unavailable. Check your connection.</p>}
        <footer key={mode+title}><div><small>{detail}</small><h2>{title}</h2></div>
          <div className="coordinates">{info}</div>
          <a href="https://www.openstreetmap.org/" onClick={e=>{const c=map.current!.getCenter();e.currentTarget.href="https://www.openstreetmap.org/#map="+zoom+"/"+c.lat+"/"+c.lng}} target="_blank" rel="noreferrer" aria-label="Open view in OpenStreetMap"><ArrowUpRight/></a>
        </footer>
      </section>
    </div>
  </main>
}

