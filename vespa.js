// White Vespa scooter bodywork on the shared motorcycle rig. Metres, right +X, up +Y, forward -Z.
import * as T from 'three';
import {motorcycle} from './motorcycle.js';

const {PI,cos,sin}=Math, tau=2*PI, sides=[-1,1];

export function makeVespa(body,M,H,rearMaterial){
  return motorcycle(body,M,H,rearMaterial,{build,instruments,accent:0xffffff,helmetColor:0xffffff,casual:true,wheelK:.78});
}

// Vespa Primavera/Sprint model by ndnosleep (CC BY 4.0, sketchfab.com), baked to vespa/vespa.bin by tools/export_vespa.py.
const MODEL=await Promise.all([fetch('vespa/vespa.json').then(r=>r.json()),fetch('vespa/vespa.bin').then(r=>r.arrayBuffer())]);

function build(bike,fork,M,K){
  const {mat,wheels}=K,[meta,buf]=MODEL;
  // Drop the generic rig's own chassis; keep the wheel hubs so tyres still spin and steer.
  const [hubF,hubR]=wheels.map(w=>w.hub);
  for(const g of [bike,fork])for(const c of [...g.children])if(c!==hubF&&c!==hubR)g.remove(c);
  for(const h of [hubF,hubR])for(const c of [...h.children])h.remove(c);
  const m={
    'body paint':(()=>{const x=mat(0xffffff,0,.28);x.emissive.setHex(0x1c1c1c);x.envMapIntensity=1.15;return x})(),
    'leather seat / handlebars':mat(0x0d0d0f,.02,.5),
    'plastic black':mat(0x0b0b0c,0,.6),'plastic black 2':mat(0x0b0b0c,0,.48),'plastic black 3':mat(0x161617,0,.76),
    'plastic grey':mat(0x3a3d42,0,.7),
    'metal black':mat(0x18181a,.8,.3),'metal non shiny':mat(0x8a8d90,.9,.6),
    'metal shiny 2':mat(0xcfd4d6,1,.22),'shiny metal':mat(0xe3e6e8,1,.14),'mirror':mat(0xe3e6e8,1,.1),
    'mirror glass':mat(0x0d1117,.2,.1),'face':mat(0x10151c,.1,.3),
    'lights front':M.head,'back lights':M.brake,'rubber tires':M.rubber
  };
  for(const k of ['shiny metal','metal shiny 2','mirror'])m[k].envMapIntensity=1.6;
  const target={body:bike,steer:fork,front:hubF,rear:hubR};
  for(const p of meta.parts){
    if(p.name==='handles mirror')continue; // the rig's own round mirrors are used instead
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(buf.slice(p.vOff,p.vOff+p.vCount*12)),3));
    g.setIndex(new T.BufferAttribute(new Uint32Array(buf.slice(p.iOff,p.iOff+p.iCount*4)),1));
    g.computeVertexNormals();
    const mesh=new T.Mesh(g,m[p.mat]||m['plastic black']);
    mesh.castShadow=true;target[p.group].add(mesh);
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
  const dial=group(fork,0,1.192,-.232);
  dial.rotation.x=-.5;dial.scale.setScalar(.62);
  disc(dial,black,.07,.03,0,0,0,'z',40);
  ring(dial,chrome,.07,.006,0,0,.016,'z',48);
  mesh(dial,new T.MeshBasicMaterial({map:face}),new T.CircleGeometry(.064,48),0,0,.017);
  const needle=group(dial,0,0,.02);
  box(needle,red,.058,.003,.001,.017,0,0);
  disc(dial,black,.006,.005,0,0,.022,'z');
  return kph=>needle.rotation.z=-angle(Math.min(kph/160,1));
}
