// Frontages for every named shop, service, school, hospital, hotel and sight from OSM. Built lazily around the player.
import * as T from 'three';
const {atan2,hypot,min,max}=Math;
const SHOW=280,HIDE=380;

const stripes=(c,w,h,cols,y,th)=>cols.forEach((col,i)=>{c.fillStyle=col;c.fillRect(0,y+i*th,w,th)});
const mid=c=>{c.textAlign='center';c.textBaseline='middle'};
const FILL={moto:'#8a1c1c',herb:'#3a5a2a',gov:'#2d4a6b',hair:'#7a2a5a',helmet:'#202020',optician:'#0f5a8a',watch:'#1f1f1f',parking:'#0a4aa0',police:'#16397a',bank:'#0b5d57',restaurant:'#8a2b1a',cafe:'#5a3d2b',pharmacy:'#1f7a4a',generic:'#7d1f1f',school:'#0b5d3b',hotel:'#1b2a49',attraction:'#6b4a2b',temple:'#8a1c1c',post:'#1b8a3a',formosa:'#e60012','85c':'#e60012',sushiro:'#e60012',daiso:'#e4002b'};
const INK={herb:'#f4e7c6',helmet:'#f2c230',watch:'#e0c27a',police:'#ffffff',hotel:'#e7c36a',attraction:'#f4e7c6',temple:'#f1cf6a'};
const BRAND={
 '7-11':(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);stripes(c,w,h,['#f58220','#00844a','#ee2e24'],h-66,22);mid(c);c.font='bold 150px Arial';c.fillStyle='#f58220';c.fillText('7',300,92);c.fillStyle='#00844a';c.font='bold 118px Arial';c.fillText('-ELEVEN',620,98)},
 familymart:(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);stripes(c,w,h,['#00a63f','#0072bc'],0,28);stripes(c,w,h,['#0072bc','#00a63f'],h-56,28);mid(c);c.font='bold 118px Arial';c.fillStyle='#0072bc';c.fillText('Family',330,130);c.fillStyle='#00a63f';c.fillText('Mart',700,130)},
 pxmart:(c,w,h)=>{c.fillStyle='#0c4ca3';c.fillRect(0,0,w,h);c.fillStyle='#f58220';c.fillRect(0,h-34,w,34);mid(c);c.fillStyle='#fff';c.font='bold 130px sans-serif';c.fillText('全聯福利中心',w/2,110);c.font='bold 42px Arial';c.fillStyle='#ffd2a3';c.fillText('PX Mart',w/2,h-62)},
 mcdonalds:(c,w,h)=>{c.fillStyle='#da291c';c.fillRect(0,0,w,h);c.fillStyle='#ffc72c';c.font='bold 220px Arial';mid(c);c.fillText('M',250,120);c.fillStyle='#fff';c.font='bold 120px sans-serif';c.fillText('麥當勞',640,128)},
 kfc:(c,w,h)=>{c.fillStyle='#e4002b';c.fillRect(0,0,w,h);mid(c);c.fillStyle='#fff';c.font='italic bold 170px Arial';c.fillText('KFC',330,125);c.font='bold 100px sans-serif';c.fillText('肯德基',730,128)},
 watsons:(c,w,h)=>{c.fillStyle='#00a6a1';c.fillRect(0,0,w,h);mid(c);c.fillStyle='#fff';c.font='bold 130px sans-serif';c.fillText('屈臣氏',330,120);c.font='bold 76px Arial';c.fillText('Watsons',760,130)},
 cosmed:(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);mid(c);c.fillStyle='#e5007e';c.font='bold 130px sans-serif';c.fillText('康是美',w/2,128)},
 cpc:(c,w,h,s)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);stripes(c,w,h,['#005bac','#00a63f'],0,30);mid(c);c.fillStyle='#005bac';c.font='bold 110px sans-serif';c.fillText(s.name.includes('中油')?'台灣中油':s.name,w/2-70,138,w-380);c.fillStyle='#00a63f';c.font='bold 90px Arial';c.fillText('CPC',w/2+340,140)},
 kn:(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);c.fillStyle='#e60012';c.fillRect(0,0,w,34);mid(c);c.fillStyle='#e60012';c.font='bold 120px sans-serif';c.fillText('光南',w/2-150,130);c.fillStyle='#0b3d91';c.font='bold 62px sans-serif';c.fillText('批發廣場',w/2+130,110);c.font='bold 44px Arial';c.fillText('KUANG NAN',w/2+130,175)},
 baodao:(c,w,h,s)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);c.fillStyle='#e60012';c.fillRect(0,0,w,34);mid(c);
  if(/鐘錶|鐘表/.test(s.name)){
   c.fillStyle='#0b3d91';c.font='bold 112px sans-serif';c.fillText('寶島',165,130);c.fillStyle='#e60012';c.fillText('鐘錶',390,130);
   c.fillStyle='#0a4a2e';c.fillRect(580,58,400,170);c.strokeStyle='#e0c27a';c.lineWidth=4;c.strokeRect(588,66,384,154);
   c.fillStyle='#e0c27a';c.beginPath();c.moveTo(700,108);c.lineTo(712,78);c.lineTo(740,100);c.lineTo(780,70);c.lineTo(820,100);c.lineTo(848,78);c.lineTo(860,108);c.closePath();c.fill();
   for(const x of [712,780,848]){c.beginPath();c.arc(x,70,7,0,7);c.fill()}
   c.fillRect(700,112,160,10);c.font='bold 62px serif';c.fillText('ROLEX',780,172);
  }else{c.fillStyle='#0b3d91';c.font='bold 128px sans-serif';c.fillText('寶島',w/2-215,140);c.fillStyle='#e60012';c.fillText(s.name.replace('寶島',''),w/2+150,140)}},
 rolex:(c,w,h)=>{c.fillStyle='#0a3a24';c.fillRect(0,0,w,h);mid(c);c.fillStyle='#e0c27a';c.font='bold 118px serif';c.fillText('ROLEX',w/2,128)},
 parking:(c,w,h,s)=>{c.fillStyle='#0a4aa0';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.fillRect(34,34,188,188);c.fillStyle='#0a4aa0';mid(c);c.font='bold 170px Arial';c.fillText('P',128,134);c.fillStyle='#fff';c.font='bold 84px sans-serif';c.fillText(s.name.replace(/^\(.*?\)\s*/,''),w/2+130,128,w-300)},
 gogoro:(c,w,h)=>{c.fillStyle='#00c389';c.fillRect(0,0,w,h);mid(c);c.fillStyle='#fff';c.font='bold 150px Arial';c.fillText('Gogoro',w/2,128)},
 cht:(c,w,h)=>{c.fillStyle='#0072bc';c.fillRect(0,0,w,h);mid(c);c.fillStyle='#fff';c.font='bold 130px sans-serif';c.fillText('中華電信',w/2-60,120);c.font='bold 60px Arial';c.fillText('Chunghwa Telecom',w/2+10,205)},
 hilife:(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);c.fillStyle='#e60012';c.fillRect(0,0,w,30);mid(c);c.fillStyle='#005bac';c.font='bold 120px Arial';c.fillText('Hi-Life',w/2,140)},
 okmart:(c,w,h)=>{c.fillStyle='#e60012';c.fillRect(0,0,w,h);mid(c);c.fillStyle='#fff';c.font='bold 150px Arial';c.fillText('OK mart',w/2,128)},
 carrefour:(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);mid(c);c.fillStyle='#0b3d91';c.font='bold 120px sans-serif';c.fillText('家樂福',w/2-80,128);c.fillStyle='#e60012';c.font='bold 70px Arial';c.fillText('Carrefour',w/2+330,134)},
 rtmart:(c,w,h)=>{c.fillStyle='#e60012';c.fillRect(0,0,w,h);mid(c);c.fillStyle='#fff';c.font='bold 140px sans-serif';c.fillText('大潤發',w/2,128)},
 costco:(c,w,h)=>{c.fillStyle='#e31837';c.fillRect(0,0,w,h);mid(c);c.fillStyle='#fff';c.font='bold 150px Arial';c.fillText('COSTCO',w/2,128)},
 starbucks:(c,w,h)=>{c.fillStyle='#00704a';c.fillRect(0,0,w,h);mid(c);c.fillStyle='#fff';c.font='bold 100px Arial';c.fillText('STARBUCKS COFFEE',w/2,128,w-60)},
 mos:(c,w,h)=>{c.fillStyle='#d6001c';c.fillRect(0,0,w,h);mid(c);c.fillStyle='#fff';c.font='bold 130px sans-serif';c.fillText('MOS 摩斯漢堡',w/2,128,w-60)},
 hospital:(c,w,h,s)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);c.fillStyle='#d6001c';c.fillRect(0,0,w,26);c.fillRect(56,70,30,110);c.fillRect(16,110,110,30);mid(c);c.fillStyle='#0a4a8a';c.font='bold 100px sans-serif';c.fillText(s.name,w/2+70,135,w-240)}
};
const LAND={
 jasper:(c,w,h)=>{const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#0e1a2e');g.addColorStop(1,'#1d2f4d');c.fillStyle=g;c.fillRect(0,0,w,h);
  c.strokeStyle='#d8b56a';c.lineWidth=5;c.strokeRect(16,16,w-32,h-32);c.lineWidth=2;c.strokeRect(26,26,w-52,h-52);mid(c);
  c.fillStyle='#e9cf8f';c.font='bold 104px serif';c.fillText('潔西艾美酒店',w/2,98);
  c.font='600 46px Georgia,serif';c.fillStyle='#f4e7c6';c.fillText('J A S P E R   H O T E L   H U A L I E N',w/2,172);
  c.fillStyle='#d8b56a';c.fillRect(w/2-120,208,240,3)},
 hualienhosp:(c,w,h)=>{c.fillStyle='#f6faf7';c.fillRect(0,0,w,h);c.fillStyle='#0a6b43';c.fillRect(0,0,w,22);c.fillRect(0,h-22,w,22);
  c.fillStyle='#d6001c';c.fillRect(56,70,36,116);c.fillRect(16,110,116,36);mid(c);
  c.fillStyle='#0a6b43';c.font='bold 62px sans-serif';c.fillText('衛生福利部',w/2+90,66,w-240);c.fillStyle='#0a3d6b';c.font='bold 112px sans-serif';c.fillText('花蓮醫院',w/2+90,152,w-240)}
};
const tex=new Map();
function fascia(s){
 s.land=/艾美/.test(s.name)?'jasper':/^衛生福利部花蓮醫院$|^花蓮醫院$/.test(s.name)?'hualienhosp':null;const k=s.key+'|'+s.name;let t=tex.get(k);if(t){t.users++;return t}
 const c=document.createElement('canvas');c.width=1024;c.height=256;const x=c.getContext('2d');
 (LAND[s.land]||BRAND[s.key]||((x,w,h)=>{x.fillStyle=FILL[s.key]||'#7d1f1f';x.fillRect(0,0,w,h);x.fillStyle=INK[s.key]||'#fff';mid(x);x.font='bold 110px sans-serif';x.fillText(s.name,w/2,128,w-80);x.strokeStyle='rgba(255,255,255,.35)';x.lineWidth=8;x.strokeRect(14,14,w-28,h-28)}))(x,1024,256,s);
 x.strokeStyle='rgba(0,0,0,.25)';x.lineWidth=6;x.strokeRect(3,3,1018,250);
 t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.users=1;t.key=k;tex.set(k,t);return t;
}
function release(t){if(--t.users<=0){t.dispose();tex.delete(t.key)}}
function window_(){
 const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');
 x.fillStyle='#f4f1dd';x.fillRect(0,0,512,128);
 x.fillStyle='#c9d6dc';for(let i=0;i<5;i++)x.fillRect(12+i*100,10,88,108);
 x.fillStyle='#d6a24a';x.fillRect(0,92,512,10);
 for(let i=0;i<24;i++){x.fillStyle=['#d9392b','#2d7bd1','#f0c230','#3a9a4a','#e08a2e'][i%5];x.fillRect(6+i*21,50+(i*7)%30,14,22)}
 x.fillStyle='#2a2f33';for(let i=0;i<=5;i++)x.fillRect(i*100+2,0,8,128);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
const NOWIN=new Set(['gov','parking','police','school','hospital','attraction','temple','hotel','post','bank']);
const BLADE=new Set(['7-11','familymart','hilife','okmart','mcdonalds','kfc','watsons','cosmed','pxmart','starbucks','mos','cht']);
const BIG=new Set(['pxmart','carrefour','rtmart','costco','cpc','formosa']);

export function makeShops(scene,geo){
 const group=new T.Group(),litF=new Set(),win=window_();
 const litW=new T.MeshStandardMaterial({map:win,emissiveMap:win,emissive:0xffffff,emissiveIntensity:.3,roughness:.3});
 const dark=new T.MeshStandardMaterial({color:0x2a2a2c,roughness:.8}),metal=new T.MeshStandardMaterial({color:0x777a80,metalness:.6,roughness:.5}),canopyM=new T.MeshStandardMaterial({color:0xd9d6cc,roughness:.7});
 const list=geo.shops||[],active=new Map(),byId=new Map((geo.buildings||[]).map(b=>[b.id,b]));
 let clock=0;
 function create(s){
  const g=new T.Group(),[A,B]=s.edge,ex=B[0]-A[0],ez=B[1]-A[1],len=hypot(ex,ez);
  let nx=-ez/len,nz=ex/len;
  if(nx*(A[0]-s.x)+nz*(A[1]-s.z)<0){nx=-nx;nz=-nz}                 // outward normal (away from the site centre)
  const mx=A[0]+ex*s.frac,mz=A[1]+ez*s.frac,gy=geo.height(mx,mz),yaw=atan2(nx,nz);
  const b=s.id&&byId.get(s.id),H=b?b.height:s.h||9;
  const t=fascia(s),mat=new T.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.25,roughness:.6});
  litF.add(mat);
  if(s.big){                                                        // campus / large site: free-standing board by the road
   const L=!!s.land,w=L?9:4.2,h=L?2.25:1.1,ph=L?2.4:2.2,px=mx+nx*1.6,pz=mz+nz*1.6,py=geo.height(px,pz);
   const face=new T.Mesh(new T.PlaneGeometry(w,h),mat);face.position.set(px+nx*.08,py+ph+(L?.5:0),pz+nz*.08);face.rotation.y=yaw;g.add(face);
   const back=new T.Mesh(new T.BoxGeometry(w+.2,h+.2,.14),dark);back.position.set(px,py+ph+(L?.5:0),pz);back.rotation.y=yaw;g.add(back);
   for(const k of [-1,1]){const p=new T.Mesh(new T.CylinderGeometry(.09,.09,ph+(L?1:.5),8),metal);p.position.set(px-nz*k*(w/2-.3),py+(ph+(L?1:.5))/2,pz+nx*k*(w/2-.3));g.add(p)}
  }else{
   const brandBig=BIG.has(s.key),w=min(len*(s.frac===.5?.94:.46),brandBig?11:7.5),h=w/4;
   const fy=gy+max(2.2+h/2,min(3.25+h/2,H-h/2-.05));
   const face=new T.Mesh(new T.PlaneGeometry(w,h),mat);face.position.set(mx+nx*.2,fy,mz+nz*.2);face.rotation.y=yaw;g.add(face);
   const back=new T.Mesh(new T.BoxGeometry(w+.2,h+.2,.18),dark);back.position.set(mx+nx*.04,fy,mz+nz*.04);back.rotation.y=yaw;g.add(back);
   if(!NOWIN.has(s.key)){
    const ww=min(w*.95,len*.85);
    const gl=new T.Mesh(new T.PlaneGeometry(ww,2.3),litW);gl.position.set(mx+nx*.14,gy+1.45,mz+nz*.14);gl.rotation.y=yaw;g.add(gl);
    const can=new T.Mesh(new T.BoxGeometry(ww,.14,1.1),canopyM);can.position.set(mx+nx*.6,gy+2.85,mz+nz*.6);can.rotation.y=yaw;g.add(can);
   }
   if(BLADE.has(s.key)||brandBig){
    const bm=[dark,dark,dark,dark,mat,mat],tx=-nz,tz=nx;
    const bl=new T.Mesh(new T.BoxGeometry(.12,1.1,1.1),bm);bl.position.set(mx-ex/len*w/2+nx*.9,gy+3.9,mz-ez/len*w/2+nz*.9);bl.rotation.y=yaw+Math.PI/2;g.add(bl);
    if(brandBig){
     const px=mx+nx*6.5+tx*w*.45,pz=mz+nz*6.5+tz*w*.45,py=geo.height(px,pz);
     const pole=new T.Mesh(new T.CylinderGeometry(.12,.14,7,10),metal);pole.position.set(px,py+3.5,pz);g.add(pole);
     const sg=new T.Mesh(new T.BoxGeometry(3.2,.8,.2),[dark,dark,dark,dark,mat,mat]);sg.position.set(px,py+7.4,pz);sg.rotation.y=yaw;g.add(sg);
    }
   }
  }
  group.add(g);return {g,mat,t};
 }
 function drop(o){group.remove(o.g);o.g.traverse(m=>{if(m.isMesh)m.geometry.dispose()});litF.delete(o.mat);o.mat.dispose();release(o.t)}
 function refresh(car){
  list.forEach((s,i)=>{
   const d=hypot(s.x-car.x,s.z-car.z),o=active.get(i);
   if(d<SHOW&&!o)active.set(i,create(s));
   else if(d>HIDE&&o){drop(o);active.delete(i)}
  });
 }
 scene.add(group);
 return {group,count:list.length,get active(){return active.size},
  update(e,car,dt=0){
   const n=e.night||0;clock-=dt;
   if(car&&clock<=0){clock=.7;refresh(car)}
   for(const m of litF)m.emissiveIntensity=.22+n*1.5;litW.emissiveIntensity=.3+n*1.3;
  }};
}
