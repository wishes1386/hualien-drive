// White Vespa scooter bodywork on the shared motorcycle rig. Metres, right +X, up +Y, forward -Z.
import * as T from 'three';
import {motorcycle} from './motorcycle.js';

const {PI,cos,sin}=Math, tau=2*PI, sides=[-1,1];

export function makeVespa(body,M,H,rearMaterial){
  return motorcycle(body,M,H,rearMaterial,{build,instruments,accent:0xffffff,helmetColor:0xffffff,casual:true});
}

function build(bike,fork,M,K){
  const {mat,mesh,box,ell,line,cable,disc,ring,form,lettering,fender}=K;
  const {chrome,black,trim,head,brake,rubber,led}=M;
  const white=mat(0xffffff,0,.34);
  white.emissive.setHex(0x3a3a3a);
  white.envMapIntensity=1.1;
  const shade=mat(0xd9d7cb,.1,.35);
  const saddle=mat(0x2b221e,.03,.58);
  const amber=mat(0xf27812,.18,.18);

  // Floor board with raised side rails and rubber foot strips.
  box(bike,white,.47,.03,.56,0,.262,-.04);
  for(const s of sides){
    box(bike,white,.03,.055,.58,s*.235,.285,-.04);
    box(bike,rubber,.026,.006,.5,s*.19,.281,-.04);
  }
  // Front leg shield: one curved panel rising from the floor to the headset.
  form(bike,white,[[.26,.245,.028,-.28],[.45,.225,.032,-.31],[.68,.2,.034,-.365],[.88,.17,.036,-.425],[.99,.12,.034,-.462]],.78,true,28);
  // Chrome rod up the centre of the shield, and a bright edge strip at the bottom.
  cable(bike,chrome,.009,[[0,.30,-.306],[0,.55,-.336],[0,.80,-.408],[0,.98,-.452]],true);
  cable(bike,chrome,.006,Array.from({length:17},(_,i)=>{const a=(i/16-.5)*PI*.9;return [.265*sin(a),.268,-.28-.1*cos(a)+.1]}));
  // Saddle-height body (frame cover) between the legs and the tail.
  form(bike,white,[[.20,.0,.0,.56],[.26,.12,.21,.54],[.4,.17,.26,.55],[.62,.2,.27,.575],[.82,.18,.23,.62],[.99,.12,.16,.66],[1.08,.05,.09,.68],[1.1,0,0,.68]],.62,false,36);
  // Waist lines and the rear cowl vents.
  for(const s of sides){
    cable(bike,chrome,.006,[[s*.2,.47,.3],[s*.22,.5,.5],[s*.205,.54,.75],[s*.15,.6,.98]],true);
    for(let i=0;i<5;i++)line(bike,black,.004,[s*.221,.5+i*.018,.38],[s*.221,.5+i*.018,.5]);
    mesh(bike,lettering('Vespa','#8f948f','transparent','italic bold 92px Georgia'),new T.PlaneGeometry(.26,.065),s*.2,.63,.46).rotation.y=s*PI/2;
  }
  // Long dual seat.
  form(bike,saddle,[[.12,0,0,.775],[.18,.1,.04,.775],[.34,.15,.052,.775],[.62,.17,.052,.775],[.84,.15,.048,.775],[.96,.08,.036,.775],[1.0,0,0,.775]],.7);
  cable(bike,chrome,.008,[[-.0,.838,.99],[.12,.835,.9],[.145,.822,.7]],true);
  cable(bike,chrome,.008,[[0,.838,.99],[-.12,.835,.9],[-.145,.822,.7]],true);
  // Right-hand silencer low on the swingarm.
  line(bike,chrome,.036,[.17,.34,.42],[.17,.36,1.02]);
  disc(bike,black,.026,.01,.17,.36,1.03,'z');
  line(bike,trim,.012,[.1,.42,.3],[.16,.36,.46]);
  // Tail lamp, indicators and plate.
  ell(bike,white,.1,.065,.07,0,.64,1.07);
  disc(bike,brake,.055,.02,0,.65,1.115,'z');
  ring(bike,chrome,.058,.004,0,.65,1.118,'z');
  for(const s of sides){disc(bike,amber,.02,.02,s*.12,.665,1.095,'z',12)}
  mesh(bike,M.plate,new T.PlaneGeometry(.21,.095),0,.555,1.12);
  box(bike,black,.22,.108,.01,0,.555,1.113);
  box(bike,led,.07,.014,.01,0,.495,1.13);

  // Front fender rides on the fork and turns with the wheel.
  fender(fork,-.72,.334,.378,.07,-.95,1.5,white);
  // Headset casting and round lamp on the handlebar column.
  ell(fork,white,.15,.11,.15,0,1.01,-.5);
  ell(fork,shade,.115,.06,.12,0,1.085,-.485);
  disc(fork,chrome,.085,.05,0,1.0,-.625,'z',40);
  ring(fork,chrome,.088,.008,0,1.0,-.652,'z',40);
  head.color.setHex(0xffefd0);
  ell(fork,head,.072,.072,.02,0,1.0,-.655);
  for(const s of sides){
    disc(fork,amber,.02,.02,s*.115,.905,-.565,'z',12);
    line(fork,chrome,.007,[s*.075,.93,-.53],[s*.115,.905,-.56]);
  }
}

// One round speedometer in the headset, with a live needle.
function instruments(fork,{chrome,black,trim},{group,mesh,disc,ring,box,canvasMap}){
  const red=new T.MeshBasicMaterial({color:0xe44521});
  const angle=t=>2.32+4.78*t;
  const face=canvasMap(512,512,c=>{
    c.translate(256,256);
    c.fillStyle='#f2efe3';c.fillRect(-256,-256,512,512);
    c.strokeStyle='#2b2b28';c.lineWidth=4;c.beginPath();c.arc(0,0,243,0,tau);c.stroke();
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#1f1f1d';
    for(let i=0;i<=40;i++){
      const a=angle(i/40),x=cos(a),y=sin(a),r=i%5?208:186;
      c.lineWidth=i%5?3:9;c.strokeStyle=i>=35?'#c0392b':'#1f1f1d';
      c.beginPath();c.moveTo(x*r,y*r);c.lineTo(232*x,232*y);c.stroke();
      if(i%5===0){c.font='bold 36px Arial';c.fillText(i*4,151*x,151*y)}
    }
    c.font='italic bold 52px Georgia';c.fillText('Vespa',0,-60);
    c.font='bold 28px Arial';c.fillText('km/h',0,92);
  });
  const dial=group(fork,0,1.118,-.488);
  dial.rotation.x=-.62;
  disc(dial,black,.07,.03,0,0,0,'z',40);
  ring(dial,chrome,.07,.006,0,0,.016,'z',48);
  mesh(dial,new T.MeshBasicMaterial({map:face}),new T.CircleGeometry(.064,48),0,0,.017);
  const needle=group(dial,0,0,.02);
  box(needle,red,.058,.003,.001,.017,0,0);
  disc(dial,black,.006,.005,0,0,.022,'z');
  return kph=>needle.rotation.z=-angle(Math.min(kph/160,1));
}
