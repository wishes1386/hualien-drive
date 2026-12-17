import {setup} from './controls.js';
import {film,viewSize} from './film.js';
import * as T from 'three';
import {loadGeo} from './geo.js';
import {makeCar} from './car.js';
import {makeFlora} from './flora.js';
import {makeWorld} from './roads.js';
import {makeClimate} from './climate.js';
import {makeTraffic} from './traffic.js';
import {makeSignals} from './signals.js';
import {makeShops} from './shops.js';
import {makeCity} from './city.js';
import {makeWater} from './water.js';
import {uniforms,land,illumination} from './sky.js';

const query=new URLSearchParams(location.search);
const initial='hualien';
const loader=document.getElementById('loader');
const canvas=document.getElementById('world');
const r=new T.WebGLRenderer({canvas,powerPreference:'high-performance',antialias:false});
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(53,1,.048,9450);
function loading(id){
 loader.querySelector('strong').textContent='肥弟求學路程';
 loader.hidden=false;
}
loading(initial);
// Keep the active WebGL context and fullscreen document on route changes.
// Build each landscape only on first use. Detach the other area completely.
const areas=new Map();
function build(geo){
 const group=new T.Group();
 land(group,geo,U);
 const world=makeWorld(group,geo,U);
 const flora=makeFlora(group,geo);
 const area={group,world,flora,geo};
 areas.set(geo.id,area);
 return area;
}
const [first,U]=await Promise.all([loadGeo(initial),uniforms()]);
let area=build(first);
area.city=await makeCity(area.group,first,area.world.barriers);
area.water=await makeWater(area.group);
scene.add(area.group);
const climate=makeClimate(first.origin),e=climate.e;
const signals=makeSignals(scene,first),shops=makeShops(scene,first);
const traffic=makeTraffic(scene,first,signals);
const light=illumination(r,scene,U);
const car=makeCar(scene,cam,first,area.world.barriers);
const pass=film(r,scene,cam,area.world,car,U,first);
const option=(key,max,def=0)=>query.has(key)&&Number.isInteger(+query.get(key))&&+query.get(key)>=0&&+query.get(key)<=max?+query.get(key):def;
const state={view:option('v',2),q:option('q',2,matchMedia('(pointer:coarse)').matches?0:1),spawn:0,route:initial,tour:false,arrived:false};
function reset(i=0){
 state.spawn=i;state.arrived=false;car.reset(area.geo.spawns[i]);
}
reset(option('s',first.spawns.length-1));
if(query.has('h'))climate.hour(Math.max(0,Math.min(24,+query.get('h')||0)));
if(query.has('w'))climate.mode(option('w',5),true);
function resize(){
 if(!innerWidth||!innerHeight)return;
 {const [vw,vh]=viewSize();cam.aspect=vw/vh}cam.updateProjectionMatrix();
 pass.resize(state.q);
}
addEventListener('resize',resize);
window.visualViewport?.addEventListener('resize',resize);
resize();
const stats={fps:0},game={geo:first,climate,traffic,signals,shops,car,cam,state,stats,reset,r,scene,U,switchRoute,step};
const controls=setup(game,resize);
async function switchRoute(id){
 if(state.loading)return;
 state.loading=true;state.tour=false;
 loading(id);
 try{
  if(id!==state.route){
   const next=areas.get(id)||build(await loadGeo(id));
   scene.remove(area.group);area=next;scene.add(area.group);
   game.geo=area.geo;state.route=id;
   car.setRoads(area.geo,area.world.barriers);
   pass.setWorld(area.world,area.geo);
   climate.locate(area.geo.origin);
   controls.bindRoute();
  }
  reset();
  const url=new URL(location.href);
  url.searchParams.delete('s');
  url.searchParams.delete('r');
  history.replaceState(null,'',url);
 }finally{
  state.loading=false;last=performance.now();
 }
}
let last=performance.now(),start=last,frames=0;
function step(dt){
 climate.update(dt);signals.update(dt,car);shops.update(e,car,dt);area.city?.update(e);area.water?.update(e);traffic.update(dt,e);
 if(signals.info.msg){const t=document.getElementById('toast');t.hidden=false;t.textContent=signals.info.msg+'（累計 '+signals.info.ran+' 次）';setTimeout(()=>t.hidden=true,2600);signals.info.msg=''}
 const input=game.input||controls.drive();
 car.update(state.choosing?0:dt,input,e,state.view);
 U.bike.value=+car.bike;
 U.carPos.value.set(car.x,car.y,car.z);U.carDir.value.set(Math.sin(car.yaw),0,-Math.cos(car.yaw));U.brakeOn.value=+!!(input.brake||input.hand);
 controls.update(dt,input);
}
function frame(t){
 const dt=Math.min(.1,Math.max(.001,(t-last)*.001));last=t;
 if(!state.loading){
  step(dt);
  area.world.update(cam,e);area.flora(dt,cam,e,state.q);light(dt,cam,e,state.q,car);
  pass.render(e,state,stats);
  if(++frames&&t-start>750){stats.fps=Math.round(frames*1000/(t-start));start=t;frames=0}
  if(!window.game)window.game=game;
  if(!loader.hidden)loader.hidden=true;
 }
 requestAnimationFrame(frame);
}
if(query.has('compare')){
 const {compare}=await import('./compare.js');compare(game,area.world,area.flora,light);window.game=game;
}else requestAnimationFrame(frame);
