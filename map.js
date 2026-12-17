function trace(c,pts,paint,width,fill=false){
 c.beginPath();for(const [x,,z] of pts)c.lineTo(x,z);
 c.strokeStyle=c.fillStyle=paint;c.lineWidth=width;if(fill)c.fill();else c.stroke()
}
export function mapping(geo,car){
 const wide=true;
 const half=wide?2600:700,unit=half/700;
 const base=document.createElement('canvas');base.width=base.height=1400;
 const c=base.getContext('2d');
 const terrain=c.createImageData(700,700);
 for(let i=0;i<700*700;i++){
  let h=geo.height((i%700*2-700)*unit,(Math.floor(i/700)*2-700)*unit);
  let f=22+Math.min(26,Math.max(0,h*.3))+(h%10<.45?9:0);
  terrain.data.set([f-4,f+3,f,255],4*i)
 }
 c.putImageData(terrain,0,0);c.drawImage(base,0,0,700,700,0,0,1400,1400);c.translate(700,700);c.scale(1/unit,1/unit);
 for(let p of geo.parking)trace(c,p,'#aaa48e',1,true);
 for(let b of geo.buildings)trace(c,b.points,'#726f65',1,true);
 for(let r of geo.roads)trace(c,r.points,r.kind==='primary'?'#eee8dc':'#a8aba1',Math.max(4,r.width));
 const map=document.getElementById('map').getContext('2d'),atlas=document.getElementById('atlas').getContext('2d');
 function draw(big){
  const c=big?atlas:map;
  c.save();c.clearRect(0,0,c.canvas.width,c.canvas.height);
  c.translate(big?340:220,big?265:220);
  if(!big){c.beginPath();c.arc(0,0,203,0,Math.PI*2);c.clip()}
  let s=big?(wide?.103:.465):(wide?1.18:.773);
  c.save();c.scale(s,s);
  if(!big)c.translate(-car.x,-car.z);
  c.globalAlpha=big?1:.85;c.fillStyle='#1b211e';c.fillRect(-6000,-6000,12000,12000);c.globalAlpha=1;
  c.drawImage(base,-half,-half,2*half,2*half);
  c.lineCap=c.lineJoin='round';
  trace(c,geo.route,'#654725',big?11/s:14);trace(c,geo.route,'#ffca79',big?6/s:9);
  const [x,,z]=geo.route.at(-1);
  c.save();c.translate(x,z);c.scale(.7/s,.7/s);c.translate(-x,-z);
  c.lineWidth=4;c.strokeStyle='#fff4eb';c.fillStyle='#ffbc65';
  c.beginPath();c.arc(x,z,11,0,Math.PI*2);c.fill();c.stroke();
  c.beginPath();c.moveTo(x,z-11);c.lineTo(x,z-43);c.lineTo(x+25,z-36);c.lineTo(x,z-26);c.fill();c.stroke();
  c.restore();
  if(big){
   c.scale(1/s,1/s);
   c.font='bold 21px sans-serif';c.textAlign='center';c.textBaseline='middle';
   geo.spawns.forEach(({x,z},i)=>{
    x*=s;z*=s;
    if(wide)x-=44;
    else if(Math.hypot(x-car.x*s,z-car.z*s)<36)x-=40;
    c.fillStyle='#ffce87';c.beginPath();c.arc(x,z,wide?20:15,0,7);c.fill();
    c.fillStyle='#282014';c.fillText(i+1,x,z)
   });
   if(wide){
    c.font='bold 23px sans-serif';c.fillStyle='#fff5de';
    c.fillText('小觀音棧',-15,220);c.fillText('指定終點',200,-215);
    c.fillText('↑ N',-276,-210);
   }
   c.scale(s,s);
   c.font='500 41px sans-serif';c.textAlign='left';c.lineWidth=6;c.strokeStyle='#1d2720';c.fillStyle='#fff5de';
   if(!wide)for(let [a,b,t] of [[-451,87,'頂湖'],[221,72,'小油坑橋'],[325,223,'小油坑爆裂口'],[-310,-363,'百拉卡公路'],[269,-162,'小油坑停車場'],[-85,186,'竹子湖路']]){c.strokeText(t,a,b);c.fillText(t,a,b)}
  }
  c.translate(car.x,car.z);c.scale(1/s,1/s);c.rotate(car.yaw);
  const beam=c.createRadialGradient(0,0,0,0,0,105);beam.addColorStop(0,'#ffdf9f8a');beam.addColorStop(1,'#ffdf9f00');
  c.beginPath();c.moveTo(0,0);c.arc(0,0,105,-2.18,-.96);c.fillStyle=beam;c.fill();
  c.beginPath();c.moveTo(0,-24);c.lineTo(16,17);c.lineTo(0,10);c.lineTo(-16,17);c.closePath();
  c.fillStyle='white';c.lineWidth=5;c.strokeStyle='#252620';c.stroke();c.fill();c.restore();
  if(!big){
   c.strokeStyle='#fff7eebb';c.lineWidth=3;c.beginPath();c.arc(0,0,202,0,Math.PI*2);c.stroke();
   c.strokeStyle='#fff8';c.lineWidth=1.3;
   for(let i=0;i<48;i++){
    c.rotate(Math.PI/24);
    c.beginPath();c.moveTo(0,190);c.lineTo(0,i%3?185:179);c.stroke();
   }
   c.font='bold 26px Arial';c.fillStyle='#fff9ea';c.textAlign='center';c.fillText('N',0,-145)
  }
  c.restore();
 }
 return draw;
}
