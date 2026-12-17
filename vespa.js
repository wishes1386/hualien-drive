// White Vespa scooter bodywork on the shared motorcycle rig. Metres, right +X, up +Y, forward -Z.
import * as T from 'three';
import {motorcycle} from './motorcycle.js';

const {PI,cos,sin}=Math, tau=2*PI, sides=[-1,1];

export function makeVespa(body,M,H,rearMaterial){
  return motorcycle(body,M,H,rearMaterial,{build,instruments,accent:0xffffff,helmetColor:0xffffff,casual:true,wheelK:.78});
}

function build(bike,fork,M,K){
  const {mat,mesh,box,ell,line,cable,disc,ring,form,lettering,fender}=K;
  const {chrome,black,trim,head,brake,rubber,led}=M;
  const white=mat(0xffffff,0,.34);
  white.emissive.setHex(0x3a3a3a);
  white.envMapIntensity=1.1;
  const shade=mat(0xd9d7cb,.1,.35);
  const saddle=mat(0xffffff,.05,.42);
  saddle.map=K.canvasMap(256,256,(c,w,h)=>{
    c.fillStyle='#101012';c.fillRect(0,0,w,h);c.strokeStyle='#3c3c42';c.lineWidth=3;
    for(let i=-8;i<16;i++){c.beginPath();c.moveTo(i*32,0);c.lineTo(i*32+256,256);c.stroke();c.beginPath();c.moveTo(i*32+256,0);c.lineTo(i*32,256);c.stroke()}
  });
  saddle.map.wrapS=saddle.map.wrapT=T.RepeatWrapping;saddle.map.repeat.set(3,6);
  const carbon=mat(0x101114,.35,.32);
  const amber=mat(0xf27812,.18,.18);

  // Floor board with raised side rails and rubber foot strips.
  box(bike,white,.47,.03,.56,0,.262,-.04);
  for(const s of sides){
    box(bike,white,.03,.055,.58,s*.235,.285,-.04);
    for(const dx of [.09,.15,.2])box(bike,rubber,.03,.008,.5,s*dx,.279,-.04);
  }
  box(bike,mat(0x2f7fb0,0,.6),.14,.006,.09,0,.279,-.2);
  // Centre stand.
  for(const s of sides){
    cable(bike,black,.012,[[s*.1,.3,.55],[s*.1,.14,.66],[s*.1,.012,.72]],true);
    cable(bike,black,.012,[[s*.1,.3,.7],[s*.1,.14,.72],[s*.1,.012,.76]],true);
  }
  line(bike,black,.01,[-.1,.012,.72],[.1,.012,.72]);
  // Front leg shield: one curved panel rising from the floor to the headset.
  form(bike,white,[[.26,.27,.03,-.28],[.45,.255,.034,-.315],[.68,.23,.036,-.372],[.88,.2,.038,-.43],[.99,.15,.034,-.465]],.78,true,28);
  // Chrome rod up the centre of the shield, and a bright edge strip at the bottom.
  form(bike,carbon,[[.46,.07,.034,-.322],[.58,.062,.035,-.343],[.8,.055,.037,-.417],[.94,.045,.035,-.443],[.985,.032,.03,-.462]],.78,true,12);
  for(let i=0;i<4;i++)line(bike,carbon,.006,[-.075+i*.004,.47+i*.026,-.357+i*.01],[.075-i*.004,.47+i*.026,-.357+i*.01]);
  box(bike,carbon,.05,.05,.012,0,.88,-.447).rotation.x=-.26;
  // Smoked turn-signal lenses on the shield sides, as on the real bike.
  for(const s of sides){
    const w=mesh(bike,mat(0x1a1416,.4,.2),new T.BoxGeometry(.012,.13,.07),s*.222,.62,-.366);w.rotation.z=s*-.12;
    mesh(bike,mat(0x2a2224,.3,.3),new T.BoxGeometry(.01,.11,.052),s*.226,.62,-.366).rotation.z=s*-.12;
  }
  for(const s of sides)cable(bike,carbon,.007,[[s*.245,.3,-.285],[s*.228,.5,-.325],[s*.2,.7,-.382],[s*.17,.88,-.447]],true);
  cable(bike,chrome,.006,Array.from({length:17},(_,i)=>{const a=(i/16-.5)*PI*.9;return [.265*sin(a),.268,-.28-.1*cos(a)+.1]}));
  // Saddle-height body (frame cover) between the legs and the tail.
  form(bike,white,[[.18,.0,.0,.54],[.24,.14,.17,.52],[.36,.2,.22,.54],[.56,.245,.255,.55],[.78,.235,.24,.58],[.96,.19,.2,.62],[1.08,.12,.14,.67],[1.15,.05,.08,.7],[1.18,0,0,.71]],.7,false,40);
  // Waist lines and the rear cowl vents.
  for(const s of sides){
    cable(bike,chrome,.006,[[s*.2,.47,.3],[s*.22,.5,.5],[s*.205,.54,.75],[s*.15,.6,.98]],true);
    for(let i=0;i<5;i++)line(bike,black,.004,[s*.221,.5+i*.018,.38],[s*.221,.5+i*.018,.5]);
    mesh(bike,lettering('Vespa','#8f948f','transparent','italic bold 92px Georgia'),new T.PlaneGeometry(.26,.065),s*.2,.63,.46).rotation.y=s*PI/2;
  }
  // Long dual seat.
  form(bike,saddle,[[.06,0,0,.79],[.12,.09,.05,.79],[.3,.15,.07,.79],[.62,.17,.07,.795],[.84,.16,.075,.805],[.96,.1,.06,.8],[1.04,0,0,.795]],.7);
  for(const s of sides){
    cable(bike,black,.01,[[s*.14,.84,.62],[s*.17,.86,.82],[s*.17,.86,1.04],[s*.1,.86,1.1]],true);
    cable(bike,black,.008,[[s*.16,.855,.9],[s*.17,.72,1.0],[s*.12,.66,1.05]],true);
  }
  cable(bike,black,.01,[[-.1,.86,1.1],[0,.86,1.12],[.1,.86,1.1]],true);
  for(const z of [.9,.98])cable(bike,black,.008,[[-.17,.86,z],[0,.865,z],[.17,.86,z]],true);
  for(let i=0;i<5;i++)line(bike,carbon,.003,[-.145,.83,.3+i*.12],[.145,.83,.3+i*.12]);
  // Right-hand silencer low on the swingarm.
  line(bike,chrome,.036,[.17,.34,.42],[.17,.36,1.02]);
  disc(bike,black,.026,.01,.17,.36,1.03,'z');
  line(bike,trim,.012,[.1,.42,.3],[.16,.36,.46]);
  // Tail lamp, indicators and plate.
  ell(bike,white,.1,.065,.07,0,.64,1.07);
  ell(bike,brake,.085,.05,.022,0,.655,1.112);
  for(const s of sides){disc(bike,amber,.02,.02,s*.12,.665,1.095,'z',12)}
  // Smoked reflector vents either side of the tail lamp.
  for(const s of sides)ell(bike,mat(0x4a4648,.3,.35),.02,.035,.012,s*.165,.62,1.03).rotation.y=s*.5;
  mesh(bike,M.plate,new T.PlaneGeometry(.21,.095),0,.555,1.12);
  box(bike,black,.22,.108,.01,0,.555,1.113);
  box(bike,led,.07,.014,.01,0,.495,1.13);

  // Front fender rides on the fork and turns with the wheel.
  fender(fork,-.72,K.AY,.378*K.wheelK+.035,.105,-1.25,1.15,white);
  // Headset casting and round lamp on the handlebar column.
  ell(fork,white,.2,.14,.19,0,1.02,-.5);
  ell(fork,shade,.16,.065,.155,0,1.1,-.49);
  ell(fork,carbon,.15,.1,.045,0,1.0,-.655);
  head.color.setHex(0xe9efff);
  ell(fork,head,.118,.07,.022,0,1.0,-.69);
  ell(fork,carbon,.118,.016,.014,0,1.014,-.702);
  for(const s of sides){
    disc(fork,amber,.02,.02,s*.115,.905,-.565,'z',12);
    line(fork,chrome,.007,[s*.075,.93,-.53],[s*.115,.905,-.56]);
  }
}

