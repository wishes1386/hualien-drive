// Working traffic signals at every OSM traffic_signals node: two-phase cycle with yellow and all-red,
// mast-arm + pole heads facing each approach, red-light detection for the player and stop-line braking for simulated cars.
import * as T from 'three';
const {PI,atan2,hypot,min,max}=Math;
const G=34,Y=3,R=2,HALF=G+Y+R,CYCLE=HALF*2;

// state of approach group g at clock t -> [colour 0 green/1 yellow/2 red, seconds left in it]
export function phase(t,g){
 const v=(((t-g*HALF)%CYCLE)+CYCLE)%CYCLE;
 if(v<G)return [0,G-v];
 if(v<G+Y)return [1,G+Y-v];
 return [2,CYCLE-v];
}

function findArms(n,roads){
 const found=[];
 for(const r of roads){
  if(r.bridge)continue;
  const P=r.points,half=min((r.width||7)/2,9);
  for(let i=0;i<P.length-1;i++){
   const ax=P[i][0],az=P[i][2],dx=P[i+1][0]-ax,dz=P[i+1][2]-az,l2=dx*dx+dz*dz;
   if(!l2)continue;
   const t=max(0,min(1,((n.x-ax)*dx+(n.z-az)*dz)/l2));
   if(hypot(ax+dx*t-n.x,az+dz*t-n.z)>9)continue;
   const l=Math.sqrt(l2),ux=dx/l,uz=dz/l;
   if(t>.04)found.push([-ux,-uz,half]);
   if(t<.96)found.push([ux,uz,half]);
  }
 }
 const arms=[];
 for(const f of found){
  const o=arms.find(a=>a[0]*f[0]+a[1]*f[1]>.88);
  if(o){o[2]=max(o[2],f[2])}else arms.push([...f])
 }
 return arms.slice(0,6);
}

