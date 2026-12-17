// Shaped road vehicles for the simulated traffic: sedan, SUV, minivan, scooter with rider.
// Each kind = tinted body geometry (instance colour) + fixed-colour trim geometry (glass, tyres, lights, rider).
import * as T from 'three';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
const {PI}=Math;

function paint(g,hex){
 g=g.index?g.toNonIndexed():g;
 const c=new T.Color(hex),n=g.attributes.position.count,a=new Float32Array(n*3);
 for(let i=0;i<n;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b}
 g.setAttribute('color',new T.BufferAttribute(a,3));return g;
}
// side profile (x = along car, y = up), extruded across the car and centred on the axle line
function prof(points,width,bevel=.05){
 const s=new T.Shape(points.map(p=>new T.Vector2(p[0],p[1])));
 const g=new T.ExtrudeGeometry(s,{depth:width-bevel*2,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:4});
 g.rotateY(-PI/2);g.computeBoundingBox();
 const b=g.boundingBox;g.translate(-(b.min.x+b.max.x)/2,0,0);return g;
}
const wheel=(x,z,r,w,tyre=0x151515,hub=0x9aa0a6)=>[
 paint(new T.CylinderGeometry(r,r,w,18).rotateZ(PI/2).translate(x,r,z),tyre),
 paint(new T.CylinderGeometry(r*.58,r*.58,w+.02,12).rotateZ(PI/2).translate(x,r,z),hub)];
const box=(w,h,d,x,y,z,col)=>paint(new T.BoxGeometry(w,h,d).translate(x,y,z),col);

function build(spec){
 const body=[prof(spec.lower,spec.W),prof(spec.roof,spec.W*.9)],trim=[prof(spec.cabin,spec.W*.94,.03)];
 trim[0]=paint(trim[0],0x182229);
 for(const z of spec.axles)for(const s of [-1,1])trim.push(...wheel(s*(spec.W/2-.12),z,spec.R,.24));
 const L=spec.L/2;
 for(const s of [-1,1]){
  trim.push(box(.4,.13,.06,s*(spec.W/2-.3),spec.lampY,L+.02,0xfff4d0));
  trim.push(box(.34,.12,.06,s*(spec.W/2-.28),spec.lampY+.02,-L-.02,0xc4161c));
 }
 trim.push(box(spec.W*.96,.2,.1,0,.46,L,0x25272a),box(spec.W*.96,.2,.1,0,.46,-L,0x25272a),box(.5,.12,.03,0,.55,-L-.06,0xe8e8e8));
 trim.push(box(spec.W*.62,.1,.02,0,spec.lampY-.02,L+.03,0x101214));      // grille
 return {body:mergeGeometries(body.map(g=>g.index?g.toNonIndexed():g).map(g=>{g.deleteAttribute('uv');return g})),
         trim:mergeGeometries(trim.map(g=>{g.deleteAttribute('uv');return g}))};
}

function scooter(){
 const body=[prof([[-.78,.42],[-.84,.76],[-.5,.88],[.18,.84],[.34,.56],[.5,.98],[.62,1.1],[.74,1.04],[.72,.5],[.56,.36],[-.4,.36]],.36,.04)];
 const trim=[box(.3,.1,.78,0,.92,-.4,0x131313),box(.36,.06,.06,0,1.17,.62,0x1a1a1a),box(.7,.04,.04,0,1.18,.62,0x222222)];
 trim.push(box(.16,.12,.05,0,1.0,.78,0xfff4d0),box(.16,.1,.05,0,.82,-.86,0xc4161c));
 trim.push(...wheel(0,.62,.26,.13),...wheel(0,-.6,.26,.15));
 // rider: legs, torso, arms, helmet
 const jacket=0x3a4552,pants=0x24272d;
 trim.push(paint(new T.CylinderGeometry(.075,.07,.55,8).translate(.12,.78,.02).rotateX(-.35),pants),paint(new T.CylinderGeometry(.075,.07,.55,8).translate(-.12,.78,.02).rotateX(-.35),pants));
 trim.push(paint(new T.CylinderGeometry(.18,.2,.62,10).translate(0,1.3,-.28).rotateX(.18),jacket));
 trim.push(paint(new T.CylinderGeometry(.05,.05,.58,6).rotateX(1.25).translate(.2,1.3,.12),jacket),paint(new T.CylinderGeometry(.05,.05,.58,6).rotateX(1.25).translate(-.2,1.3,.12),jacket));
 trim.push(paint(new T.SphereGeometry(.15,12,10).translate(0,1.76,-.18),0xe7e7e2));
 return {body:mergeGeometries(body.map(g=>{g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv');return g})),trim:mergeGeometries(trim.map(g=>{g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv');return g}))};
}

export function vehicleKinds(){
 return [
  {name:'sedan',weight:.36,...build({L:4.55,W:1.76,R:.32,axles:[1.4,-1.4],lampY:.72,
   lower:[[-2.25,.34],[-2.3,.74],[-2.1,.9],[-.6,.93],[.7,.95],[1.7,.84],[2.2,.7],[2.28,.48],[2.15,.34]],
   cabin:[[-1.3,.93],[-.95,1.43],[.5,1.43],[1.05,.95]],roof:[[-.98,1.42],[-.88,1.5],[.48,1.5],[.56,1.42]]})},
  {name:'suv',weight:.2,...build({L:4.65,W:1.84,R:.38,axles:[1.42,-1.42],lampY:.9,
   lower:[[-2.3,.44],[-2.33,.95],[-2.1,1.08],[1.2,1.1],[2,.98],[2.3,.8],[2.33,.52],[2.2,.44]],
   cabin:[[-2.15,1.08],[-2.05,1.62],[.9,1.62],[1.35,1.1]],roof:[[-2.08,1.6],[-2,1.7],[.88,1.7],[.95,1.6]]})},
  {name:'van',weight:.06,...build({L:4.9,W:1.9,R:.34,axles:[1.5,-1.5],lampY:.85,
   lower:[[-2.4,.42],[-2.45,1.2],[-2.3,1.3],[1.4,1.3],[2.1,1],[2.45,.75],[2.45,.47],[2.3,.42]],
   cabin:[[-2.3,1.25],[-2.25,1.95],[1,1.95],[1.55,1.3]],roof:[[-2.25,1.93],[-2.2,2.05],[.98,2.05],[1.05,1.93]]})},
  {name:'scooter',weight:.38,...scooter()}
 ];
}