// One round speedometer in the headset, with a live needle.
function instruments(fork,{chrome,black,trim},{group,mesh,disc,ring,box,canvasMap}){
  const red=new T.MeshBasicMaterial({color:0xe44521});
  const angle=t=>2.32+4.78*t;
  const face=canvasMap(512,512,c=>{
    c.translate(256,256);
    c.fillStyle='#f2efe3';c.fillRect(-256,-256,512,512);
    c.strokeStyle='#2b2b28';c.lineWidth=4;c.beginPath();c.arc(0,0,243,0,tau);c.stroke();
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#1f1f1d';
    for(let i=0;i<=40;i++){
      const a=angle(i/40),x=cos(a),y=sin(a),r=i%5?208:186;
      c.lineWidth=i%5?3:9;c.strokeStyle=i>=35?'#c0392b':'#1f1f1d';
      c.beginPath();c.moveTo(x*r,y*r);c.lineTo(232*x,232*y);c.stroke();
      if(i%5===0){c.font='bold 36px Arial';c.fillText(i*4,151*x,151*y)}
    }
    c.font='italic bold 52px Georgia';c.fillText('Vespa',0,-60);
    c.font='bold 28px Arial';c.fillText('km/h',0,92);
  });
  const dial=group(fork,0,1.118,-.488);
  dial.rotation.x=-.62;
  disc(dial,black,.07,.03,0,0,0,'z',40);
  ring(dial,chrome,.07,.006,0,0,.016,'z',48);
  mesh(dial,new T.MeshBasicMaterial({map:face}),new T.CircleGeometry(.064,48),0,0,.017);
  const needle=group(dial,0,0,.02);
  box(needle,red,.058,.003,.001,.017,0,0);
  disc(dial,black,.006,.005,0,0,.022,'z');
  return kph=>needle.rotation.z=-angle(Math.min(kph/160,1));
}