export function makeSignals(scene,geo){
 const sigs=[],heads=[];
 const up=new T.Vector3(0,1,0),q=new T.Quaternion(),p=new T.Vector3(),sc=new T.Vector3(1,1,1),m=new T.Matrix4();
 const poles=[],masts=[];
 for(const n of geo.signals||[]){
  const arms=findArms(n,geo.roads);
  if(arms.length<2)continue;
  const a0=atan2(arms[0][0],arms[0][1]);
  const s={x:n.x,z:n.z,y:n.y,arms:[],head:[]};
  for(const a of arms){
   const d=Math.abs(((atan2(a[0],a[1])-a0)%PI+PI)%PI);
   a.g=min(d,PI-d)<PI/4?0:1;
   const ax=a[0],az=a[1],half=a[2],rx=az,rz=-ax;           // right-hand side of drivers arriving along -arm
   const px=n.x+ax*10.5+rx*(half+1.1),pz=n.z+az*10.5+rz*(half+1.1),py=geo.height(px,pz);
   const mlen=min(half+.6,7.5);
   s.arms.push({ax,az,g:a.g});
   poles.push([px,py,pz]);
   masts.push([px,py+5.6,pz,-rx,-rz,mlen]);
   const yaw=atan2(ax,az);
   for(const [hx,hy,hz] of [[px-rx*mlen,py+5.15,pz-rz*mlen],[px+ax*.25+rx*.05,py+3.2,pz+az*.25+rz*.05]]){
    s.head.push(heads.length);heads.push({x:hx,y:hy,z:hz,yaw,g:a.g,s});
   }
  }
  s.st=[-1,-1];s.prev=new Array(arms.length).fill(0);
  s.off=((Math.sin(n.x*12.9898+n.z*78.233)*43758.5453)%1+1)%1*CYCLE;
  sigs.push(s);
 }
 const N=heads.length;
 const cylinder=new T.CylinderGeometry(.09,.11,1,10);cylinder.translate(0,.5,0);
 const metal=new T.MeshStandardMaterial({color:0x6e7178,roughness:.55,metalness:.6});
 const post=new T.InstancedMesh(cylinder,metal,max(1,poles.length));
 poles.forEach((v,i)=>{m.compose(p.set(v[0],v[1],v[2]),q.identity(),sc.set(1,5.8,1));post.setMatrixAt(i,m)});
 const beam=new T.BoxGeometry(1,.12,.12);beam.translate(.5,0,0);
 const mast=new T.InstancedMesh(beam,metal,max(1,masts.length));
 masts.forEach((v,i)=>{q.setFromAxisAngle(up,atan2(-v[4],v[3]));m.compose(p.set(v[0],v[1],v[2]),q,sc.set(v[5],1,1));mast.setMatrixAt(i,m)});
 sc.set(1,1,1);
 const box=new T.BoxGeometry(.36,1.05,.3);
 const housing=new T.InstancedMesh(box,new T.MeshStandardMaterial({color:0x1b1c1e,roughness:.5,metalness:.3}),max(1,N));
 const visor=new T.BoxGeometry(.4,.07,.2);visor.translate(0,0,.18);
 const lamp=new T.CircleGeometry(.125,18),halo=new T.CircleGeometry(.42,18);
 const dim=new T.InstancedMesh(lamp,new T.MeshBasicMaterial({}),max(1,N*3));
 const glow=new T.InstancedMesh(lamp,new T.MeshBasicMaterial({toneMapped:false}),max(1,N*3));
 const bloom=new T.InstancedMesh(halo,new T.MeshBasicMaterial({transparent:true,opacity:.34,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}),max(1,N*3));
 const DIM=[0x3b0a08,0x3b2c06,0x06341a].map(c=>new T.Color(c)),ON=[0xff2d1c,0xffb61a,0x2dff78].map(c=>new T.Color(c));
 const COL=[2,1,0]; // top to bottom: red, yellow, green  -> colour index
 const lampM=[],zero=new T.Matrix4().makeScale(0,0,0);
 heads.forEach((h,i)=>{
  q.setFromAxisAngle(up,h.yaw);
  m.compose(p.set(h.x,h.y,h.z),q,sc);housing.setMatrixAt(i,m);
  for(let k=0;k<3;k++){
   const o=new T.Vector3(0,.31-k*.31,.157).applyQuaternion(q).add(p.set(h.x,h.y,h.z));
   const lm=new T.Matrix4().compose(o,q,sc);lampM[i*3+k]=lm;
   dim.setMatrixAt(i*3+k,lm);dim.setColorAt(i*3+k,DIM[COL[k]]);
   glow.setColorAt(i*3+k,ON[COL[k]]);bloom.setColorAt(i*3+k,ON[COL[k]]);
   glow.setMatrixAt(i*3+k,zero);bloom.setMatrixAt(i*3+k,zero);
  }
 });
 const group=new T.Group();
 for(const o of [post,mast,housing,dim,glow,bloom]){o.frustumCulled=false;o.castShadow=false;group.add(o)}
 scene.add(group);

 const info={text:'',state:-1,dist:0,left:0,ran:0,msg:''};
 let clock=0,cool=0;
 const names=['綠燈','黃燈','紅燈'];
 function paint(s,g,colour){
  for(const hi of s.head){
   const h=heads[hi];if(h.g!==g)continue;
   for(let k=0;k<3;k++){
    const on=COL[k]===colour,mm=on?lampM[hi*3+k]:zero;
    glow.setMatrixAt(hi*3+k,mm);bloom.setMatrixAt(hi*3+k,mm);
   }
  }
  glow.instanceMatrix.needsUpdate=bloom.instanceMatrix.needsUpdate=true;
 }
 function update(dt,car){
  clock+=dt;cool=max(0,cool-dt);
  let best=null;
  for(const s of sigs){
   const t=clock+s.off;
   for(let g=0;g<2;g++){const [c]=phase(t,g);if(c!==s.st[g]){s.st[g]=c;paint(s,g,c)}}
   const dx=car.x-s.x,dz=car.z-s.z;
   if(dx*dx+dz*dz>90*90)continue;
   const fx=Math.sin(car.yaw),fz=-Math.cos(car.yaw);
   s.arms.forEach((a,i)=>{
    const along=dx*a.ax+dz*a.az,lat=Math.abs(dx*a.az-dz*a.ax);
    const prev=s.prev[i];s.prev[i]=along;
    if(lat>7)return;
    const heading=-(fx*a.ax+fz*a.az);                    // >0 when driving towards the junction along this approach
    if(heading<.7)return;
    const [c,left]=phase(t,a.g);
    if(prev>0&&along<=0&&prev<14&&c===2&&Math.abs(car.speed)>1.5&&!cool){info.ran++;info.msg='闖紅燈！';cool=6}
    if(along>0&&along<75&&(!best||along<best.dist))best={dist:along,c,left};
   });
  }
  if(best){info.state=best.c;info.dist=best.dist;info.left=best.left;info.text='前方號誌 '+names[best.c]+' '+Math.ceil(best.left)+' 秒 · '+Math.round(best.dist)+' m'}
  else{info.state=-1;info.text=''}
 }
 // Should a simulated car at (x,z) heading (dx,dz) stop? returns 0..1 speed factor.
 function factor(x,z,dx,dz){
  let f=1;
  for(const s of sigs){
   const ox=s.x-x,oz=s.z-z,d2=ox*ox+oz*oz;
   if(d2>28*28)continue;
   const d=Math.sqrt(d2);if(d<7)continue;
   if((ox*dx+oz*dz)/d<.8)continue;
   for(const a of s.arms){
    if(-(dx*a.ax+dz*a.az)<.8)continue;
    const c=s.st[a.g];if(c===0)continue;
    if(c===1&&d<14)continue;
    f=min(f,max(0,(d-8)/12));
   }
  }
  return f;
 }
 return {update,factor,info,count:sigs.length,group,sigs};
}
