import * as T from 'three';
// Both panels use exactly the same 1,320 × 1,143.4 m ground rectangle.
export function compare({r,scene,geo,car,U,climate},world,flora,light){
 const canvas=document.getElementById('world'),ui=document.getElementById('hud');
 ui.hidden=true;document.getElementById('loader').remove();
 const w=900,h=780,span=1320,cx=-10,cz=39,half=span*h/(2*w);
 const a=new T.OrthographicCamera(-660,660,half,-half,.1,3000);
 a.position.set(cx,1860,cz);a.up.set(0,0,-1);a.lookAt(cx,0,cz);
 r.setSize(w*2,h*2);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.08;
 climate.hour(12);climate.mode(1,true);const e=climate.update(0);e.overview=true;
 world.update(a,e);flora(0,a,e,2);light(0,a,e,2,car);
 U.carPos.value.copy(car.group.position);U.carDir.value.set(0,0,-1);
 r.render(scene,a);
 const board=document.createElement('canvas');board.width=1920;board.height=1080;
 board.style.cssText='position:fixed;inset:0;width:100%;height:100%';
 const c=board.getContext('2d');c.fillStyle='#111614';c.fillRect(0,0,1920,1080);
 const label=(t,x,y,f,col='#fff7e9')=>{c.font=f;c.fillStyle=col;c.fillText(t,x,y)};
 label('陽明山・小油坑',46,64,'bold 40px "Songti TC",serif');
 label('竹子湖路　 /　台 2 甲',396,63,'21px sans-serif');
 label('25.17625° N     121.54290° E      ↑ N',1411,60,'18px Menlo, monospace');
 for(let i=0;i<2;i++){
  const x=45+930*i,y=153,unit=w/span;
  label(i?'02    正射影像　 /　內政部國土測繪中心 PHOTO2':'01    遊戲場景　 /　OSM 道路及建物・內政部 20 m DTM',x,y-24,'500 21px sans-serif','#ffd297');
  if(i){
   const image=geo.ortho.image,k=image.width/2048;
   c.drawImage(image,(1024+cx-660)*k,(1024+cz-half)*k,span*k,2*half*k,x,y,w,h)
  }else c.drawImage(canvas,x,y,w,h);
  c.save();c.translate(x+w/2,y+h/2);c.scale(unit,unit);c.translate(-cx,-cz);
  c.strokeStyle='#fc5';c.lineWidth=4.75;c.lineJoin='round';c.shadowColor='#0a1013';c.shadowBlur=5;
  c.beginPath();for(let [x,,z] of geo.route)c.lineTo(x,z);c.stroke();
  c.textAlign='center';c.textBaseline='middle';
  for(let [xx,zz,t] of [[-128,98,'A'],[151,-115,'B'],[132,69,'1'],[438,-75,'2'],[-310,-25,'3'],[495,191,'4']]){
   c.beginPath();c.arc(xx,zz,17,0,7);c.fillStyle=t==='A'||t==='B'?'#ffcc82':'#fff9ee';c.fill();
   c.shadowBlur=0;label(t,xx,zz+1,'bold 21px Arial','#141a16');c.shadowBlur=5;
  }
  c.restore();c.strokeStyle='white';c.lineWidth=3;c.beginPath();c.moveTo(x+25,y+h-31);c.lineTo(x+25+200*unit,y+h-31);c.stroke();
  label('200 m',x+26,y+h-42,'15px Menlo, monospace')
 }
 label('A　路線起點　　 B　終點　　　 1　小油坑橋　　　 2　小油坑停車場　　　 3　頂湖　　　 4　小油坑爆裂口',45,995,'22px sans-serif');
 label('兩圖均北向朝上，黃線為同一路線中心線，標記依座標疊加。地表著色亦參考右圖。　© OpenStreetMap contributors　／　內政部國土測繪中心',45,1041,'17px sans-serif','#babfb7');
 document.body.append(board);
}
