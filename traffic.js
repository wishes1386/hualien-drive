// Simulated traffic: density follows the Taipei clock (school/commute rush) and the live weather.
import * as T from 'three';
import {vehicleKinds} from './vehicles.js';
const MAX=160;
const SCOOT=[0xf2f2f0,0x2b2e33,0x8a1c1c,0x1f3d6b,0x9aa0a6,0xc9b27a,0x1b1b1b];
const COLORS=[0xf2f2f0,0xd9dbdd,0x2b2e33,0x8a1c1c,0x1f3d6b,0x9aa0a6,0xc9b27a,0x3b5b3f];
// 0..1 share of MAX cars on the road by hour of day.
export function density(h){
 const peak=(c,w)=>Math.exp(-(((h-c)/w)**2));
 return Math.min(1,.12+.88*peak(7.6,1.1)+.62*peak(12.2,1)+.9*peak(17.6,1.4));
}
export function level(d,rain){
 const v=d+rain*.18;
 return v>.72?['壅塞',3]:v>.45?['車多',2]:v>.22?['順暢',1]:['稀少',0];
}
function lane(r,sign){
 const pts=sign>0?r.points:r.points.slice().reverse(),off=Math.min(2.2,(r.width||6)*.25),out=[],cum=[0];
 for(let i=0;i<pts.length;i++){
  const a=pts[Math.max(i-1,0)],b=pts[Math.min(i+1,pts.length-1)];
  let dx=b[0]-a[0],dz=b[2]-a[2];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
  out.push([pts[i][0]-dz*off,pts[i][1],pts[i][2]+dx*off]);
  if(i)cum.push(cum[i-1]+Math.hypot(out[i][0]-out[i-1][0],out[i][2]-out[i-1][2]));
 }
 return {pts:out,cum,len:cum[cum.length-1]};
}
export function makeTraffic(scene,geo,signals){
 const lanes=[];
 for(const r of geo.roads){
  if(r.bridge||r.kind==='service'||r.points.length<3)continue;
  const mid=r.points[r.points.length>>1];let near=1e9;
  for(let i=0;i<geo.route.length;i+=6){const d=Math.hypot(geo.route[i][0]-mid[0],geo.route[i][2]-mid[2]);if(d<near)near=d}
  const boost=near<60?10:near<350?4:1;
  for(const s of r.oneway?[1]:[1,-1]){const l=lane(r,s);if(l.len>70)lanes.push({...l,w:(r.kind==='primary'?3:r.kind==='secondary'?2:1)*boost})}
 }
 const bag=[];lanes.forEach((l,i)=>{for(let k=0;k<l.w;k++)bag.push(i)});
 const kinds=vehicleKinds(),sets=kinds.map(k=>{
  const body=new T.InstancedMesh(k.body,new T.MeshStandardMaterial({roughness:.38,metalness:.45}),MAX);
  const trim=new T.InstancedMesh(k.trim,new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.25}),MAX);
  body.frustumCulled=trim.frustumCulled=false;return {body,trim,n:0};
 });
 const cars=[];
 for(let i=0;i<MAX;i++){
  const li=bag[Math.floor(Math.random()*bag.length)];
  let r=Math.random(),ki=0;while(ki<kinds.length-1&&r>kinds[ki].weight){r-=kinds[ki].weight;ki++}
  const S=sets[ki],slot=S.n++,scoot=kinds[ki].name==='scooter';
  cars.push({li,s:Math.random()*lanes[li].len,v:(scoot?8:7)+Math.random()*5,k:Math.random(),f:1,ki,slot});
  S.body.setColorAt(slot,new T.Color(scoot?SCOOT[i%SCOOT.length]:COLORS[i%COLORS.length]));
 }
 const group=new T.Group();for(const S of sets)group.add(S.body,S.trim);scene.add(group);
 const m=new T.Matrix4(),q=new T.Quaternion(),p=new T.Vector3(),sc=new T.Vector3(1,1,1),up=new T.Vector3(0,1,0),hide=new T.Matrix4().makeScale(0,0,0);
 const info={density:0,label:'',level:0,active:0};
 function update(dt,e){
  const d=density(e.hour),active=Math.round(MAX*d),slow=1-e.rain*.28-e.fog*.15,crowd=1-d*.38;
  info.density=d;[info.label,info.level]=level(d,e.rain);info.active=active;
  for(let i=0;i<MAX;i++){
   const c=cars[i],S=sets[c.ki];
   if(i>=active){S.body.setMatrixAt(c.slot,hide);S.trim.setMatrixAt(c.slot,hide);continue}
   const l=lanes[c.li];
   {const a=l.pts,j0=Math.max(1,Math.min(a.length-1,l.cum.findIndex(v=>v>=c.s)||1)),ax=a[j0][0]-a[j0-1][0],az=a[j0][2]-a[j0-1][2],al=Math.hypot(ax,az)||1;
    const f=signals?signals.factor(a[j0-1][0],a[j0-1][2],ax/al,az/al):1;c.f+=(f-c.f)*Math.min(1,dt*3)}
   c.s+=c.v*slow*crowd*c.f*dt;
   if(c.s>=l.len){c.li=bag[Math.floor(Math.random()*bag.length)];c.s=0}
   let j=1;const L=lanes[c.li];while(j<L.cum.length-1&&L.cum[j]<c.s)j++;
   const a=L.pts[j-1],b=L.pts[j],t=Math.max(0,Math.min(1,(c.s-L.cum[j-1])/((L.cum[j]-L.cum[j-1])||1)));
   p.set(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t);
   q.setFromAxisAngle(up,Math.atan2(b[0]-a[0],b[2]-a[2]));
   m.compose(p,q,sc);S.body.setMatrixAt(c.slot,m);S.trim.setMatrixAt(c.slot,m);
  }
  for(const S of sets)S.body.instanceMatrix.needsUpdate=S.trim.instanceMatrix.needsUpdate=true;
 }
 return {update,info,group};
}
