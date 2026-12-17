import {modes} from './climate.js';
import {navigation} from './navigation.js';
import {audio} from './exhaust.js';
import {ambience} from './ambience.js';
import {mapping} from './map.js';
const $=id=>document.getElementById(id);
const glyphs={
 car:'M3 12L5 7Q5 6 7 6H17Q19 6 19 7L21 12M2 12H22V18H2ZM5 18V20M19 18V20M5 15H7M17 15H19M2 10H4M20 10H22',
 bike:'M8 16A3.5 3.5 0 1 1 1 16A3.5 3.5 0 1 1 8 16M23 16A3.5 3.5 0 1 1 16 16A3.5 3.5 0 1 1 23 16M4.5 16L10 9H16L19.5 16M17 11L11 16H5M11 16L7 9H4M16 9L14 5H11',
 check:'M4 13L9 18L20 6',sound:'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18',
 expand:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
 shrink:'M9 3V9H3M21 9H15V3M15 21V15H21M3 15H9V21',
 live:'M12 9a3 3 0 1 0 .01 0M6.5 6.5Q2 12 6.5 17.5M17.5 6.5Q22 12 17.5 17.5M3.5 3.5Q-3 12 3.5 20.5M20.5 3.5Q27 12 20.5 20.5',
 camera:'M3 6.8H7L9 4H15L17 6.8H21Q22 6.8 22 8V19Q22 20 21 20H3Q2 20 2 19V8Q2 6.8 3 6.8 M16 13A4 4 0 1 0 8 13A4 4 0 1 0 16 13',
 settings:'M3 6H13M18 6H21M3 12H6M11 12H21M3 18H14M19 18H21M13 6a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0 M6 12a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0M14 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0',
 light:'M12 5Q7 12 12 19Q22 19 22 12Q22 5 12 5M2 7L7 6M2 11L6 10M2 15L6 14M2 19L7 18',
 flag:'M5 22V3C11 0 14 7 20 3V14C14 18 11 11 5 14',
 now:'M5 8a8.4 8.4 0 1 1 -.8 6M5 3V8H.7M12 8V12L15 14',clock:'M21 12a9 9 0 1 1 -18 0a9 9 0 1 1 18 0M12 7V12L15 14',
 up:'M5 15L12 8L19 15',down:'M5 9L12 16L19 9',x:'M5 5L19 19M5 19L19 5',
 play:'M7 4L20 12L7 20Z',pause:'M8 5V19M16 5V19',reset:'M3 10A9 9 0 1 1 5 18M3 4V10H9',
 sun:'M17 12a5 5 0 1 1 -10 0a5 5 0 1 1 10 0M12 1V4M12 20V23M1 12H4M20 12H23M4 4L6 6M18 18L20 20M4 20L6 18M18 6L20 4',
 moon:'M21 15A9 9 0 0 1 9 3A9 9 0 1 0 21 15Z',
 cloud:'M6 16A4 4 0 0 1 6 8A6.4 6.4 0 0 1 18 9A3.5 3.5 0 0 1 18 16Z',
 fog:'M4 6H21M2 10H16M6 14H22M3 18H18'
};
glyphs.rain=glyphs.cloud+'M7 19L6 22M12 19L11 22M17 19L16 22';
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+glyphs[k]+'"/></svg>';
const clamp=(x,low=0,high=1)=>Math.min(high,Math.max(low,x)),pad=n=>String(n).padStart(2,'0');
const carViews=['追車','駕駛座','引擎蓋'],bikeViews=['追車','騎士座','前方'];
export function setup(game,resize){
 const {car,climate,state,cam,stats}=game,e=climate.e;
 const sound=game.sound=audio();
 let views=carViews;
 let geo,draw,nav,goal;
 let hud=$('hud'),panel='',lastUpdate=-10,elapsed=0,lastMap=-10,showFPS=false,touch=matchMedia('(pointer:coarse)').matches,noise=false,amb=null,toastTimer,menu=false;
 let wheel=0,buttons={},keys={},pushed=[],drag=null,orbit=0;
 document.body.classList.toggle('touch',touch);
 document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
 const dist=p=>Math.hypot(p[0]-car.x,p[2]-car.z);
 const metres=d=>d>=1000?(d/1000).toFixed(2)+' km':Math.round(d)+' m';
 function closest(pts){
  let j=0,m=Infinity;
  for(let i=0;i<pts.length;i++){let d=dist(pts[i]);if(d<m){m=d;j=i}}
  return [j,m];
 }
 function nearest(){
  let p,dis=Infinity;
  for(let r of geo.roads){
   let [j,d]=closest(r.points);if(d<dis){p={r,j,d};dis=d}
  }
  return p;
 }
 function say(text){$('toast').hidden=false;$('toast').textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2400)}
 function recover(){
  const {r,j}=nearest(),[x,y,z]=r.points[j],a=r.points[Math.max(j-1,0)],b=r.points[Math.min(j+1,r.points.length-1)];
  let yaw=Math.atan2(b[0]-a[0],a[2]-b[2]);
  if(!r.oneway&&Math.cos(yaw-car.yaw)<0)yaw+=Math.PI;
  let off=r.kind==='primary'?1.55:0;
  state.tour=false;car.reset({x:x+Math.cos(yaw)*off,y,z:z+Math.sin(yaw)*off,yaw});say('已返回道路')
 }
 const point=(k,r)=>[100-Math.sin((k-.5)*4.2)*-r,104-Math.cos((k-.5)*4.2)*r];
 function arc(t){return 'M'+point(0,91)+'A91 91 0 '+(t*4.2>Math.PI?1:0)+' 1 '+point(t,91)}
 $('ticks').innerHTML='<path opacity=".5" d="'+arc(1)+'"/>'+Array.from({length:49},(_,i)=>'<path opacity="'+(i%4?.56:1)+'" d="M'+point(i/48,85)+'L'+point(i/48,i%4?81:75)+'"/>').join('');
 const clockParent=$('ctrl'),bar=clockParent.querySelector('.bar');
 function open(id){
  panel=id||'';menu=!!id;state.choosing=id==='garage';
  if(state.choosing){hud.hidden=false;syncVehicle()}
  if(menu){keys={};buttons={};wheel=0}
  $('panels').hidden=!menu;
  document.querySelectorAll('aside').forEach(a=>a.hidden=a.id!==panel);
  if(id==='route'){draw(true);googleLinks()}
  if(menu)$(id).scrollTop=0;
  if(id==='weather')$('mobileTime').append(bar);
  else clockParent.insertBefore(bar,$('readout'));
  lastUpdate=-10
 }
 document.querySelectorAll('[data-panel]').forEach(el=>el.onclick=()=>open(el.dataset.panel));
 document.querySelectorAll('.close').forEach(el=>{el.onclick=()=>open();if(el.dataset.icon)el.setAttribute('aria-label','關閉')});
 const full=$('fullscreen'),root=document.documentElement;
 const isFull=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
 function syncSize(){
  const on=isFull();
  full.firstElementChild.innerHTML=icon(on?'shrink':'expand');
  full.lastElementChild.textContent=full.title=on?'離開全螢幕':'全螢幕';
  full.setAttribute('aria-pressed',on);
  resize();requestAnimationFrame(resize);
 }
 function unavailable(why){
  $('fullReason').textContent=why;
  open('unsupported');
 }
 full.onclick=async()=>{
  const enter=root.requestFullscreen||root.webkitRequestFullscreen;
  const exit=document.exitFullscreen||document.webkitExitFullscreen;
  if(!enter||!exit||(document.fullscreenEnabled??document.webkitFullscreenEnabled)===false)
   return unavailable('這個瀏覽器或頁面不支援遊戲全螢幕，已保留視窗模式。');
  try{
   if(isFull())await exit.call(document);
   else await enter.call(root);
   syncSize();
  }catch{
   unavailable(isFull()?'請用瀏覽器控制項離開全螢幕。':'瀏覽器未允許全螢幕。請確認已直接開啟遊戲頁面，並允許全螢幕。');
  }
 };
 for(const name of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(name,syncSize);
 document.addEventListener('webkitfullscreenerror',()=>unavailable('瀏覽器未允許全螢幕，已保留視窗模式。'));
 $('panels').onclick=ev=>{if(ev.target===$('panels'))open()};
 function choices(group,labels,fn){
  for(let [i,name] of labels.entries()){
   let b=document.createElement('button');b.textContent=name;b.onclick=()=>{fn(i);lastUpdate=-10};$(group).append(b);
  }
 }
 const active=(id,v)=>$(id).classList.toggle('active',!!v);
 const select=(id,i)=>Array.from($(id).children).forEach((b,j)=>{
  b.classList.toggle('active',i===j);b.setAttribute('aria-pressed',i===j);
 });
 // Google Maps URL scheme: no API key needed, opens in a new tab on click.
 function lonlat(x,z){const [lon0,lat0]=geo.origin;return [lon0+x/(111320*Math.cos(lat0*Math.PI/180)),lat0-z/110950]}
 function streetURL(){
  const [lon,lat]=lonlat(car.x,car.z),heading=(((car.yaw*180/Math.PI)%360)+360)%360;
  return 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint='+lat.toFixed(6)+','+lon.toFixed(6)+'&heading='+heading.toFixed(0)+'&pitch=0&fov=90';
 }
 function googleLinks(){
  const [dlon,dlat]=lonlat(geo.route.at(-1)[0],geo.route.at(-1)[2]),[lon,lat]=lonlat(car.x,car.z);
  $('gstreet').href=streetURL();
  $('gnav').href='https://www.google.com/maps/dir/?api=1&origin='+lat.toFixed(6)+','+lon.toFixed(6)+'&destination='+dlat.toFixed(6)+','+dlon.toFixed(6)+'&travelmode=two-wheeler';
 }
 $('streetbtn').onclick=()=>window.open(streetURL(),'_blank','noopener');
 let turns=[];
 function planTurns(){
  const p=geo.route,n=p.length,cum=[0],hd=Array(n).fill(0);
  for(let i=1;i<n;i++)cum.push(cum[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1],p[i][2]-p[i-1][2]));
  const W=9,angle=(a,b)=>Math.atan2(p[b][0]-p[a][0],-(p[b][2]-p[a][2]));
  for(let i=W;i<n-W;i++){let d=angle(i,i+W)-angle(i-W,i);while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;hd[i]=d}
  const out=[];
  for(let i=W;i<n-W;i++){
   if(Math.abs(hd[i])<.5)continue;
   let top=true;for(let j=Math.max(W,i-14);j<=Math.min(n-W-1,i+14);j++)if(Math.abs(hd[j])>Math.abs(hd[i])||Math.abs(hd[j])===Math.abs(hd[i])&&j<i)top=false;
   if(!top)continue;
   const q=p[Math.min(n-1,i+12)];let best='',bd=1e9;
   for(const r of geo.roads){if(!r.name)continue;for(let k=0;k<r.points.length;k+=2){const d=(r.points[k][0]-q[0])**2+(r.points[k][2]-q[2])**2;if(d<bd){bd=d;best=r.name}}}
   out.push({s:cum[i],d:hd[i],name:bd<400?best:''});
  }
  turns=out;
 }
 function bindRoute(){
  geo=game.geo;draw=mapping(geo,car);nav=navigation(geo,car);planTurns();
  goal='花崗國中';
  $('area').textContent='家';
  document.title='肥弟求學路程';
  select('routes',geo.k||0);
  $('itinerary').textContent='家 → '+goal+(geo.k?'（走中正路）':'')+'　'+metres(nav.length);
  $('starts').replaceChildren();
  $('starts').classList.toggle('even',geo.spawns.length%2===0);
  choices('starts',geo.spawns.map(p=>p.name),i=>{state.tour=false;state.arrived=false;game.reset(i);open();say(geo.spawns[i].name)});
  Array.from($('starts').children).forEach((b,i)=>b.insertAdjacentHTML('afterbegin','<span>0'+(i+1)+'</span>'));
  lastMap=lastUpdate=-10;
 }
 bindRoute();
 for(const b of $('routes').children)b.onclick=async()=>{
  open();orbit=0;
  const k=+(b.dataset.k||0);
  if(game.geo.routeB){
   const g=game.geo;g.routeA=g.routeA||g.route;g.spawnsA=g.spawnsA||g.spawns;
   g.k=k;g.route=k?g.routeB:g.routeA;g.spawns=k?g.spawnsB:g.spawnsA;
   state.tour=false;state.arrived=false;bindRoute();game.reset(0);lastMap=lastUpdate=-10;
   say(k?'中正路路線 · 已回到起點':'家 · 已回到起點');return;
  }
  try{
   await game.switchRoute(b.dataset.id);
   lastMap=lastUpdate=-10;
   say('家 · 已回到起點');
  }catch{say('路線讀取失敗，請重試')}
 };
 function tour(){
  if(state.tour){state.tour=false;say('已接手駕駛')}
  else{state.tour=true;game.reset(0);state.arrived=false;say('自動駕駛中 · 任一駕駛操作即可接手')}
  open()
 }
 $('tour').onclick=tour;game.tour=tour;
 choices('views',views,i=>state.view=i);
 const vehicleButton=$('vehiclebtn');
 const compact=matchMedia('(max-width:1020px), (max-height:640px), (pointer:coarse)');
 function moveButton(){
  if(compact.matches)$('quick').prepend(vehicleButton);
  else $('actions').insertBefore(vehicleButton,$('viewname'));
 }
 moveButton();compact.addEventListener('change',moveButton);
 function syncVehicle(){
  const bike=car.bike;
  views=bike?bikeViews:carViews;
  Array.from($('views').children).forEach((b,i)=>b.textContent=views[i]);
  vehicleButton.querySelector('span').textContent=car.vehicle.toUpperCase();
  vehicleButton.querySelector('b').innerHTML=icon(bike?'bike':'car');
  for(const b of $('vehicles').children)b.setAttribute('aria-pressed',b.dataset.id===car.vehicle);
  $('hand').textContent=bike?'急煞':'手煞';
  $('stopKey').textContent=bike?'急煞車':'手煞車';
  $('viewname').lastElementChild.textContent=views[state.view];
 }
 syncVehicle();
 for(const b of $('vehicles').children)b.onclick=()=>{
  car.selectVehicle(b.dataset.id);
  syncVehicle();orbit=0;open();
  say(b.querySelector('span').firstChild.data);
 };
 choices('quality',['省電','標準','高畫質'],i=>{state.q=i;resize()});
 const hours=[6,12,17,22];
 choices('times',['清晨','正午','傍晚','夜間'],i=>climate.hour(hours[i]));
 choices('weathers',modes,i=>climate.mode(i));
 Array.from($('weathers').children).forEach((b,i)=>{
  b.insertAdjacentHTML('afterbegin',icon(['live','sun','cloud','rain','fog','rain'][i]));
 });
 $('weathers').firstElementChild.insertAdjacentHTML('beforeend','<small>Open-Meteo</small>');
 $('fps').hidden=!showFPS;
 $('perf').onclick=()=>{showFPS=!showFPS;$('fps').hidden=!showFPS};
 $('garageSound').onclick=$('sound').onclick=()=>{
  noise=!noise;
  sound(noise,car.vehicle,car.speed,0,e.rain);
  for(const id of ['sound','garageSound'])$(id).setAttribute('aria-pressed',noise);
  active('sound',noise);
 };
 // Browsers only allow audio after a gesture: switch the engine sound on with the first key or touch.
 const wakeEvents=['keydown','pointerdown','touchend','click'];
 const wake=()=>{for(const t of wakeEvents)removeEventListener(t,wake);if(!noise)$('sound').onclick()};
 for(const t of wakeEvents)addEventListener(t,wake);
 $('touchmode').onclick=()=>{touch=!touch;document.body.classList.toggle('touch',touch);wheel=0;buttons={}};
 $('hour').oninput=ev=>{climate.hour(+ev.target.value/60);lastUpdate=-10};
 $('now').onclick=()=>{climate.now();lastUpdate=-10};
 $('rate').onclick=()=>{let rates=[1,60,600,1800];climate.play(rates[(rates.indexOf(e.rate)+1)%rates.length]);lastUpdate=-10};
 $('play').onclick=()=>{if(e.playing)e.playing=e.sync=false;else climate.play();lastUpdate=-10};
 function camera(){state.view=(state.view+1)%3;orbit=0;lastUpdate=-10;say(views[state.view])}
 function lights(){e.manualLight=e.manualLight===null? !e.lights:null;say('車燈 · '+(e.manualLight===null?'自動':e.manualLight?'開啟':'關閉'))}
 $('viewname').onclick=camera;$('lamp').onclick=lights;$('return').onclick=recover;
 const shortcuts={KeyV:()=>open('garage'),KeyR:recover,KeyC:camera,KeyL:lights,KeyP:tour,KeyH:()=>hud.hidden=!hud.hidden,Escape:()=>{open();hud.hidden=false}};
 const driveKeys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Space'];
 addEventListener('keydown',ev=>{
  if(state.loading||ev.altKey||ev.metaKey||ev.ctrlKey)return;
  if(ev.code==='Escape'){shortcuts.Escape();return}
  if(menu){
   if(ev.code==='KeyV'&&!ev.repeat&&panel==='garage')open();
   return;
  }
  if(driveKeys.includes(ev.code)){ev.preventDefault();keys[ev.code]=true}
  if(!ev.repeat)shortcuts[ev.code]?.();
 });
 addEventListener('keyup',ev=>keys[ev.code]=false);
 addEventListener('blur',()=>{keys={};buttons={};wheel=0;drag=null});
 function pointer(el,start,move,end){
  el.onpointerdown=ev=>{el.setPointerCapture(ev.pointerId);start(ev)};
  el.onpointermove=ev=>{if(el.hasPointerCapture(ev.pointerId))move(ev)};
  el.onlostpointercapture=end
 }
 for(let k of ['gas','brake','hand'])pointer($(k),()=>{$(k).classList.add('pressed');buttons[k]=1},()=>{},()=>{$(k).classList.remove('pressed');buttons[k]=0});
 function turn(ev){let b=$('wheel').getBoundingClientRect();wheel=clamp((ev.clientX-b.left-b.width*.5)/(b.width*.4),-1,1)}
 pointer($('wheel'),turn,turn,()=>wheel=0);
 pointer($('world'),ev=>{if(!state.view)drag={x:ev.clientX,a:orbit}},ev=>{if(drag)orbit=drag.a+(ev.clientX-drag.x)/innerWidth*6.28},()=>drag=null);
 function drive(){
  if(menu&&panel!=='weather')return {gas:0,brake:0,hand:true,turn:0};
  let turn=wheel+Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft)),
  gas=Number(!!(buttons.gas||keys.KeyW||keys.ArrowUp)),brake=Number(!!(buttons.brake||keys.KeyS||keys.ArrowDown)),hand=!!(buttons.hand||keys.Space);
  let pad;
  try{pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean)}catch{}
  if(pad){
   let t=pad.axes[0]||0;turn+=Math.sign(t)*clamp((Math.abs(t)-.1)/.9);
   gas=Math.max(gas,pad.buttons[7]?.value||0);brake=Math.max(brake,pad.buttons[6]?.value||0);hand||=pad.buttons[0]?.pressed;
   [null,lights,recover,camera].forEach((fn,i)=>{let v=pad.buttons[i]?.pressed;if(v&&!pushed[i])fn?.();pushed[i]=v})
  }
  if(gas||brake||hand||turn){state.tour=false;$('keys').style.opacity=0}
  if(state.tour){
   const input=nav.drive(e);
   if(input.hand&&Math.abs(car.speed)<.08)state.tour=false;
   $('keys').style.opacity=0;
   return input;
  }
  return {gas,brake,hand,turn:clamp(turn,-1,1)};
 }
 function update(dt,input){
  elapsed+=dt;
  if(!drag)orbit*=Math.exp(-dt*5.1);
  if(Math.abs(orbit)>.001&&!state.view){
   let yaw=orbit+car.yaw;
   const bike=car.bike;
   const distance=(bike?3.06:5.65)+clamp(1.3-cam.aspect)*(bike?2:3.4);
   const x=car.x-distance*Math.sin(yaw),z=car.z+distance*Math.cos(yaw);
   const t=clamp(Math.abs(orbit)/.48),blend=t*t*(3-2*t);
   const pos=cam.position;
   pos.lerp({x,y:Math.max(geo.height(x,z)+.48,car.y+(bike?1.31:1.62)),z},blend);
   const previous=cam.quaternion.clone();
   cam.lookAt(car.x,car.y+(bike?.86:.69),car.z);
   cam.quaternion.slerp(previous,1-blend);
  }
  sound(noise,car.vehicle,car.speed,input.gas,e.rain,dt);
  if(noise&&sound.context&&!amb)amb=ambience(sound.context,sound.output);
  amb?.update({speed:car.speed,rain:e.rain,wind:Math.hypot(e.windX||0,e.windZ||0),traffic:game.traffic.info.density});
  car.rpm=sound.rpm;
  if(hud.hidden)return;
  const v=Math.abs(car.speed)*3.6;
  $('number').textContent=Math.round(v);
  const gear=car.bike?String(sound.gear):'D'+sound.gear;
  $('gear').textContent=input.hand?'P':car.speed<-.1?'R':v<1?'D':gear;
  $('arc').setAttribute('d',arc(Math.max(.004,clamp(v/130))));
  if(touch)$('wheel').firstElementChild.style.transform='rotate('+input.turn*104+'deg)';
  if(elapsed-lastMap>.08){draw(false);lastMap=elapsed}
  if(elapsed-lastUpdate<.16)return;
  lastUpdate=elapsed;
  const {progress,remaining,offset}=nav.project(),r=nearest().r;
  const destination=dist(geo.route.at(-1));
  if(destination<5&&!state.arrived){say('抵達終點 · '+goal);state.arrived=true}
  if(destination>26)state.arrived=false;
  // Turn-by-turn guidance from the baked route.
  const turn=$('nextTurn'),ahead=turns.find(t=>t.s>progress-4);
  turn.hidden=offset>24||!ahead||ahead.s-progress>900;
  if(!turn.hidden){
   const m=Math.max(0,Math.round((ahead.s-progress)/10)*10),a=Math.abs(ahead.d);
   const word=a>2.5?'迴轉':a>1.05?(ahead.d>0?'右轉':'左轉'):(ahead.d>0?'微右轉':'微左轉');
   const arrow=a>2.5?'↩':a>1.05?(ahead.d>0?'↱':'↰'):(ahead.d>0?'↗':'↖');
   turn.textContent=arrow+'　'+(m>20?m+' m ':'')+word+(ahead.name?' · '+ahead.name:'');
  }
  $('distance').lastElementChild.textContent=destination<5?'已抵達':(state.tour?'巡航 ':offset<14?'終點 ':'直線 ')+metres(offset<14?remaining:destination);
  $('fps').textContent=stats.fps?stats.fps+' FPS':'';
  $('altitude').textContent=Math.round(car.y)+' m';
  $('street').textContent=r.name||'巷弄';
  {const sh=$('road').firstElementChild;sh.style.display=r.ref?'':'none';sh.querySelector('text').textContent=(r.ref||'').replace('花','').slice(0,3)}
  $('viewname').lastElementChild.textContent=views[state.view];
  active('lamp',e.lights);active('now',e.sync);active('perf',showFPS);active('touchmode',touch);active('sound',noise);
  const minute=Math.floor(e.hour*60+1e-6);
  const time=pad(Math.floor(minute/60))+':'+pad(minute%60);
  $('clock').lastElementChild.textContent=$('clockbtn').lastElementChild.textContent=time;
  $('play').innerHTML=icon(e.playing?'pause':'play');$('rate').textContent=e.rate+'×';
  $('hour').value=minute;
  const l=e.live,offline=e.status==='天氣離線';
  const type=e.mode||(e.rain>.76?5:e.rain>.02?3:e.fog>.54?4:e.cloud>.44?2:1);
  const label=e.mode?modes[e.mode]:l?'即時 · '+e.liveLabel:offline?'離線 · 多雲':'連線中';
  const symbol=icon(['',e.night>.6?'moon':'sun','cloud','rain','fog','rain'][type]);
  $('condition').textContent=$('quickLabel').textContent=label;
  $('quickLive').textContent=!e.mode&&l?l.temperature_2m.toFixed(1)+'°C · '+l.time.slice(-5):'';
  $('weathericon').innerHTML=$('climatebtn').firstElementChild.innerHTML=symbol;
  $('date').textContent=new Date(+e.date+8*36e5).toISOString().slice(0,10)+'　'+(e.sync?'台北同步':'自訂時間')+'　月面亮度 '+Math.round(e.lunar*100)+'%';
  const wind=l?['北','東北','東','東南','南','西南','西','西北'][Math.round(l.wind_direction_10m/45)%8]:'';
  const data=l?[l.temperature_2m.toFixed(1)+'°C','濕度 '+l.relative_humidity_2m+'%', '降水 '+l.precipitation.toFixed(2)+' mm','能見度 '+(l.visibility>=1000?(l.visibility/1000).toFixed(1)+' km':l.visibility+' m'),wind+'風 '+l.wind_speed_10m+' km/h','雲量 '+l.cloud_cover+'%']:[];
  const status=l?'即時估算 '+l.time.slice(-5)+'　'+e.liveLabel+'　'+data[0]:e.status;
  const tr=game.traffic.info;
  $('readout').textContent=(l?status+'　·　'+data.slice(1,5).join('　·　'):status)+'　·　路況 '+tr.label+'(模擬)'+(game.signals.info.text?'　·　'+game.signals.info.text:'');
  $('offline').textContent=offline?'即時天氣離線 · 將自動重試':'';
  if(menu){
   $('status').textContent=l?'即時估算 · '+e.liveLabel+'　'+l.time.replace('T',' ')+' 台北':offline?'天氣離線 · '+(e.mode?'保留手動氣候':'暫用多雲')+'，將自動重試':e.status;
   $('details').innerHTML=data.map((d,i)=>'<span>'+d+(i===2?' / '+l.interval/60+' 分':'')+'</span>').join('');
   select('views',state.view);select('starts',state.spawn);select('quality',state.q);select('weathers',e.mode);
   select('times',e.playing?-1:hours.indexOf(e.hour));
   $('tour').textContent=state.tour?'接手駕駛':'從起點自動駕駛 · '+metres(nav.length);
  }
 }
 return {drive,update,bindRoute}
}
