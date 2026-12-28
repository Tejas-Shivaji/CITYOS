import {expect,it} from "vitest";
import {names,roads,normalize,display} from "../roads";
import lines from "../metro.json";

it("indexes major Bengaluru corridors and common search spellings",()=>{
  for(const n of ["Mahatma Gandhi Road","Brigade Road","Hosur Road","Outer Ring Road","Whitefield Main Road"]){
    expect(names).toContain(n);
    expect(roads[n].length).toBeGreaterThan(0);
  }
  expect(normalize(display("Mahatma Gandhi Road"))).toContain(normalize("M.G. Road"));
});
it("keeps every segment within the Bengaluru map extent",()=>{
  for(const segments of Object.values(roads)){
    expect(segments.every(path=>path.length>1&&path.every(([x,y])=>x>=12.71&&x<=13.25&&y>=77.31&&y<=77.94))).toBe(true);
  }
});
it("stores usable route geometry and unambiguous stop links",()=>{
  expect(lines.map(l=>l.name)).toEqual(["Purple","Green","Yellow","Pink"]);
  for(const l of lines){
    expect(l.track.length).toBeGreaterThan(0);
    expect(new Set(l.stops.map(s=>s.name)).size).toBe(l.stops.length);
    expect(l.stops.every(s=>s.point.length===2&&s.name)).toBe(true);
  }
});
