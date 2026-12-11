"use strict";
(() => {
const $=id=>document.getElementById(id), NS="http://www.w3.org/2000/svg";
const map=$("whale-map"), layers=$("atlas-points"), labels=$("atlas-labels"), grid=$("atlas-grid"), land=$("atlas-land"), select=$("ocean-region"), status=$("whale-status"), detail=$("whale-detail"), list=$("whale-list"), refresh=$("refresh-whales");
const bounds={
  world:[0,0,900,450,10,0,2], pacific:[627,12,489,401,5,-160,3], atlantic:[217,22,405,372,15,-33,3],
  indian:[478,96,337,286,-10,78,3], arctic:[0,0,900,147,69,0,3], southern:[0,310,900,140,-59,-55,3]
};
const names=[["PACIFIC",838,263],["PACIFIC",55,263],["ATLANTIC",344,244],["INDIAN",637,264],["ARCTIC",439,39],["SOUTHERN",448,377]];
const flags={active:"whales",data:[],fetched:0,truncated:false,busy:false,error:false,key:""};
const fmt=new Intl.DateTimeFormat(undefined,{year:"numeric",month:"short",day:"numeric",timeZone:"UTC"});
const when=d=>fmt.format(new Date(d+"T00:00:00Z"));
function el(tag,attrs={},content){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(content)n.textContent=content;return n}
function showRegion(){
 const [x,y,w,h]=bounds[select.value];map.setAttribute("viewBox",[x,y,w,h].join(" "));
 map.style.aspectRatio=Math.max(1.6,Math.min(3,w/h));
 render();
 if(flags.active==="ships")showShip();
}
land.setAttribute("d",window.oceanLand||"");
for(const shift of [-900,0,900]){
 if(shift){const clone=land.cloneNode();clone.removeAttribute("id");clone.setAttribute("class","atlas-land-copy");clone.setAttribute("transform","translate("+shift+" 0)");labels.before(clone)}
 for(let x=0;x<=900;x+=75)grid.append(el("line",{x1:x+shift,x2:x+shift,y1:0,y2:450}));
 for(let y=0;y<=450;y+=75)grid.append(el("line",{x1:shift,x2:shift+900,y1:y,y2:y}));
 for(const [name,x,y] of names)labels.append(el("text",{x:x+shift,y},name+" OCEAN"));
}
function project(r){const y=(90-r.lat)*2.5;const x=(r.lon+180)*2.5;
 const [bx,by,w,h]=bounds[select.value];
 const xx=[x,x+900,x-900].find(v=>v>=bx && v<=bx+w);
 return xx===undefined||y<by||y>by+h?null:[xx,y];
}
function groups(){
 const found=new Map();
 for(const r of flags.data){const p=project(r);if(!p)continue;const k=r.lat+","+r.lon;
 if(!found.has(k))found.set(k,{k,x:p[0],y:p[1],records:[]});
 found.get(k).records.push(r)}
 return [...found.values()];
}
function pick(g){
 flags.key=g.k;
 for(const n of [...layers.children,...list.children])n.setAttribute("aria-pressed",String(n.dataset.key===g.k));
 const first=g.records[0], heading=document.createElement("strong");
 heading.textContent=first.name+" · "+when(first.date);
 detail.replaceChildren(heading,document.createTextNode(" · "+g.records.length+(g.records.length===1?" report":" reports")+" in this map cell. "));
 for(const [i,r] of g.records.slice(0,4).entries()){
  if(i) detail.append(" · ");
  const link=document.createElement("a");link.href="https://www.inaturalist.org/observations/"+r.id;link.target="_blank";link.rel="noopener noreferrer";
  link.textContent=(i===0?"Source":"Report "+(i+1))+" ("+r.owner+", "+r.license.toUpperCase()+")";
  detail.append(link);
 }
}
function render(){
 const data=groups();layers.replaceChildren();list.replaceChildren();
 const count=data.reduce((s,g)=>s+g.records.length,0);
 if(flags.fetched){
 status.textContent=count+" recent "+(count===1?"report":"reports")+" in view · "+(flags.error?"refresh unavailable; showing last fetch":"checked "+new Date(flags.fetched).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}))+(flags.truncated?" · latest 600 source records":"");
 }
 const ratio=bounds[select.value][2]/900;
 for(const g of data.slice().reverse()){
  const {x,y,records}=g, r=records[0], size=Math.max(2.6,4.7*ratio)*(1+Math.min(records.length-1,5)*.11);
  const point=el("g",{class:"atlas-point",tabindex:"0",role:"button","aria-pressed":"false","aria-label":r.name+", "+when(r.date)+", "+records.length+" reports"});
  point.dataset.key=g.k;
  point.append(el("title",{},r.name+" · "+when(r.date)),el("circle",{cx:x,cy:y,r:size+4,fill:"transparent"}),el("circle",{class:"ring",cx:x,cy:y,r:size}),el("circle",{class:"core",cx:x,cy:y,r:size*.52}));
  point.addEventListener("click",()=>pick(g));
  point.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();pick(g)}});
  layers.append(point);
 }
 for(const g of data.slice(0,8)){
  const b=document.createElement("button");b.type="button";b.dataset.key=g.k;b.setAttribute("aria-pressed","false");b.textContent=g.records[0].name+" · "+when(g.records[0].date);b.onclick=()=>pick(g);list.append(b);
 }
 const current=data.find(g=>g.k===flags.key);
 if(current)pick(current);
 else detail.textContent=count?"Select a marker or a recent report to see its date and source.":(flags.fetched?"No reports in this view. This does not mean there were no whales here.":"Select a marker or a report below to see the observation date and source.");
}
const day=(now,delta)=>new Date(now-delta*86400000).toISOString().slice(0,10);
async function update(){
 if(flags.busy)return;
 flags.busy=true;refresh.disabled=true;
 if(!flags.fetched)status.textContent="Loading recent reports…";
 try{
  const now=Date.now(), start=day(now,30), end=day(now,3);
  const p=new URLSearchParams({taxon_id:"152871",quality_grade:"research",license:"cc0,cc-by",d1:start,d2:end,order_by:"observed_on",order:"desc",per_page:"200"});
  async function page(num){
    p.set("page",num);
    const res=await fetch("https://api.inaturalist.org/v1/observations?"+p,{signal:AbortSignal.timeout(14000)});
    if(!res.ok)throw new Error("iNaturalist "+res.status);
    const json=await res.json();if(!Array.isArray(json.results))throw new Error("Unexpected report format");return json;
  }
  const one=await page(1), all=[...one.results];
  for(let i=2;i<=Math.min(3,Math.ceil(one.total_results/200));i++)all.push(...(await page(i)).results);
  const seen=new Set();
  flags.data=all.flatMap(r=>{
   const date=r.observed_on;
   if(!Number.isInteger(r.id)||seen.has(r.id)||!["cc0","cc-by"].includes(r.license_code)||r.obscured!==false||r.geoprivacy&&r.geoprivacy!=="open"||r.taxon_geoprivacy&&r.taxon_geoprivacy!=="open"||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date??"")||date<start||date>end)return [];
   const [lon,lat]=r.geojson?.coordinates??[];
   if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||r.geojson?.type!=="Point")return [];
   const name=r.taxon?.preferred_common_name||r.taxon?.name;
   if(!name)return [];
   seen.add(r.id);
   return [{id:r.id,owner:r.user?.name||r.user?.login||"iNaturalist contributor",license:r.license_code,name,date,lat:Math.round(lat*2)/2,lon:Math.round(lon*2)/2}];
  });
  flags.truncated=one.total_results>600;flags.fetched=Date.now();flags.error=false;render();
 }catch{
  flags.error=true;
  if(!flags.fetched)status.textContent="The whale reports feed is unavailable right now. Try Refresh reports.";
  else render();
 }finally{flags.busy=false;refresh.disabled=false}
}
const fleet={busy:false,fetched:0};
const shipStatus=$("ship-status"), shipPoints=$("baltic-points");
$("baltic-land").append(el("path",{d:window.oceanLand||"",transform:"translate(-3168 -428) scale(6.6 5.5)"}));
async function updateShips(){
 if(fleet.busy)return;
 fleet.busy=true;$("refresh-ships").disabled=true;
 const start=Date.now()-15*60000;
 try{
 const res=await fetch("https://meri.digitraffic.fi/api/ais/v1/locations?from="+Math.floor(start/60000)*60000,{signal:AbortSignal.timeout(14000)});
 if(!res.ok)throw new Error("AIS "+res.status);
 const j=await res.json();if(!Array.isArray(j.features))throw new Error("Unexpected AIS format");
 const unique=new Map();
 for(const k of j.features){
  const [lon,lat]=k.geometry?.coordinates??[],p=k.properties??{}, m=p.mmsi??k.mmsi;
  const t=p.timestampExternal;
  if(!Number.isInteger(m)||!Number.isFinite(lon)||!Number.isFinite(lat)||!Number.isFinite(t)||t<start||t>Date.now()+60000||lon<12||lon>32||lat<54||lat>67)continue;
  if(!unique.has(m)||unique.get(m).t<t)unique.set(m,{m,t,lon,lat,cog:p.cog,sog:p.sog});
 }
 shipPoints.replaceChildren();
 const left=(12+180)*2.5, top=(90-67)*2.5;
 $("baltic-land").firstChild.setAttribute("transform","translate("+(-left*18)+" "+(-top*(340/32.5))+") scale(18 "+(340/32.5)+")");
 for(const {m,t,lon,lat,cog,sog} of unique.values()){
  const x=(lon-12)*45,y=(67-lat)*(340/13);
  const node=el("g",{class:"baltic-vessel",role:"button","aria-label":"Vessel "+m,tabindex:"0",transform:"translate("+x+" "+y+")"});
  node.append(el("title",{},"Vessel "+m),el("circle",{r:10,fill:"transparent"}),
   Number.isFinite(cog)&&cog>=0&&cog<360?el("path",{d:"M0 -6 L3.9 4 L0 2.2 L-3.9 4Z",transform:"rotate("+cog+")"}):el("path",{d:"M0 -4 L4 0 L0 4 L-4 0Z"}));
  const show=()=>{$("ship-detail").textContent="MMSI "+m+" · reported "+new Date(t).toLocaleString()+" · "+(Number.isFinite(sog)&&sog>=0&&sog<102.3?sog+" knots":"speed not reported")};
  node.onclick=show;node.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();show()}};
  shipPoints.append(node);
 }
 fleet.fetched=Date.now();$("ship-detail").textContent="Select an icon to view vessel ID, report time and speed.";
 shipStatus.textContent=unique.size+" vessels reporting in the last 15 minutes · checked "+new Date(fleet.fetched).toLocaleTimeString();
 }catch{
 shipStatus.textContent=fleet.fetched?"Feed unavailable; showing positions from "+new Date(fleet.fetched).toLocaleTimeString():"Baltic feed unavailable. Try Refresh vessels.";
 }finally{fleet.busy=false;$("refresh-ships").disabled=false;}
}
function showShip(){
 const world=$("ship-mode").value==="world";
 $("cruise-view").hidden=!world;$("baltic-view").hidden=world;
 if(!world){if(Date.now()-fleet.fetched>60000)updateShips();return}
 const box=$("ship-frame"), slug=$("cruise-ship").value;if(box.firstChild?.dataset.ship===slug)return;
 const frame=document.createElement("iframe");
 frame.src="https://www.cruiseshiptracking.com/embed/map?"+new URLSearchParams({ship:slug,zoom:"5",theme:"dark"});
 frame.dataset.ship=slug;
 frame.title="Latest available cruise ship positions from CruiseShipTracking.com";
 frame.referrerPolicy="strict-origin-when-cross-origin";box.replaceChildren(frame);
}
function change(mode){
 flags.active=mode;const w=mode==="whales";
 $("show-whales").setAttribute("aria-pressed",String(w));$("show-ships").setAttribute("aria-pressed",String(!w));
 $("whale-pane").hidden=!w;$("ship-pane").hidden=w;$("whale-picker").hidden=!w;$("ship-picker").hidden=w;
 if(!w)showShip();
 else if(Date.now()-flags.fetched>15*60*1000)update();
}
$("show-whales").onclick=()=>change("whales");$("show-ships").onclick=()=>change("ships");
$("ship-mode").onchange=showShip;$("cruise-ship").onchange=showShip;$("refresh-ships").onclick=updateShips;select.onchange=showRegion;refresh.onclick=update;showRegion();update();
setInterval(()=>{if(flags.active==="ships"&&$("ship-mode").value==="baltic"&&!document.hidden)updateShips()},60000);
setInterval(()=>{if(flags.active==="whales"&&!document.hidden)update()},15*60*1000);
})();
