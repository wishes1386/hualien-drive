// Shared motorcycle chassis, steering, handlebars and rider. Metres, right +X, up +Y, forward -Z.
import * as T from 'three';

const {PI,cos,sin,abs,pow,sign}=Math, tau=2*PI;
const rounded=(x,k)=>sign(x)*pow(abs(x),k);

export function motorcycle(body,M,H,rearMaterial,{build,instruments,accent=0x941626,helmetColor,wire=false,twinDials=false,casual=false,wheelK=1}){
  const {group,mat,mesh,box,ell,cable,line,surface,pack,canvasMap,v}=H;
  const rnd=(()=>{let a=7;return()=>(a=(a*16807)%2147483647)/2147483647})();
  const {chrome,black,trim,rubber,rotor}=M;
  const candy=mat(accent,.38,.206),bone=mat(0xe6d7b6,.13,.29),gold=mat(0xd7ae62,.58,.27);
  let helmetPaint=helmetColor?mat(helmetColor,.31,.19):bone;
  if(casual){
    helmetPaint=mat(0xffffff,.35,.2);
    const m=canvasMap(512,256,(c,w,h)=>{
      c.fillStyle='#14151a';c.fillRect(0,0,w,h);
      const sw=(col,y0,amp,t)=>{c.strokeStyle=col;c.lineWidth=t;c.lineCap='round';c.beginPath();c.moveTo(0,y0);for(let x=0;x<=w;x+=8)c.lineTo(x,y0+Math.sin(x/w*Math.PI*4)*amp);c.stroke()};
      sw('#ff5a36',70,22,16);sw('#25c7e6',104,22,10);sw('#f4b6d2',140,24,8);sw('#ffd23c',176,20,6);
      c.fillStyle='#f4b6d2';for(let i=0;i<9;i++){const x=40+i*56,y=50+(i%3)*70;for(let p=0;p<5;p++){const a=p*Math.PI*2/5;c.beginPath();c.arc(x+Math.cos(a)*7,y+Math.sin(a)*7,5,0,7);c.fill()}}
    });
    helmetPaint.map=m;
  }
  const leather=mat(0x302825,.01,.48),suede=mat(0x49372d,.035,.57),denim=mat(0x26354a,.01,.85);
  const visor=mat(0x121923,.49,.095),ink=mat(0x060608,0,.89);
  // Casual outfit: grey hoodie, navy shorts, white long socks, blue sakura sneakers, skin hands.
  const top=casual?mat(0xffffff,0,.98):leather,hoodCuff=casual?mat(0x6f737a,0,.98):black;
  if(casual){
    // Brushed fleece: heathered grey with a fine fibre noise.
    const fur=canvasMap(256,256,(c,w,h)=>{
      c.fillStyle='#8c9097';c.fillRect(0,0,w,h);
      for(let i=0;i<14000;i++){const g=105+rnd()*90|0;c.fillStyle='rgba('+g+','+(g+2)+','+(g+7)+',.38)';c.fillRect(rnd()*w,rnd()*h,1+rnd()*2,1+rnd()*2)}
    });
    fur.wrapS=fur.wrapT=T.RepeatWrapping;fur.repeat.set(2,2);top.map=fur;
    hoodCuff.map=fur;
  }
  const shorts=casual?mat(0x16244d,0,.85):denim,sock=casual?mat(0xf4f4f2,0,.95):denim;
  const shoe=casual?mat(0x9cc9ee,.02,.5):leather,sole=casual?mat(0xf4f4f2,0,.55):rubber;
  const skin=mat(0xd9a77f,0,.8),gl=casual?skin:leather,gb=casual?skin:black,gt=casual?skin:trim;
  chrome.envMapIntensity=1.52;visor.envMapIntensity=1.84;
  const bike=group(body),rider=group(body),sides=[-1,1];

  // The fork, bars, instruments and front wheel share one raked steering axis.
  const rake=.41,AY=.334*wheelK,axle=v(0,AY,-.72),axis=v(0,cos(rake),sin(rake));
  const column=group(body,...axle.toArray()),pivot=group(column),forkFrame=group(pivot);
  column.rotation.x=rake;forkFrame.rotation.x=-rake;
  const fork=group(forkFrame,0,-axle.y,-axle.z);
  function disc(g,m,r,h,x,y,z,axis='x',n=28){
    const a=mesh(g,m,new T.CylinderGeometry(r,r,h,n),x,y,z);
    if(axis==='x')a.rotation.z=PI/2;
    if(axis==='z')a.rotation.x=PI/2;
    return a;
  }
  function ring(g,m,r,t,x,y,z,axis='x',n=36){
    const a=mesh(g,m,new T.TorusGeometry(r,t,6,n),x,y,z);
    if(axis==='x')a.rotation.y=PI/2;
    if(axis==='y')a.rotation.x=PI/2;
    return a;
  }
  // Cross sections along Z (tank, cushions, boot) or Y (castings, clothing).
  function form(g,m,sections,k=.8,vertical=false,n=24){
    return surface(g,m,n,sections.length-1,(a,t,i,j)=>{
      const [z,w,h,mid,x=0]=sections[j],u=x+w*rounded(cos(a*tau),k),d=mid+h*rounded(sin(a*tau),k);
      return vertical?[u,z,d]:[u,d,z];
    });
  }
  function lettering(text,fg,bg,font='bold 91px Arial'){
    const a=mat(0xffffff,.15,.32);
    a.map=canvasMap(512,128,(ctx,w,h)=>{
      ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);ctx.fillStyle=fg;
      ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,w/2,h*.53,w*.96);
    });
    return a;
  }
  // Bake fixed subassemblies into their parent's material batches.
  function flatten(node){
    node.updateMatrix();
    const parent=node.parent;
    for(const part of [...node.children]){
      part.applyMatrix4(node.matrix);
      parent.add(part);
    }
    parent.remove(node);
  }
  function wheel(parent,front){
    const z=front?-.72:.72,r=(front?.334:.327)*wheelK,w=front?.05:.066,rad=(front?.241:.229)*wheelK;
    const hub=group(parent,0,r,z);
    // Rounded motorcycle tyre profile, with two shallow circumferential grooves.
    const profile=[[-.78,rad-.005],[-.94,rad+.008],[-1,r-.061],[-.98,r-.044],
      [-.87,r-.026],[-.65,r-.012],[-.39,r-.004],[-.32,r-.007],[-.27,r-.002],[0,r]];
    profile.push(...profile.slice(0,-1).reverse().map(([x,y])=>[-x,y]));
    surface(hub,rubber,48,profile.length-1,(u,t,i,j)=>{
      const [x,radius]=profile[j];return [x*w,radius*cos(u*tau),radius*sin(u*tau)];
    });
    for(const s of sides){
      ring(hub,chrome,rad-.003,.004,s*w*.8,0,0);
      ring(hub,wire?chrome:trim,rad-.009,.009,s*w*.62,0,0);
      for(let i=0;i<20;i++){
        const a=(i+.2*s)*tau/20;
        line(hub,ink,.002,[s*w*.46,(r-.005)*cos(a),(r-.005)*sin(a)],
          [s*w*.88,(r-.026)*cos(a+.081),(r-.026)*sin(a+.081)]);
      }
    }
    ring(hub,wire?chrome:black,rad-.007,wire?.012:.019,0,0,0);
    if(wire){
      // Cross-lace the rim to opposite hub flanges, 18 spokes per side.
      for(const s of sides){
        disc(hub,chrome,.057,.008,s*.041,0,0);
        for(let i=0;i<18;i++){
          const a=(i+.25*s)*tau/18,b=a+(i%2?1:-1)*.68;
          line(hub,chrome,.0024,[s*.041,.049*cos(b),.049*sin(b)],
            [s*.009,(rad-.008)*cos(a),(rad-.008)*sin(a)]);
        }
      }
    }
    disc(hub,trim,.053,.133,0,0,0);
    disc(hub,chrome,.017,.18,0,0,0);
    const side=front?1:-1,br=(front?.152:.12)*wheelK;
    disc(hub,rotor,br,.005,side*.061,0,0);
    disc(hub,black,br*.71,.009,side*.061,0,0);
    ring(hub,chrome,br-.005,.002,side*.064,0,0);
    for(let i=0;i<10;i++){
      const a=i*tau/10;
      if(!wire)for(const j of [-1,1]){
        const t=a+j*.094;
        line(hub,trim,.009,[0,.039*cos(a),.039*sin(a)],[0,rad*cos(t),rad*sin(t)]);
        line(hub,chrome,.0025,[side*.009,.039*cos(a),.039*sin(a)],[side*.009,rad*cos(t),rad*sin(t)]);
      }
      disc(hub,chrome,.006,.014,side*.065,.075*cos(a),.075*sin(a),'x',6);
      for(let j=0;j<3;j++){
        const b=a+.19*j,rr=br-.015-.006*j;
        disc(hub,black,.004,.007,side*.061,rr*cos(b),rr*sin(b),'x',7);
      }
    }
    box(parent,trim,.041,.089,.047,side*.067,r+.033,z+br-.026).rotation.x=.22;
    pack(hub);
    return {hub,r};
  }
  const wheels=[wheel(fork,true),wheel(bike,false)];
  function fender(g,z,y,r,w,start,end,m){
    const point=(a,t,dr=0)=>{
      const angle=start+(end-start)*t,radius=r-.034*a**4+dr;
      return [a*w,y+radius*cos(angle),z+radius*sin(angle)];
    };
    surface(g,m,12,32,(u,t)=>point(2*u-1,t));
    for(const s of sides)cable(g,chrome,.004,Array.from({length:25},(_,i)=>point(s,i/24)));
  }
  for(const s of sides){
    // Telescopic fork, upper shrouds, stays, and bottom fastener.
    const a=y=>[s*.102,y,-.72+(y-AY)*.438];
    line(fork,trim,.029,a(AY-.03),a(.607));
    line(fork,chrome,.021,a(.599),a(1.007));
    line(fork,black,.03,a(.799),a(.968));
    line(fork,black,.031,a(.602),a(.619));
    disc(fork,chrome,.015,.013,s*.134,AY,-.72,'x',6);
    line(fork,chrome,.006,a(AY+.114),[s*.064,.553,-.437]);
    for(const y of [.783,.969])line(fork,trim,.031,[0,y,a(y)[2]],a(y));
    // Tubular frame, rear swingarm, and chrome twin coilovers.
    const x=s*.104;
    cable(bike,black,.022,[[0,.881,-.426],[x,.432,-.38],[x,.216,-.283],[x,.205,.115],[x,.673,.414],[x,.735,.792]],true);
    line(bike,black,.026,[x,.302,.177],[x,.327,.72]);
    line(bike,trim,.018,[x,.681,.538],[x,.426,.143]);
    const lower=[s*.138,.336,.688],upper=[s*.138,.715,.489];
    line(bike,chrome,.019,lower,upper);
    line(bike,trim,.035,[s*.138,.61,.544],upper);
    for(const [dx,y,z] of [lower,upper]){
      disc(bike,black,.026,.04,dx,y,z);disc(bike,chrome,.012,.015,dx+s*.022,y,z,'x',6);
    }
    cable(bike,chrome,.005,Array.from({length:79},(_,j)=>{
      const u=j/78,a=u*tau*11;
      return [s*.138+.032*cos(a),.378+.231*u+.014*sin(a),.666-.121*u+.028*sin(a)];
    }));
    line(bike,rubber,.017,[x,.297,.096],[s*.268,.297,.096]);
    line(bike,chrome,.012,[x,.322,.19],[s*.202,.292,-.033]);
    line(bike,rubber,.011,[s*.166,.292,-.033],[s*.235,.292,-.033]);
  }
  for(const y of [.26,.399])line(bike,trim,.011,[-.09,y,.099],[-.09,y,.72]);
  disc(bike,trim,.082,.01,-.087,.327,.72);
  box(bike,black,.043,.03,.625,-.099,.441,.461);

  const kit={...H,AY,wheelK,wheels,disc,ring,form,lettering,flatten,fender,candy,bone,gold,leather,suede,ink};
  build(bike,fork,M,kit);
  pack(bike);

  // Bars, levers, switchgear and hands rotate as one assembly.
  const hands=group(fork),mirrors=group(fork);
  for(const s of sides){
    const x=s*.342;
    cable(fork,chrome,.013,[[0,1.011,-.436],[s*.112,1.011,-.436],[s*.194,1.058,-.353],[s*.252,1.056,-.297],[s*.403,1.054,-.235]],true);
    line(fork,rubber,.019,[s*.273,1.054,-.288],[s*.407,1.054,-.23]);
    disc(fork,chrome,.02,.018,s*.407,1.054,-.232);
    disc(fork,trim,.023,.008,s*.102,1.004,-.428,'y',6);
    disc(fork,chrome,.015,.01,s*.102,1.007,-.428,'y',6);
    box(fork,black,.054,.063,.064,s*.258,1.055,-.295).rotation.y=-s*.36;
    box(fork,s===1?candy:trim,.024,.016,.024,s*.25,1.069,-.27).rotation.y=-s*.36;
    box(fork,black,.036,.069,.051,s*.062,.993,-.437);
    disc(fork,chrome,.009,.006,s*.062,1.029,-.437,'y',6);
    cable(fork,chrome,.006,[[s*.232,1.057,-.32],[s*.26,1.06,-.351],[s*.317,1.048,-.341],[s*.411,1.043,-.313]],true);
    ell(fork,chrome,.01,.01,.01,s*.411,1.043,-.313);
    // Take the switch cables below a wide instrument cluster.
    for(const i of [0,1])cable(fork,black,.004,[
      [s*.254,1.05-i*.02,-.303],[s*(.179-i*.02),twinDials?1.014:1.055,-.382],
      [s*.079,twinDials?.95:1.023,-.52-i*.04],[s*.05,.81,-.492]
    ],true);
    cable(fork,chrome,.007,[[s*.227,1.062,-.328],[s*.256,1.129,-.355],[s*.327,1.175,-.411],[s*.385,1.214,-.432]],true);
    ell(fork,trim,.015,.014,.013,s*.385,1.214,-.432);
    line(fork,black,.012,[s*.227,1.062,-.328],[s*.244,1.115,-.336]);
    // Circular mirrors sample opposite sides of the same flipped rear render.
    const mx=s*.425,my=1.252,mz=-.412;
    ell(fork,chrome,.067,.067,.025,mx,my,mz-.019);
    ring(fork,trim,.061,.004,mx,my,mz+.005,'z');
    ring(fork,chrome,.065,.003,mx,my,mz+.004,'z');
    const face=mesh(mirrors,rearMaterial,new T.CircleGeometry(.059,40),mx,my,mz+.009);
    const uv=face.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,.5-s*.245+(.5-uv.getX(i))*.276,.045+.91*uv.getY(i));
    // Curled fingers, reinforced knuckles, thumb, gauntlet and cuff strap.
    ell(hands,gl,.056,.038,.064,x,1.065,-.245).rotation.y=-s*.396;
    for(let j=0;j<4;j++){
      const pos=x+s*(j-1.5)*.021,z=-.272+(j-1.5)*.009;
      cable(hands,gb,.011,[[pos,1.085,z+.025],[pos,1.087,z],[pos,1.059,z-.021],[pos,1.036,z-.009]],true);
      ell(hands,gt,.011,.008,.019,pos,1.096,z+.012);
    }
    ell(hands,gb,.017,.022,.045,x-s*.048,1.052,-.245).rotation.y=.48*s;
    for(let j=-1;j<=1;j++){
      ell(hands,gt,.011,.009,.021,x+.023*j,1.1,-.246+s*j*.009).rotation.y=-s*.38;
    }
    disc(hands,casual?hoodCuff:black,.053,.051,x,1.053,-.203,'z');
    ring(hands,suede,.052,.003,x,1.053,-.223,'z');
    box(hands,gl,.069,.009,.021,x,1.102,-.208);
    disc(hands,rotor,.006,.003,x-s*.022,1.107,-.208,'y');
    line(hands,suede,.001,[x-.032,1.107,-.215],[x+.032,1.107,-.215]);
    for(const z of [-.408,-.461])disc(fork,chrome,.005,.005,s*.062,1.025,z,'y',6);
    line(fork,bone,.0014,[s*.24,1.052,-.264],[s*.258,1.052,-.258]);
    line(fork,bone,.0014,[s*.24,1.046,-.264],[s*.258,1.046,-.258]);
  }
  box(fork,black,.078,.042,.053,.21,1.078,-.328).rotation.y=-.36;
  pack(hands);
  pack(mirrors);

  const refresh=instruments(fork,M,kit);
  pack(fork);

  // Adidas-style low sneaker: three big white stripes, each carrying sakura blossoms.
  const stripeMat=casual?(()=>{
    const m=new T.MeshStandardMaterial({roughness:.5,transparent:true,alphaTest:.02});
    m.map=canvasMap(512,256,(c,w,h)=>{
      c.clearRect(0,0,w,h);
      const sx=i=>110+i*92;
      for(let i=0;i<3;i++){
        c.fillStyle='#fbfbfb';c.beginPath();c.moveTo(sx(i),0);c.lineTo(sx(i)+58,0);c.lineTo(sx(i)+58+150,h);c.lineTo(sx(i)+150,h);c.fill();
        for(let k=0;k<4;k++){
          const t=.12+k*.24,x=sx(i)+29+150*t,y=h*t;
          c.fillStyle=k%2?'#f2a2bd':'#f7b7cb';
          for(let p=0;p<5;p++){const a=p*Math.PI*2/5-.6;c.beginPath();c.arc(x+Math.cos(a)*11,y+Math.sin(a)*11,9,0,7);c.fill()}
          c.fillStyle='#d4577f';c.beginPath();c.arc(x,y,4.5,0,7);c.fill();
        }
      }
    });
    return m;
  })():null;
  function shoeStripes(s){
    const p=mesh(rider,stripeMat,new T.PlaneGeometry(.34,.17),s*.2955,.375,.045);
    p.rotation.y=s*PI/2;
  }

  // Seated rider. Separate head and torso clear the first-person near plane.
  const jacket=group(rider);
  ell(rider,shorts,.189,.109,.156,0,.878,.302);
  form(jacket,top,[[.866,.143,.088,.292],[.884,.19,.119,.294],[.942,.184,.123,.277],
    [.965,.19,.118,.269],[.988,.18,.119,.267],[1.049,.174,.129,.245],[1.196,.21,.132,.21],
    [1.282,.231,.121,.181],[1.321,.21,.11,.172],[1.36,.096,.082,.169],[1.365,0,0,.169]],.79,true);
  form(jacket,casual?hoodCuff:black,[[.88,.194,.122,.294],[.918,.192,.126,.288]],.79,true);
  disc(jacket,casual?top:black,.094,.105,0,1.36,.165,'y');
  ring(jacket,casual?hoodCuff:suede,.094,.008,0,1.377,.165,'y');
  cable(jacket,trim,.005,[[0,.918,.157],[0,1.052,.114],[0,1.202,.072],[0,1.317,.054]],true);
  box(jacket,rotor,.013,.034,.008,0,1.294,.052);
  for(const s of sides){
    cable(jacket,suede,.004,[[s*.138,.918,.382],[s*.124,1.045,.348],[s*.165,1.235,.288],[s*.184,1.3,.267]],true);
    cable(jacket,bone,.006,[[0,1.24,.33],[s*.103,1.25,.308],[s*.189,1.259,.264],[s*.23,1.273,.204]],true);
    cable(jacket,candy,.012,[[0,1.219,.343],[s*.1,1.229,.324],[s*.188,1.241,.274],[s*.23,1.255,.204]],true);
    cable(jacket,suede,.004,[[0,1.169,.359],[s*.114,1.174,.337],[s*.18,1.18,.289]],true);
    line(jacket,suede,.005,[s*.043,1.19,.072],[s*.162,1.213,.11]);
    // Tapered reinforced denim with the knee forward of the foot peg.
    form(rider,sock,[[.411,.051,.053,.107,s*.198],[.464,.067,.065,.082,s*.2],
      [.53,.074,.079,.06,s*.202]],.86,true);
    form(rider,casual?skin:sock,[[.53,.074,.079,.06,s*.202],[.568,.077,.083,.039,s*.203],[.66,.075,.079,-.019,s*.204],
      [.713,.075,.079,-.042,s*.205],[.752,.066,.06,-.043,s*.205],[.766,.01,.02,-.032,s*.205]],.86,true);
    form(rider,shorts,[[-.122,.035,.025,.697,s*.209],[-.083,.074,.076,.706,s*.205],
      [.029,.083,.087,.747,s*.201],[.183,.097,.101,.828,s*.167],
      [.307,.097,.101,.863,s*.111],[.375,.029,.068,.87,s*.11]],.87);
    cable(rider,trim,.003,[[s*.266,.459,.103],[s*.28,.585,.031],[s*.279,.724,-.014],[s*.265,.818,.169]],true);
    form(rider,shoe,[[.315,.067,.081,.103,s*.209],[.384,.062,.083,.108,s*.209],[.493,.074,.079,.078,s*.201]],.75,true);
    form(rider,shoe,[[-.099,.04,.021,.319,s*.219],[-.063,.071,.046,.33,s*.217],
      [.074,.073,.062,.348,s*.208],[.17,.071,.054,.343,s*.207],[.19,.05,.034,.335,s*.207]],.66);
    ell(rider,sole,.077,.023,.155,s*.211,.296,.047);
    if(casual)shoeStripes(s);
    line(rider,black,.013,[s*.17,.489,.103],[s*.251,.489,.103]);
  }
  if(casual){
    const bag=mat(0x111214,.02,.7),strap=mat(0x1b1c1f,0,.8),white=mat(0xf5f5f5,0,.6);
    box(jacket,bag,.3,.4,.15,0,1.1,.47);
    box(jacket,strap,.22,.12,.02,0,1.2,.555);
    for(const s of sides)cable(jacket,strap,.012,[[s*.1,1.3,.4],[s*.14,1.32,.3],[s*.155,1.2,.27],[s*.1,.98,.4]],true);
    // Nike ball bag carried on the left shoulder, hanging at the hip (nothing sits on the bike).
    const duffel=mesh(jacket,bag,new T.CylinderGeometry(.095,.095,.42,20),-.3,.99,.24);duffel.rotation.z=.08;
    cable(jacket,strap,.012,[[.17,1.3,.2],[.02,1.18,.05],[-.14,1.05,.06],[-.27,1.17,.2]],true);
    cable(jacket,white,.006,[[-.34,1.04,.17],[-.32,.98,.12],[-.3,.93,.15],[-.27,.99,.2]],false);
  }
  if(casual){
    const gap=mat(0xffffff,0,.7);
    gap.map=canvasMap(256,256,(c,w,h)=>{
      c.fillStyle='#10244f';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.font='bold 118px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('GAP',w/2,h/2+6);
    });
    const logo=mesh(jacket,gap,new T.PlaneGeometry(.095,.095),0,1.13,.083);logo.rotation.y=PI;
    ell(jacket,top,.115,.075,.09,0,1.335,.285);
    for(const s of sides)cable(jacket,mat(0xf0f0ee,0,.8),.004,[[s*.03,1.31,.085],[s*.036,1.24,.07],[s*.034,1.16,.066]],true);
  }
  // Full-face helmet with a wraparound visor, parallel paint stripes and vents.
  const helmet=group(jacket,0,1.494,.145);
  helmet.rotation.x=-.045;
  const profile=[[-.148,.086,.116,-.021],[-.137,.121,.152,-.018],[-.093,.136,.167,-.006],
    [-.032,.141,.173,0],[.046,.139,.165,.003],[.093,.121,.147,.006],
    [.132,.084,.103,.008],[.153,.044,.055,.01],[.16,0,0,.01]];
  form(helmet,helmetPaint,profile,.94,true,40);
  form(helmet,black,[[-.153,.099,.133,-.019],[-.14,.125,.156,-.018],[-.133,.125,.156,-.017]],.94,true);
  for(const s of sides){
    const side=(u,t)=>{
      const [y,w,h,mid]=profile[t];
      return [s*(.016+u*.021)*w/.136,y+.001,mid+(h+.002)*Math.sqrt(1-((.016+u*.021)/.136)**2)];
    };
    surface(helmet,candy,4,8,(u,t,i,j)=>side(u,j));
    disc(helmet,black,.032,.014,s*.141,.004,-.035);
    disc(helmet,chrome,.015,.017,s*.142,.004,-.035);
    ell(helmet,trim,.033,.01,.013,s*.043,.064,.164);
  }
  surface(helmet,visor,36,8,(u,t)=>{
    const a=(u-.5)*2.78;
    return [.148*sin(a),(.5-t)*(.065+.038*cos(a))+.007,-.183*cos(a)];
  });
  for(const s of sides){
    line(helmet,trim,.006,[s*.014,-.109,-.174],[s*.059,-.092,-.159]);
    line(helmet,trim,.006,[s*.014,-.091,-.175],[s*.059,-.074,-.161]);
  }
  for(const t of [-1,1])cable(helmet,black,.004,Array.from({length:23},(_,j)=>{
    const a=(j/22-.5)*2.78;
    return [.148*sin(a),t*(.033+.019*cos(a))+.007,-.183*cos(a)];
  }));
  flatten(helmet);pack(jacket);pack(rider);

  // Follow the rotating grips with two sleeve segments per arm. Shoulder anchors
  // stay fixed while the elbow takes up part of the fore-aft motion.
  const up=v(0,1,0),direction=v(0,0,0);
  function aim(node,a,b){
    direction.subVectors(b,a);
    node.position.copy(a);
    node.scale.y=direction.length();
    node.quaternion.setFromUnitVectors(up,direction.normalize());
  }
  const arms=sides.map(s=>{
    const upper=group(rider),lower=group(rider);
    const shoulder=v(s*.207,1.271,.171),elbow=v(),wrist=v();
    form(upper,top,[[-.26,.016,.016,0],[-.195,.066,.064,0],[-.054,.082,.089,0],
      [.184,.081,.081,0],[.38,.074,.072,0],[.59,.068,.065,0],[.72,.071,.073,0],
      [.81,.065,.063,0],[.94,.068,.063,0],[1.13,.048,.053,0],[1.2,.01,.01,0]],.93,true);
    for(const [m,y] of casual?[]:[[bone,.253],[candy,.325]]){
      form(upper,m,[[y,.081,.08,0],[y+.061,.079,.079,0]],.91,true);
    }
    form(lower,top,[[-.16,.026,.033,0],[-.08,.063,.059,0],[.1,.07,.068,0],
      [.31,.065,.067,0],[.399,.069,.067,0],[.441,.063,.061,0],[.8,.051,.049,0],
      [.905,.053,.053,0],[1,.046,.046,0],[1.09,.032,.032,0]],.9,true);
    form(lower,casual?hoodCuff:black,[[.824,.055,.053,0],[.96,.055,.054,0]],.9,true);
    pack(upper);pack(lower);
    return steer=>{
      wrist.set(s*.342,1.053,-.199).sub(axle).applyAxisAngle(axis,-steer).add(axle);
      elbow.set(s*.325+.24*(wrist.x-s*.342),1.071+.42*(wrist.y-1.053),.061+.45*(wrist.z+.199));
      aim(upper,shoulder,elbow);aim(lower,elbow,wrist);
    };
  });
  function update({view,speed,rpm,steer,travel}){
    for(const {hub,r} of wheels)hub.rotation.x-=travel/r;
    pivot.rotation.y=-steer;
    rider.visible=hands.visible=view!==2;
    jacket.visible=view===0;
    mirrors.visible=casual?view!==2:view===1;
    if(rider.visible)for(const arm of arms)arm(steer);
    if(view===1||twinDials&&view===0)refresh(Math.round(abs(speed)*3.6),rpm);
  }
  update({view:0,speed:0,steer:0,travel:0});
  return {eye:[0,1.44,.225],front:[0,1.126,-.595],eyePitch:-.242,frontPitch:-.112,update};
}
