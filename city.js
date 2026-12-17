// City fabric: every OSM building beyond the detailed set plus street-front infill plots, merged into 300 m chunks.
import * as T from 'three';
const {floor,hypot,sin}=Math;
const TINTS=[0xf1ede2,0xe4dcc8,0xd2cdc2,0xece1c9,0xdad5c9,0xc4c9c7,0xe9d6c0,0xd9e0d8,0xf4efe6,0xcfc3b0],ROOFS=[0x8a8884,0x7b7a76,0x9a948a,0x6f7378,0x857d73,0xa0623f];

function textures(){
 const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
 x.fillStyle='#e8e4d8';x.fillRect(0,0,128,128);
 for(let i=0;i<500;i++){const g=190+(sin(i*12.9898)*43758.5453%1+1)%1*40|0;x.fillStyle='rgba('+g+','+g+','+(g-10)+',.18)';x.fillRect((i*37)%128,(i*91)%128,3,3)}
 x.fillStyle='rgba(60,58,52,.28)';x.fillRect(0,124,128,4);              // floor line
 x.fillStyle='#bdb7a6';x.fillRect(26,26,76,78);                          // sill / frame
 x.fillStyle='#46525c';x.fillRect(31,31,66,63);                          // glass
 x.fillStyle='#6f7e89';x.fillRect(31,31,66,22);
 x.fillStyle='#bdb7a6';x.fillRect(62,31,4,63);x.fillRect(24,100,80,6);   // mullion, ledge
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
 const e=document.createElement('canvas');e.width=e.height=128;const y=e.getContext('2d');
 y.fillStyle='#000';y.fillRect(0,0,128,128);y.fillStyle='#fff';y.fillRect(31,31,66,63);
 const emissive=new T.CanvasTexture(e);emissive.wrapS=emissive.wrapT=T.RepeatWrapping;
 return {map,emissive};
}

export async function makeCity(parent,geo,barriers){
 let list=[];
 try{const r=await fetch('hualien/city.json');if(r.ok)list=await r.json()}catch{}
 if(!list.length)return {update(){}};
 const {map,emissive}=textures();
 const wallMat=new T.MeshStandardMaterial({map,emissiveMap:emissive,emissive:0xffb25a,emissiveIntensity:0,vertexColors:true,roughness:.92,side:T.DoubleSide});
 const roofMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.95,side:T.DoubleSide});
 const chunks=new Map(),col=new T.Color();
 const get=k=>{let c=chunks.get(k);if(!c){c={w:{p:[],n:[],u:[],c:[],i:[]},r:{p:[],n:[],c:[],i:[]}};chunks.set(k,c)}return c};
 list.forEach((b,bi)=>{
  const h=b[0]/10,pts=[];
  for(let k=1;k<b.length;k+=2)pts.push([b[k]/10,b[k+1]/10]);
  const n=pts.length;if(n<3)return;
  let cx=0,cz=0,area=0;
  for(let i=0;i<n;i++){const a=pts[i],q=pts[(i+1)%n];cx+=a[0];cz+=a[1];area+=a[0]*q[1]-q[0]*a[1]}
  cx/=n;cz/=n;
  const flip=area<0?-1:1,base=Math.min(geo.height(cx,cz),geo.height(pts[0][0],pts[0][1]))-.15,top=base+h,bottom=base-2.6;
  const c=get(floor(cx/300)+','+floor(cz/300)),W=c.w;
  col.setHex(TINTS[bi%TINTS.length]);
  for(let i=0;i<n;i++){
   const a=pts[i],q=pts[(i+1)%n],dx=q[0]-a[0],dz=q[1]-a[1],len=hypot(dx,dz);
   if(len<.25)continue;
   barriers.push([a[0],a[1],q[0],q[1]]);
   const nx=dz/len*flip,nz=-dx/len*flip,o=W.p.length/3,u=len/3.4;
   W.p.push(a[0],bottom,a[1],q[0],bottom,q[1],q[0],top,q[1],a[0],top,a[1]);
   for(let k=0;k<4;k++){W.n.push(nx,0,nz);W.c.push(col.r,col.g,col.b)}
   const v0=(bottom-base)/3.2,v1=h/3.2;
   W.u.push(0,v0,u,v0,u,v1,0,v1);
   W.i.push(o,o+1,o+2,o,o+2,o+3);
  }
  const R=c.r,ro=R.p.length/3,tri=T.ShapeUtils.triangulateShape(pts.map(p=>new T.Vector2(p[0],p[1])),[]);
  col.setHex(ROOFS[(bi*7)%ROOFS.length]);
  pts.forEach(p=>{R.p.push(p[0],top+.05,p[1]);R.n.push(0,1,0);R.c.push(col.r,col.g,col.b)});
  for(const t of tri)R.i.push(ro+t[0],ro+t[1],ro+t[2]);
 });
 const group=new T.Group();
 const mk=(a,mat,uv)=>{
  if(!a.i.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(a.p,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(a.n,3));
  g.setAttribute('color',new T.Float32BufferAttribute(a.c,3));
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(a.u,2));
  g.setIndex(a.p.length/3>65535?new T.Uint32BufferAttribute(a.i,1):new T.Uint16BufferAttribute(a.i,1));
  const m=new T.Mesh(g,mat);m.receiveShadow=false;group.add(m);
 };
 for(const c of chunks.values()){mk(c.w,wallMat,true);mk(c.r,roofMat,false)}
 parent.add(group);
 return {group,count:list.length,update(e){wallMat.emissiveIntensity=(e.night||0)*.9}};
}
