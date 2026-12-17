// Chain-store frontages from OSM: lit shop window, brand fascia, hanging blade sign and a roadside pylon for big stores.
import * as T from 'three';
const {atan2,hypot,min,max}=Math;

const stripes=(c,w,h,cols,y,th)=>cols.forEach((col,i)=>{c.fillStyle=col;c.fillRect(0,y+i*th,w,th)});
const BRAND={
 '7-11':(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);stripes(c,w,h,['#f58220','#00844a','#ee2e24'],h-66,22);
  c.textAlign='center';c.textBaseline='middle';c.font='bold 150px Arial';c.fillStyle='#f58220';c.fillText('7',300,92);c.fillStyle='#00844a';c.font='bold 118px Arial';c.fillText('-ELEVEN',620,98)},
 familymart:(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);stripes(c,w,h,['#00a63f','#0072bc'],0,28);stripes(c,w,h,['#0072bc','#00a63f'],h-56,28);
  c.textAlign='center';c.textBaseline='middle';c.font='bold 118px Arial';c.fillStyle='#0072bc';c.fillText('Family',330,130);c.fillStyle='#00a63f';c.fillText('Mart',700,130)},
 pxmart:(c,w,h)=>{c.fillStyle='#0c4ca3';c.fillRect(0,0,w,h);c.fillStyle='#f58220';c.fillRect(0,h-34,w,34);
  c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.font='bold 130px sans-serif';c.fillText('全聯福利中心',w/2,110);c.font='bold 42px Arial';c.fillStyle='#ffd2a3';c.fillText('PX Mart',w/2,h-62)},
 mcdonalds:(c,w,h)=>{c.fillStyle='#da291c';c.fillRect(0,0,w,h);c.fillStyle='#ffc72c';c.font='bold 220px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('M',250,120);c.fillStyle='#fff';c.font='bold 120px sans-serif';c.fillText('麥當勞',640,128)},
 kfc:(c,w,h)=>{c.fillStyle='#e4002b';c.fillRect(0,0,w,h);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.font='italic bold 170px Arial';c.fillText('KFC',330,125);c.font='bold 100px sans-serif';c.fillText('肯德基',730,128)},
 watsons:(c,w,h)=>{c.fillStyle='#00a6a1';c.fillRect(0,0,w,h);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.font='bold 130px sans-serif';c.fillText('屈臣氏',330,120);c.font='bold 76px Arial';c.fillText('Watsons',760,130)},
 cosmed:(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#e5007e';c.font='bold 130px sans-serif';c.fillText('康是美',w/2,128)},
 cpc:(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);stripes(c,w,h,['#005bac','#00a63f'],0,30);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#005bac';c.font='bold 120px sans-serif';c.fillText('台灣中油',w/2-70,138);c.fillStyle='#00a63f';c.font='bold 90px Arial';c.fillText('CPC',w/2+340,140)},
 hilife:(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);c.fillStyle='#e60012';c.fillRect(0,0,w,30);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#005bac';c.font='bold 120px Arial';c.fillText('Hi-Life',w/2,140)},
 okmart:(c,w,h)=>{c.fillStyle='#e60012';c.fillRect(0,0,w,h);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.font='bold 150px Arial';c.fillText('OK mart',w/2,128)},
 carrefour:(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#0b3d91';c.font='bold 120px sans-serif';c.fillText('家樂福',w/2-80,128);c.fillStyle='#e60012';c.font='bold 70px Arial';c.fillText('Carrefour',w/2+330,134)},
 rtmart:(c,w,h)=>{c.fillStyle='#e60012';c.fillRect(0,0,w,h);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.font='bold 140px sans-serif';c.fillText('大潤發',w/2,128)},
 costco:(c,w,h)=>{c.fillStyle='#e31837';c.fillRect(0,0,w,h);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.font='bold 150px Arial';c.fillText('COSTCO',w/2,128)}
};
const FILL={bank:'#0b5d57',restaurant:'#8a2b1a',cafe:'#5a3d2b',pharmacy:'#1f7a4a',clinic:'#2a6aa0',dentist:'#2a6aa0'};
function fascia(s){
 const c=document.createElement('canvas');c.width=1024;c.height=256;const x=c.getContext('2d');
 (BRAND[s.key]||((x,w,h)=>{x.fillStyle=FILL[s.key]||'#7d1f1f';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font='bold 110px sans-serif';x.fillText(s.name,w/2,128,w-80)}))(x,1024,256);
 x.strokeStyle='rgba(0,0,0,.25)';x.lineWidth=6;x.strokeRect(3,3,1018,250);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;
}
function window_(){
 const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');
 x.fillStyle='#f4f1dd';x.fillRect(0,0,512,128);
 x.fillStyle='#c9d6dc';for(let i=0;i<5;i++)x.fillRect(12+i*100,10,88,108);
 x.fillStyle='#d6a24a';x.fillRect(0,92,512,10);
 for(let i=0;i<24;i++){x.fillStyle=['#d9392b','#2d7bd1','#f0c230','#3a9a4a','#e08a2e'][i%5];x.fillRect(6+i*21,50+(i*7)%30,14,22)}
 x.fillStyle='#2a2f33';for(let i=0;i<=5;i++)x.fillRect(i*100+2,0,8,128);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}

export function makeShops(scene,geo){
 const group=new T.Group(),lit=[],litWin=[];
 const byId=new Map((geo.buildings||[]).map(b=>[b.id,b]));
 const win=window_();
 for(const s of geo.shops||[]){
  const [A,B]=s.edge,ex=B[0]-A[0],ez=B[1]-A[1],len=hypot(ex,ez);
  let nx=-ez/len,nz=ex/len;
  if(nx*(A[0]-s.x)+nz*(A[1]-s.z)<0){nx=-nx;nz=-nz}          // outward normal
  const mx=(A[0]+B[0])/2,mz=(A[1]+B[1])/2,gy=geo.height(mx,mz);
  const b=s.id&&byId.get(s.id),H=b?b.height:4.4,yaw=atan2(nx,nz);
  const big=['pxmart','carrefour','rtmart','costco','generic','cpc'].includes(s.key);
  const w=min(len*.94,big?11:8.5),h=w/4;
  const tex=fascia(s),mat=new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.25,roughness:.6});
  lit.push(mat);
  const face=new T.Mesh(new T.PlaneGeometry(w,h),mat);
  face.position.set(mx+nx*.2,gy+max(2.2+h/2,min(3.25+h/2,H-h/2-.05)),mz+nz*.12);face.rotation.y=yaw;group.add(face);
  const backing=new T.Mesh(new T.BoxGeometry(w+.2,h+.2,.18),new T.MeshStandardMaterial({color:0x2a2a2c,roughness:.8}));
  backing.position.set(mx+nx*.04,face.position.y,mz+nz*.04);backing.rotation.y=yaw;group.add(backing);
  // lit shopfront window
  const ww=min(len*.85,w*.95),wm=new T.MeshStandardMaterial({map:win,emissiveMap:win,emissive:0xffffff,emissiveIntensity:.35,roughness:.3});
  litWin.push(wm);
  const gl=new T.Mesh(new T.PlaneGeometry(ww,2.3),wm);gl.position.set(mx+nx*.14,gy+1.45,mz+nz*.1);gl.rotation.y=yaw;group.add(gl);
  // canopy over the entrance
  const can=new T.Mesh(new T.BoxGeometry(ww,.14,1.1),new T.MeshStandardMaterial({color:0xd9d6cc,roughness:.7}));
  can.position.set(mx+nx*.6,gy+2.85,mz+nz*.6);can.rotation.y=yaw;group.add(can);
  // blade sign at the corner, readable from the road both ways
  const tx=-nz,tz=nx,cx=A[0]+(ex/len)*.15,cz=A[1]+(ez/len)*.15;
  const blade=new T.Mesh(new T.BoxGeometry(.12,1.2,1.2),[new T.MeshStandardMaterial({color:0x333}),new T.MeshStandardMaterial({color:0x333}),new T.MeshStandardMaterial({color:0x333}),new T.MeshStandardMaterial({color:0x333}),mat,mat]);
  blade.position.set(cx+nx*.9,gy+3.9,cz+nz*.9);blade.rotation.y=yaw+Math.PI/2;group.add(blade);
  // roadside pylon sign for the big stores
  if(big||s.key==='7-11'){
   const px=mx+nx*(big?6.5:4.5)+tx*(len*.3),pz=mz+nz*(big?6.5:4.5)+tz*(len*.3),py=geo.height(px,pz);
   const pole=new T.Mesh(new T.CylinderGeometry(.12,.14,big?7:5,10),new T.MeshStandardMaterial({color:0x777a80,metalness:.6,roughness:.5}));
   pole.position.set(px,py+(big?3.5:2.5),pz);group.add(pole);
   const pw=big?3.2:2.4,sign=new T.Mesh(new T.BoxGeometry(pw,pw/4,.2),[new T.MeshStandardMaterial({color:0x222}),new T.MeshStandardMaterial({color:0x222}),new T.MeshStandardMaterial({color:0x222}),new T.MeshStandardMaterial({color:0x222}),mat,mat]);
   sign.position.set(px,py+(big?7.4:5.3),pz);sign.rotation.y=yaw;group.add(sign);
  }
 }
 scene.add(group);
 return {group,count:(geo.shops||[]).length,update(e){const n=e.night||0;for(const m of lit)m.emissiveIntensity=.22+n*1.5;for(const m of litWin)m.emissiveIntensity=.3+n*1.3}};
}
