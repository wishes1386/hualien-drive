// Rivers, streams and canals from OSM: a flowing water ribbon over a gravel bank strip (roads cut them, so bridges stay clear).
import * as T from 'three';

function ribbon(pts,half,lift){
 const pos=[],uv=[],idx=[];let len=0;
 for(let i=0;i<pts.length;i++){
  const a=pts[Math.max(i-1,0)],b=pts[Math.min(i+1,pts.length-1)];
  let dx=b[0]-a[0],dz=b[2]-a[2];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
  if(i)len+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][2]-pts[i-1][2]);
  const nx=-dz,nz=dx,[x,y,z]=pts[i];
  pos.push(x+nx*half,y+lift,z+nz*half,x-nx*half,y+lift,z-nz*half);
  uv.push(0,len/8,1,len/8);
  if(i<pts.length-1){const k=i*2;idx.push(k,k+2,k+1,k+1,k+2,k+3)}
 }
 return {pos,uv,idx};
}
function merge(parts){
 const pos=[],uv=[],idx=[];let o=0;
 for(const p of parts){pos.push(...p.pos);uv.push(...p.uv);for(const i of p.idx)idx.push(i+o);o+=p.pos.length/3}
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(idx);g.computeVertexNormals();return g;
}
function flowTexture(){
 const c=document.createElement('canvas');c.width=128;c.height=256;const x=c.getContext('2d');
 x.fillStyle='#4f8f9c';x.fillRect(0,0,128,256);
 for(let i=0;i<70;i++){x.strokeStyle=`rgba(${190+Math.random()*50|0},235,245,${.1+Math.random()*.22})`;x.lineWidth=1+Math.random()*2;
  const px=Math.random()*128,py=Math.random()*256;x.beginPath();x.moveTo(px,py);x.bezierCurveTo(px+8,py+20,px-8,py+40,px+4,py+60);x.stroke()}
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;return t;
}

export async function makeWater(parent){
 const data=await (await fetch('hualien/water.json')).json();
 const banks=[],waters=[];
 for(const s of data){
  banks.push(ribbon(s.pts,s.w/2+(s.w>10?4:1.6),.05));
  waters.push(ribbon(s.pts,s.w/2,.14));
 }
 const flow=flowTexture();
 const wm=new T.MeshStandardMaterial({map:flow,color:0xbfe3ea,roughness:.12,metalness:.15,transparent:true,opacity:.92,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
 const bm=new T.MeshStandardMaterial({color:0x8d8676,roughness:1,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const bank=new T.Mesh(merge(banks),bm),water=new T.Mesh(merge(waters),wm);
 bank.receiveShadow=water.receiveShadow=true;bank.frustumCulled=water.frustumCulled=false;bank.name='河岸';water.name='河水';
 parent.add(bank,water);
 return {group:[bank,water],count:data.length,update(e){flow.offset.y=-(performance.now()/1000)*.12;wm.emissive.setScalar((e?.night||0)*0)}};
}
