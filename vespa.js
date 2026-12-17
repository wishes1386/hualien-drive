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
  const quilt=mat(0xffffff,.02,.42);
  quilt.map=K.canvasMap(128,128,(c,w,h)=>{
    c.fillStyle='#34343a';c.fillRect(0,0,w,h);
    const g=c.createRadialGradient(w/2,h/2,4,w/2,h/2,w*.5);g.addColorStop(0,'#44444a');g.addColorStop(1,'#26262b');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.strokeStyle='#050507';c.lineWidth=7;
    for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(i*w/2,0);c.lineTo(i*w/2+w,h);c.moveTo(i*w/2+w,0);c.lineTo(i*w/2,h);c.stroke()}
    c.strokeStyle='#6b6b73';c.lineWidth=1.5;
    for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(i*w/2+3,0);c.lineTo(i*w/2+w+3,h);c.moveTo(i*w/2+w+3,0);c.lineTo(i*w/2+3,h);c.stroke()}
  });
  quilt.map.wrapS=quilt.map.wrapT=T.RepeatWrapping;
  const target={body:bike,steer:fork,front:hubF,rear:hubR};
  for(const p of meta.parts){
    if(p.name==='handles mirror')continue; // the rig's own round mirrors are used instead
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(buf.slice(p.vOff,p.vOff+p.vCount*12)),3));
    g.setIndex(new T.BufferAttribute(new Uint32Array(buf.slice(p.iOff,p.iOff+p.iCount*4)),1));
    g.computeVertexNormals();
    let material=m[p.mat]||m['plastic black'];
    if(p.name==='seat'&&p.mat==='leather seat / handlebars'){
      const q=g.attributes.position,uv=new Float32Array(q.count*2);
      for(let i=0;i<q.count;i++){uv[2*i]=q.getX(i)*11;uv[2*i+1]=q.getZ(i)*11}
      g.setAttribute('uv',new T.BufferAttribute(uv,2));material=quilt;
    }
    const mesh=new T.Mesh(g,material);
    mesh.castShadow=true;target[p.group].add(mesh);
  }
  details(bike,mat,M,K);
}

// Carbon-fibre strip down the legshield (ray-fitted to the model surface), black tubular rack, number plate.
function details(bike,mat,M,K){
  bike.updateWorldMatrix(true,true);
  const carbon=mat(0x0a0a0b,.5,.3);
  carbon.map=K.canvasMap(64,64,(c,w,h)=>{
    c.fillStyle='#0c0c0d';c.fillRect(0,0,w,h);c.fillStyle='#1c1c1f';
    for(let y=0;y<h;y+=8)for(let x=0;x<w;x+=8)if((x+y)%16===0)c.fillRect(x,y,8,8);
  });
  carbon.map.wrapS=carbon.map.wrapT=T.RepeatWrapping;carbon.map.repeat.set(2,14);
  const rc=new T.Raycaster(),hits=[];
  bike.traverse(o=>{if(o.isMesh)hits.push(o)});
  const at=(x,y)=>{
    const o=bike.localToWorld(new T.Vector3(x,y,-2)),d=bike.localToWorld(new T.Vector3(x,y,-1)).sub(o).normalize();
    rc.set(o,d);const h=rc.intersectObjects(hits,false)[0];
    if(!h||h.point.distanceTo(o)>1.6)return null;
    const n=h.face.normal.clone().transformDirection(h.object.matrixWorld);
    return bike.worldToLocal(h.point.clone().addScaledVector(n,.006));
  };
  const rows=[];
  for(let y=.44;y<=.96;y+=.02){const r=[-.03,0,.03].map(x=>at(x,y));if(r.every(Boolean))rows.push(r)}
  if(rows.length>2){
    const pos=[],uv=[],idx=[];
    rows.forEach((r,i)=>r.forEach((p,j)=>{pos.push(p.x,p.y,p.z);uv.push(j/2,i/(rows.length-1))}));
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<2;j++){const a=i*3+j,b=a+1,c=a+3,d=c+1;idx.push(a,c,b,b,c,d)}
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();
    const s=new T.Mesh(g,carbon);carbon.side=T.DoubleSide;bike.add(s);
  }
  const rack=mat(0x0c0c0d,.6,.4);
  const tube=(pts,r=.009)=>{const t=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),false,'catmullrom',.02),40,r,8),rack);t.castShadow=true;bike.add(t)};
  const top=(x,z)=>{
    const o=bike.localToWorld(new T.Vector3(x,1.4,z)),d=bike.localToWorld(new T.Vector3(x,.4,z)).sub(o).normalize();
    rc.set(o,d);const h=rc.intersectObjects(hits,false)[0];return h?bike.worldToLocal(h.point.clone()).y:.7;
  };
  const zs=[.8,.86,.92,.98],X=.105,lift=.045;
  for(const s of sides){
    tube(zs.map(z=>[s*X,top(s*X,z)+lift,z]));
    for(const z of [zs[0],zs[2]])tube([[s*X,top(s*X,z),z],[s*X,top(s*X,z)+lift,z]],.007);
  }
  for(const z of [.82,.88,.94]){const y=top(0,z)+lift;tube([[-X,top(-X,z)+lift,z],[0,y+.005,z],[X,top(X,z)+lift,z]],.007)}
  const plate=new T.Mesh(new T.PlaneGeometry(.2,.1),M.plate);plate.position.set(0,.4,1.105);plate.rotation.y=PI;bike.add(plate);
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
