// East, elevation, south in metres. Local origin in data.origin (121.5826°E 23.9834°N, Hualien to Jian).
// Generated from OSM contributors (ODbL), AWS Terrain Tiles and NLSC PHOTO2 aerial imagery (tools/build.py).
import * as T from 'three';

// Triangle lookup uses two spatial grids. Near-road triangles are much finer
// than the DTM, so a single cell size would waste memory or slow down driving.
function makeHeight(vertices,indices,near=224){
 const edge=near*4,far=128,split=near*near,total=split+far*far;
 const offset=new Uint32Array(total+1);
 let entries;
 function mark(pass){
  for(let k=0;k<indices.length;k+=3){
   const a=4*indices[k], b=4*indices[k+1], c=4*indices[k+2];
   const x=Math.min(vertices[a],vertices[b],vertices[c]),X=Math.max(vertices[a],vertices[b],vertices[c]);
   const z=Math.min(vertices[a+2],vertices[b+2],vertices[c+2]),Z=Math.max(vertices[a+2],vertices[b+2],vertices[c+2]);
   for(let level=0;level<2;level++){
    if(level && Math.max(-x,X,-z,Z)<edge)continue;
    if(!level && Math.max(x,-X,z,-Z)>edge)continue;
    const n=level?far:near,s=level?96:8,L=level?split:0;
    const left=Math.max(0,Math.floor(x/s)+n/2),right=Math.min(n-1,Math.floor(X/s)+n/2);
    const top=Math.max(0,Math.floor(z/s)+n/2),bottom=Math.min(n-1,Math.floor(Z/s)+n/2);
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
     const id=L+j*n+i;
     if(!pass)offset[id+1]++;
     else entries[offset[id]++]=k;
    }
   }
  }
 }
 mark(false);
 for(let i=0;i<total;i++)offset[i+1]+=offset[i];
 entries=new Uint32Array(offset[total]);
 mark(true);
 offset.copyWithin(1,0,total);offset[0]=0;
 return function height(x,z){
  x=Math.max(-5999.99,Math.min(5999.99,x));
  z=Math.max(-5999.99,Math.min(5999.99,z));
  const level=Math.max(Math.abs(x),Math.abs(z))>=edge;
  const n=level?far:near,s=level?96:8;
  const id=(level?split:0)+(Math.floor(z/s)+n/2)*n+Math.floor(x/s)+n/2;
  let best=-Infinity, fallback=0;
  for(let i=offset[id];i<offset[id+1];i++){
   const k=entries[i],a=4*indices[k],b=4*indices[k+1],c=4*indices[k+2];
   const ax=vertices[a],az=vertices[a+2],dx=x-ax,dz=z-az;
   const bx=vertices[b]-ax,bz=vertices[b+2]-az,cx=vertices[c]-ax,cz=vertices[c+2]-az;
   const det=bx*cz-bz*cx;
   const u=(dx*cz-dz*cx)/det,v=(dz*bx-dx*bz)/det,w=1-u-v;
   const score=Math.min(u,v,w);
   if(score<=best)continue;
   const y=vertices[a+3]*w+vertices[b+3]*u+vertices[c+3]*v;
   if(score>=-1e-6)return y;
   best=score;fallback=y;
  }
  return fallback;
 };
}

async function resource(path){
 const r=await fetch(path);
 if(!r.ok)throw Error(path+' '+r.status);
 return path.endsWith('.json')?r.json():r.arrayBuffer();
}
export async function loadGeo(id){
 const path='hualien/';
 const [data,raw,ortho]=await Promise.all([
  resource(path+'data.json'),resource(path+'relief.bin'),new T.TextureLoader().loadAsync(path+'ortho.jpg')
 ]);
 ortho.colorSpace=T.SRGBColorSpace;
 ortho.anisotropy=8;
 const [count,faces]=new Uint32Array(raw,0,2);
 const vertices=new Float32Array(raw,8,count*4),indices=new Uint32Array(raw,8+16*count,faces*3);
 const size=data.orthoSize||2048;
 const position=new Float32Array(count*3),uv=new Float32Array(count*2);
 for(let i=0;i<count;i++){
  let j=i*4;
  position[i*3]=vertices[j]; position[i*3+1]=vertices[j+1];position[i*3+2]=vertices[j+2];
  uv[i*2]=.5+vertices[j]/size;uv[i*2+1]=.5-vertices[j+2]/size;
 }
 const terrain=new T.BufferGeometry();
 terrain.setIndex(new T.BufferAttribute(indices,1));
 terrain.setAttribute('position',new T.BufferAttribute(position,3));
 terrain.setAttribute('uv',new T.BufferAttribute(uv,2));
 terrain.computeVertexNormals();
 return {origin:[121.5826,23.9834],parking:[],buildings:[],...data,id,orthoSize:size,ortho,terrain,height:makeHeight(vertices,indices,640)};
}
