import * as T from 'three';
const V=T.Vector3, PI=Math.PI, up=new V(0,1,0);
const at=([x,y,z])=>new V(x,y,z);
export function makeWorld(scene,g,U){
 const hb=(g.orthoSize||5120)/2-70,bounds=[[-hb,-hb,hb,-hb],[hb,-hb,hb,hb],[hb,hb,-hb,hb],[-hb,hb,-hb,-hb]], barriers=[...bounds];
 const batches={},boxG=new T.BoxGeometry(),cylG=new T.CylinderGeometry(.5,.5,1,8),q=new T.Quaternion(),v=new V(),m=new T.Matrix4();
 const concrete=new T.MeshStandardMaterial({roughness:.84});
 const metal=new T.MeshStandardMaterial({roughness:.39,metalness:.45});
 // Weathering follows world coordinates across the modular rail segments.
 for(const mat of [concrete,metal])mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{grit:U.grit,wet:U.wet});
  s.vertexShader='varying vec3 vSurface;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvSurface=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader='varying vec3 vSurface;uniform sampler2D grit;uniform float wet;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 co=vec2(vSurface.x+.7*vSurface.z,vSurface.y-.24*vSurface.z+.17*vSurface.x);
    vec3 tex=texture2D(grit,co*.28).rgb;
    vec3 grain=texture2D(grit,co*vec2(.057,.021)).rgb;
    float rust=smoothstep(.59,.85,grain.g*.75+tex.g*.25);
    diffuseColor.rgb*=mix(vec3(.81,.825,.81),vec3(.57,.396,.30),rust)*(.37+.37*tex.r+.47*tex.g+.43*grain.b)*(1.-wet*.26);
    `);
 };
 const bulb=new T.MeshBasicMaterial(),windows=new T.MeshStandardMaterial({color:0x617077,roughness:.24,metalness:.42}), cats=new T.MeshBasicMaterial();
 function piece(pos,dim,rot,color,mat=concrete,shape=boxG){
  const key=shape.id+'_'+mat.id+'_'+Math.floor(pos.x/120)+'_'+Math.floor(pos.z/120);
  const a=batches[key]??={shape,mat,list:[]};
  const quat=typeof rot=='number'?q.setFromAxisAngle(up,rot):rot;
  a.list.push([m.compose(pos,quat,v.fromArray(dim)).clone(),new T.Color(color)]);
 }
 function beam(a,b,w,d,color,mat=concrete,cyl=false){
  let dir=b.clone().sub(a),len=dir.length();
  if(len<.003)return;
  // Along horizontal spans, keep the top face level across the road.
  const ax=dir.normalize(),az=ax.clone().cross(up);
  const orient=cyl?q.setFromUnitVectors(up,ax):az.lengthSq()<1e-6?q.setFromUnitVectors(up,ax):
   q.setFromRotationMatrix(new T.Matrix4().makeBasis(ax,az.clone().normalize().cross(ax),az.normalize()));
  piece(a.clone().lerp(b,.5),cyl||Math.abs(ax.y)>.999999?[w,len,d]:[len,d,w],orient,color,mat,cyl?cylG:boxG);
 }
 const lift=(p,y)=>new V(p.x,p.y+y,p.z);
 const post=(p,h,d,c=0x969489,mat=metal)=>beam(p,lift(p,h),d,d,c,mat,true);
 const lamps=[],signs=new Map();
 function sign(p,dir,txt,en='',type='green',w=2.7,h=1.38,base=2.05){
  let key=[txt,en,type].join('|'),mat=signs.get(key);
  if(!mat){
   const canvas=document.createElement('canvas');canvas.width=512;canvas.height=Math.round(512*h/w);
   const c=canvas.getContext('2d'),H=canvas.height;
   c.fillStyle=type=='green'?'#006747':type=='shield'?'#155796':type=='arrow'?'#efad20':type=='bus'?'#15546c':'#503929';c.fillRect(0,0,512,H);
   if(type=='shield'){
    c.fillStyle='#fff';c.beginPath();c.moveTo(38,32);c.lineTo(474,32);c.quadraticCurveTo(492,383,256,440);c.quadraticCurveTo(20,383,38,32);c.fill();
    c.fillStyle='#135395';c.font='bold 207px sans-serif';c.textAlign='center';c.fillText('2甲',256,289);
   }else if(type=='arrow'){
    c.fillStyle='#1b1b16';c.beginPath();for(let [x,y] of [[.82,.04],[.38,.04],[.04,.5],[.38,.96],[.82,.96],[.49,.5]])c.lineTo((txt=='L'?x:1-x)*512,H*y);c.fill();
   }else{
    c.strokeStyle=c.fillStyle='#f6f7e8';c.lineWidth=6;c.beginPath();c.roundRect(11,11,490,H-22,17);c.stroke();
    c.textAlign='center';c.textBaseline='middle';c.font='bold '+Math.min(115,H*.43)+'px sans-serif';c.fillText(txt,256,H*(en?.385:.53),449);
    if(en){c.font='500 '+Math.min(51,H*.23)+'px Arial';c.fillText(en,256,H*.76,434)}
   }
   const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
   mat=new T.MeshStandardMaterial({map:tex,roughness:.68,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.064});
   signs.set(key,mat);
  }
  let yaw=Math.atan2(-dir.x,-dir.z);
  let s=new T.Mesh(new T.PlaneGeometry(w,h),mat);s.position.copy(lift(p,base+h/2));s.rotation.y=yaw;scene.add(s);
  piece(s.position.clone().addScaledVector(dir,.06),[w+.035,h+.035,.077],yaw,0x858780,metal);
  for(let i of w>2?[-.31,.31]:[0])post(p.clone().add(new V(Math.cos(yaw)*w*i,0,-Math.sin(yaw)*w*i)).addScaledVector(dir,.11),base+h*.84,.08);
 }
 // World-space gravel, smooth mitered shoulders and road coordinates for markings.
 const asphalt=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.9,bumpMap:U.grit.value,bumpScale:.006});
 asphalt.onBeforeCompile=s=>{
  Object.assign(s.uniforms,U);
  s.vertexShader='attribute vec3 lane; varying vec3 vLane; varying vec3 W;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLane=lane;W=position;');
  s.fragmentShader=`varying vec3 vLane,W;uniform sampler2D grit,mirrorMap;uniform mat4 mirrorVP;
    uniform float wet,clockT,mirrorOn,rain,lampsOn;
    uniform vec3 carPos,carDir;uniform float brakeOn,bike;
  `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 t=texture2D(grit,W.xz*.198).rgb;
    vec3 t2=texture2D(grit,W.zx*.032).rgb;
    float band=abs(vLane.x),edge=vLane.y-band;
    float stain=smoothstep(.3,.73,t2.g+.17*(t.g-.5));
    float tire=1.-smoothstep(.11,.43,abs(abs(band-1.73)-.78)+.055*t.b);
    float marks=0.,yellow=0.;
    if(vLane.z>.5){
     float aa=min(.19,max(fwidth(vLane.x)*.65,.006));
     marks=1.-smoothstep(.069-aa,.069+aa,abs(edge-.39));
     yellow=(1.-smoothstep(.055-aa,.055+aa,abs(band-.126)))*step(1.5,vLane.z);
    }
    float paint=max(marks,yellow)*smoothstep(.07,.31,t.r+.24*t2.b);
    float puddle=smoothstep(.49,.73,t2.b*.69+t.g*.28+t.r*.055+.12*tire)*wet;
    float l=.062+.021*(t.g-.5)+.025*(t2.b-.5)+.018*stain-.011*tire;
    vec3 wear=texture2D(grit,W.xz*.071+t.bg*.002).rgb;
    float split=1.-smoothstep(.0,.025,abs(wear.b-.52));
    l*=1.-split*.46*smoothstep(.4,.69,t2.g)*(1.-smoothstep(5.,20.,length(vViewPosition)));
    l*=.9+.22*wear.g;
    paint*=.84+.15*wear.r;
    paint*=1.-.71*(1.-smoothstep(.055,.207,t.b));
    if(vLane.z>.5)l*=.66+.34*smoothstep(.18,.76,edge);
    vec3 base=vec3(.97,.99,1.)*l*(.48+1.04*t.r);
    // Unpainted concrete on OSM surface=concrete sections.
    if(vLane.z<-1.5)base=vec3(.31,.299,.27)*(.59+.56*t.r+.27*t2.b-.14*tire);
    else if(vLane.z<-.5)base*=vec3(1.15,1.36,.91);
    if(vLane.z>.5)base+=vec3(.019,.015,.011)*(1.-smoothstep(.0,.7,edge));
    diffuseColor.rgb=mix(base,mix(vec3(.56,.55,.496),vec3(.91,.514,.039),yellow),paint*(.65+.35*t.r))*mix(1.,.43,wet);
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=mix(.87,mix(.44,.12,puddle),wet);
  `).replace('#include <opaque_fragment>',`
   if(mirrorOn>.5 && wet>.03){
    vec4 pr=mirrorVP*vec4(W,1.);
    vec2 st=pr.xy/pr.w*.5+.5;
    vec2 cell=W.xz*2.9,df=fract(cell)-.5;
    float age=fract(clockT*1.9+texture2D(grit,floor(cell)*.0371).r*9.);
    float ripple=sin((length(df)-age*.45)*55.)*exp(-210.*pow(abs(length(df)-age*.45),2.))*(1.-age)*rain;
    vec2 warp=(t.rg-.5)*(.032-.024*puddle)+ripple*df*.036;
    vec3 ref=texture2D(mirrorMap,clamp(st+warp,.002,.998)).rgb;
    float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.5);
    float mask=smoothstep(.0,.075,min(min(st.x,st.y),min(1.-st.x,1.-st.y)))*(1.-smoothstep(21.,54.,length(vViewPosition)));
    outgoingLight=mix(outgoingLight,ref,mask*wet*(.10+.65*fr)*(.3+.69*puddle));
   }
   vec3 rel=W-carPos;
   float f=dot(rel,carDir),r=dot(rel.xz,vec2(-carDir.z,carDir.x));
   float contact=bike>.5 ? 1.-smoothstep(.09,.59,length(vec2(r,max(0.,abs(f)-.74)))) : 1.-smoothstep(.5,1.32,length(vec2(max(0.,abs(r)-.43),max(0.,abs(f)-1.45))));
   outgoingLight*=1.-.83*contact;
   outgoingLight+=vec3(1.,.015,.002)*exp(-2.7*abs(abs(r)-.72*(1.-bike))-1.32*abs(f+mix(2.39,1.1,bike)))*(brakeOn*.61+.08*lampsOn)*(.32+.98*wet);
   #include <opaque_fragment>`);
 };
 let pos=[],uv=[],lanes=[],tri=[];
 function vertex(p,side,hw,type){pos.push(...p.toArray());uv.push(p.x*.198,p.z*.198);lanes.push(side,hw,type)}
 const major=r=>r.kind=='primary'||r.kind=='secondary';
 const roads=g.roads, ends=roads.filter(major).flatMap(r=>[r.points[0],r.points.at(-1)]);
 function inside(pt,poly){let b=false;for(let i=1;i<poly.length;i++){let [x,,z]=poly[i-1],[X,,Z]=poly[i];if((z>pt.z)!=(Z>pt.z)&&pt.x<(X-x)*(pt.z-z)/(Z-z)+x)b=!b}return b}
 function junction(a,road){
  if(g.parking.some(p=>inside(a,p)))return true;
  for(let r of roads){
   if(r==road||r.kind==road.kind&&(r.kind=='primary'||r.kind=='secondary')&&(a.distanceTo(at(r.points[0]))<6.7||a.distanceTo(at(r.points.at(-1)))<6.7))continue;
   for(let [x,,z] of r.points)if(Math.abs(x-a.x)<6&&(x-a.x)**2+(z-a.z)**2<(r.width*.5+1.37)**2)return true;
  }
  return false;
 }
 for(let poly of g.parking){
  let ring=poly.slice(0,-1),start=pos.length/3;
  for(let p of ring)vertex(at(p),0,10,0);
  for(let face of T.ShapeUtils.triangulateShape(ring.map(([x,,z])=>new T.Vector2(x,z)),[]))tri.push(...face.reverse().map(i=>i+start));
  // Perimeter bays, with an open aisle in the middle.
  const center=ring.reduce((s,p)=>s.add(at(p)),new V()).multiplyScalar(1/ring.length);
  for(let i=1;i<poly.length;i++){
   let a=at(poly[i-1]),b=at(poly[i]),len=a.distanceTo(b),along=b.clone().sub(a).normalize();
   let toward=new V(-along.z,0,along.x);if(toward.dot(center.clone().sub(a))<0)toward.negate();
   for(let k=5;k<len-3;k+=2.65){
    let p=a.clone().addScaledVector(along,k).addScaledVector(toward,.45),e=p.clone().addScaledVector(toward,4.6);
    if(!inside(e,poly))continue;
    e.y=g.height(e.x,e.z);
    beam(lift(p,.024),lift(e,.024),.081,.012,0xd8d8cc);
   }
  }
 }
const railGrey=0x949791;
 // Taiwanese street furniture: concrete utility poles with cross-arms, wires, transformers and lamps,
 // placed only along the roads near the school route to keep the instance count low.
 const nearRoute=(()=>{const R=(g.route||[]).filter((_,i)=>i%8==0);return p=>{for(const q of R){const dx=q[0]-p.x,dz=q[2]-p.z;if(dx*dx+dz*dz<230*230)return true}return false}})();
 let poleCount=0;
 const old=g.oldRoads||[];
 for(let r of [...old,...roads]){
  let pts=r.points.map(at),hw=r.width/2,ab=old.includes(r),main=major(r),bridge=!!r.bridge,type=ab?-1:main?2:r.kind=='unclassified'?1:0;
  let phase=0,lastPole=-9,lastPost=-10,lastStud=-10,prev=null,lastChev=-7,lastUtil=-20,prevArm=null,utilSide=(r.id%2?1:-1);
  for(let i=0;i<pts.length;i++){
   const p=pts[i],a=pts[i-1]||p,b=pts[i+1]||p;
   phase+=p.distanceTo(a);
   let dir=b.clone().sub(a);dir.y=0;dir.normalize();
   if(!i||i==pts.length-1){
    for(let other of roads){
     if(other===r||other.kind!=r.kind)continue;
     let pp=other.points,pt=at(pp[0]).distanceTo(p)<.2?pp[1]:at(pp.at(-1)).distanceTo(p)<.2?pp.at(-2):null;
     if(!pt)continue;
     let along=at(pt).sub(p);along.y=0;along.normalize().multiplyScalar(i?1:-1);
     if(dir.dot(along)>.3){dir.add(along).normalize();break}
    }
   }
   const side=new V(-dir.z,0,dir.x),off=(d,h=0)=>lift(p,h).addScaledVector(side,d);
   let j=pos.length/3;
   for(let k of [-1,0,1]) vertex(off(k*hw,ab?-.008:main?.022:.006),k*hw,hw,type);
   if(i)for(let k of [j-3,j-2])tri.push(k,k+1,k+3,k+1,k+4,k+3);
   if(!prev){prev={off,p};continue}
   if(bridge){
    beam(lift(a,-.52),lift(p,-.52),hw*2+.42,1.02,0x777369);
    if((i%15)==7){
     for(let f of [-1,1])beam(off(f*2.6,-.6),off(0,-6),2,1.56,0x878177);
     piece(off(0,-10),[3.2,14,2.6],Math.atan2(-side.z,side.x),0x827d72);
    }
   }
   if(ab){prev={p,off};continue}
   if(r.id===55476736&&(i===2||i===pts.length-2||i===29)){
    for(let k of [-1,1])beam(off(-hw,.029).addScaledVector(dir,k*.06),off(hw,.029).addScaledVector(dir,k*.06),.055,.009,0x353635,metal);
   }
   let doPost=phase-lastPost>=(bridge?1.8:3.1);
   if(doPost)lastPost=phase;
   for(let k of [-1,1]){
    let d=k*(hw-.03),edge=off(d),before=prev.off(d);
    let open=(!main&&!bridge)||(!bridge&&junction(edge,r));
    if(!open){
     const drop=p.y-g.height(...[off(d+k*5).x,off(d+k*5).z]);
     let rail=bridge||drop>.78;
     if(bridge||rail){
      if(bridge){
       beam(lift(before,.155),lift(edge,.155),.39,.35,0x777165);
       beam(prev.off(d-k*.18,.329),off(d-k*.18,.329),.09,.048,0x827d73);
       for(let h of [.55,.81,1.04])beam(lift(before,h),lift(edge,h),.078,.079,railGrey,metal);
      }else{
       beam(lift(before,.65),lift(edge,.65),.106,.275,railGrey,metal);
       beam(lift(before,.68),lift(edge,.68),.157,.066,0xb4b6ae,metal);
      }
      if(doPost){
       beam(off(d,-.15),off(d+k*.065,bridge?1.1:.77),.11,.13,0x686960,metal);
       if(bridge)piece(off(d,.36),[.216,.065,.22],0,0x484942,metal);
       if(!bridge)piece(off(d-k*.079,.66),[.054,.056,.058],0,0x434438,metal);
       
       if(i%3==0||bridge&&i%2==0)piece(off(d,bridge?1.14:.82),[.09,.068,.082],0,k<0?0xffb031:0xfff5d7,cats);
      }
      barriers.push([before.x,before.z,edge.x,edge.z]);
     }else{
      beam(prev.off(d+k*.12,-.05),off(d+k*.12,-.05),.45,.16,0x646257);
      beam(prev.off(d+k*.35,.018),off(d+k*.35,.018),.18,.37,0x9b998e);
      if(i%5===0)beam(prev.off(d,.045),off(d,.045),.26,.021,0x353532,metal);
     }
    }
   }
   if(main&&phase-lastStud>5.6){
    lastStud=phase;
    piece(off(0,.038),[.093,.027,.085],0,0xffba31,cats);
   }
   if(r.kind=='primary'&&phase-lastPole>33){
    lastPole=phase;
    let d=hw+.38,base=off(d);
    if(!junction(base,r)){
     post(lift(base,-1.15),8.36,.117,0x707571);post(lift(base,-.27),1.6,.185,0x575a50);
     for(let band=0;band<5;band++)post(lift(base,band*.185+.21),.185,.194,band%2?0xd79627:0x24231f);
     const pts=[[0,6.1],[.35,6.57],[.9,7.04],[1.47,7.3],[2.33,7.46],[2.88,7.46]];
     for(let k=1;k<pts.length;k++)beam(off(d-pts[k-1][0],pts[k-1][1]),off(d-pts[k][0],pts[k][1]),.061,.061,0x777a76,metal,true);
     beam(off(d,7.12),off(d-.97,7.11),.039,.039,0x70736f,metal,true);
     let top=off(d-2.85,7.44),rot=Math.atan2(-side.z,side.x);
     piece(top,[.93,.15,.39],rot,0x595c56,metal);
     piece(lift(top,-.09),[.82,.056,.31],rot,0xffddb8,bulb);
     lamps.push(lift(top,-.22));
    }
   }
   if(!ab&&!bridge&&r.kind!=='service'&&r.kind!=='primary'&&phase-lastUtil>36&&nearRoute(p)){
    const d=utilSide*(hw+1.1),base=off(d);
    if(!junction(base,r)){
     lastUtil=phase;poleCount++;
     const pb=lift(base,-.3),n=(poleCount%7);
     beam(pb,lift(pb,9.4),.24,.24,0xa9a79f,concrete,true);
     beam(pb.clone().lerp(lift(pb,9.4),.0),lift(pb,2.1),.3,.3,0x9a988f,concrete,true);
     const arm=[off(d-.95,8.7),off(d+.95,8.7)];
     beam(arm[0],arm[1],.09,.12,0x55534d,metal);
     beam(off(d-.7,8.0),off(d+.7,8.0),.07,.09,0x55534d,metal);
     for(const k of [-.85,0,.85])piece(off(d+k,8.84),[.07,.1,.07],0,0x6b7a80,metal);
     if(n%3==0){piece(off(d+.45*utilSide*-1,7.3),[.5,.85,.5],0,0x7c807d,metal,cylG);beam(off(d,7.9),off(d,7.4),.05,.05,0x2c2c2a,metal,true)}
     if(n%2==0){
      const head=off(d-utilSide*1.7,8.4);
      beam(off(d,8.2),head,.06,.06,0x6a6c66,metal,true);
      piece(lift(head,-.06),[.62,.13,.26],Math.atan2(-side.z,side.x),0x595c56,metal);
      piece(lift(head,-.14),[.5,.05,.2],Math.atan2(-side.z,side.x),0xffddb8,bulb);
      lamps.push(lift(head,-.25));
     }
     if(prevArm){
      for(let w=0;w<3;w++){
       const a=prevArm[w],b=[off(d-.85,8.84),off(d,8.84),off(d+.85,8.84)][w],mid=a.clone().lerp(b,.5);mid.y-=Math.min(.9,a.distanceTo(b)*.025);
       beam(a,mid,.02,.02,0x1f1f1d,metal,true);beam(mid,b,.02,.02,0x1f1f1d,metal,true);
      }
     }
     prevArm=[off(d-.85,8.84),off(d,8.84),off(d+.85,8.84)];
    }else prevArm=null;
   }
   prev={p,off};
  }
 }
 const rg=new T.BufferGeometry();
 for(let [name,arr,k] of [['position',pos,3],['uv',uv,2],['lane',lanes,3]])rg.setAttribute(name,new T.Float32BufferAttribute(arr,k));
 rg.setIndex(tri);rg.computeVertexNormals();
 const road=new T.Mesh(rg,asphalt);road.receiveShadow=true;road.name='pavement';scene.add(road);
 // OSM footprints. Extrude to eaves with a foundation sunk into the hillside.
 const walls=[],roofColors=[0x8a8884,0x7b7a76,0x9a948a,0x6f7378,0x857d73];
 // Weathered concrete / tile facade texture (1 UV unit = 1 m, tiles every 5 m).
 const facade=(()=>{
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
  x.fillStyle='#d9d5ca';x.fillRect(0,0,256,256);
  let a=11;const rnd=()=>(a=(a*16807)%2147483647)/2147483647;
  for(let i=0;i<5000;i++){const g=150+rnd()*80|0;x.fillStyle='rgba('+g+','+(g-2)+','+(g-8)+',.22)';x.fillRect(rnd()*256,rnd()*256,2+rnd()*5,2+rnd()*5)}
  x.strokeStyle='rgba(90,86,78,.18)';x.lineWidth=1;
  for(let i=1;i<8;i++){x.beginPath();x.moveTo(0,i*32);x.lineTo(256,i*32);x.stroke()}
  for(let i=0;i<14;i++){const px=rnd()*256;x.fillStyle='rgba(70,66,58,.10)';x.fillRect(px,0,3+rnd()*5,40+rnd()*160)}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;t.repeat.set(.2,.2);return t;
 })();
 for(let [idx,building] of g.buildings.entries()){
  let points=building.points.map(at);
  if(points[0].distanceTo(points.at(-1))<.01)points.pop();
  if(points.length<3)continue;
  const h=building.height||4.6,base=points.reduce((a,b)=>a+b.y,0)/points.length,top=base+h,isStation=building.name?.includes('服務站');
  const shape=new T.Shape(points.map(p=>new T.Vector2(p.x,-p.z)));
  const roof=roofColors[idx%5];
  let geom=new T.ExtrudeGeometry(shape,{depth:h+5,bevelEnabled:false});geom.rotateX(-PI/2);geom.translate(0,base-5,0);
  const mat=new T.MeshStandardMaterial({map:facade,roughness:.9,color:isStation?0x955e48:[0xf4f1e8,0xe6dcc4,0xcfcac0,0xf0e6cf,0xd9d4c8,0xbfc4c2][idx%6]});
  let wall=new T.Mesh(geom,mat);wall.castShadow=wall.receiveShadow=true;scene.add(wall);walls.push(wall);
  let roofGeo=new T.ExtrudeGeometry(shape,{depth:.26,bevelThickness:.12,bevelSize:.32,bevelSegments:1});
  roofGeo.rotateX(-PI/2);roofGeo.translate(0,top,0);
  let cap=new T.Mesh(roofGeo,new T.MeshStandardMaterial({color:roof}));cap.castShadow=true;scene.add(cap);walls.push(cap);
  let longest=0,front,back;
  for(let i=0;i<points.length;i++){
   let a=points[i].clone(),b=points[(i+1)%points.length].clone();
   barriers.push([a.x,a.z,b.x,b.z]);a.y=b.y=top;
   let length=a.distanceTo(b);
   if(length>longest){longest=length;front=a;back=b}
   if(length<1)continue;
   beam(a,b,.66,.21,roof,metal);
   beam(lift(a,-.59),lift(b,-.59),.14,.18,0xd1c7b4);
   beam(lift(a,-.4),lift(a,-h-2),.31,.31,0xaca393);
   for(let j=1.7;j<length-.95;j+=3.05){
    for(let level=1.96;level<h-.4;level+=3.32){
     const l=lift(a.clone().lerp(b,(j-.78)/length),-level),r=lift(a.clone().lerp(b,(j+.78)/length),-level);
     beam(l,r,.13,1.46,0x969898,windows);
     for(let y of [-.74,.72])beam(lift(l,y),lift(r,y),.21,.095,0xbfb9a6);
     let mid=l.clone().lerp(r,.5);beam(lift(mid,-.73),lift(mid,.73),.19,.07,0x514d42);
    }
   }
  }
  if(longest>3&&(points.length==4||isStation)&&h<7.5&&idx%3==0){
   let dir=back.clone().sub(front).normalize(),s=new V(-dir.z,0,dir.x);
   let d=points.map(p=>p.clone().sub(front).dot(s)),w=Math.max(...d)-Math.min(...d),center=front.clone().lerp(back,.5).addScaledVector(s,(Math.max(...d)+Math.min(...d))/2);
   let rise=Math.min(2.8,w*.21),orientation=new T.Quaternion().setFromAxisAngle(up,Math.atan2(-dir.z,dir.x));
   for(let k of [-1,1]){
    let rot=orientation.clone().multiply(new T.Quaternion().setFromAxisAngle(new V(1,0,0),Math.atan2(rise,w/2)*k));
    piece(lift(center,rise*.5+.23).addScaledVector(s,k*w/4),[longest+1,.24,Math.hypot(w/2,rise)+.56],rot,roof);
   }
  }
 }
 for(let poi of g.pois||[]){
  let {x,z,name,kind}=poi,p=new V(x,g.height(x,z),z);
  if(kind=='bus_stop'){
   let nearest,ds=Infinity;
   for(let r of roads)for(let pt of r.points){
    let d=at(pt).distanceTo(p);
    if(d<ds){ds=d;nearest={pt,r}}
   }
   let normal=p.clone().sub(at(nearest.pt));normal.y=0;normal.normalize();
   if(normal.lengthSq()<.1)normal.set(0,0,1);
   p=at(nearest.pt).addScaledVector(normal,Math.max(ds,nearest.r.width/2+.85));
   sign(p,normal,name,'BUS  •  公車站','bus',1.1,.82,1.52);
   if(['小油坑服務站','游園站','百拉卡公路入口','頂湖'].includes(name)){
    const axis=new V(normal.z,0,-normal.x),yaw=Math.atan2(normal.x,normal.z),b=p.clone().addScaledVector(axis,2.86).addScaledVector(normal,.5);
    for(let k of [-1,1])for(let d of [-.6,.6])post(lift(b,-.35).addScaledVector(axis,1.86*k).addScaledVector(normal,d),3.1,.095,0x444138);
    piece(lift(b,2.77),[4.6,.19,1.97],yaw,0x414940);
    piece(lift(b,.49),[3.47,.13,.54],yaw,0x7e583b);
    piece(lift(b,.27),[2.8,.52,.3],yaw,0x444138);
   }
  }
  if(kind=='historic'||kind=='trailhead')sign(p,new V(1,0,0),name,'','park',2.8,.7,1.43);
 }
 const batchesDraw=[];
 for(let {shape,mat,list} of Object.values(batches)){
  let mesh=new T.InstancedMesh(shape,mat,list.length);
  list.forEach(([M,c],i)=>{mesh.setMatrixAt(i,M);mesh.setColorAt(i,c)});
  mesh.castShadow=mat==concrete||mat==metal;
  mesh.receiveShadow=true;mesh.computeBoundingSphere();scene.add(mesh);batchesDraw.push(mesh);
 }
 const pool=Array.from({length:Math.min(4,lamps.length)},()=>{let l=new T.PointLight(0xffc483,0,23,2);scene.add(l);return l});
 const glowG=new T.BufferGeometry().setFromPoints(lamps);
 const glowM=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:U,
  vertexShader:`void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=min(192.,2600./max(1.,gl_Position.w));}`,
  fragmentShader:`uniform float lampsOn,mist;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.55,.24),lampsOn*(.32+mist)*exp(-d*10.));}`});
 if(lamps.length)scene.add(new T.Points(glowG,glowM));
 function update(camera,env){
  let eye=camera.position;
  lamps.sort((a,b)=>a.distanceToSquared(eye)-b.distanceToSquared(eye));
  pool.forEach((l,i)=>{l.position.copy(lamps[i]);l.intensity=env.lamps*106});
  bulb.color.setScalar(.43+env.lamps*12);windows.emissive.setRGB(1.45,.74,.28).multiplyScalar(env.lamps);
  cats.color.setScalar(.67+env.lamps*.42);
  for(let mesh of batchesDraw)mesh.visible=mesh.boundingSphere.center.distanceTo(eye)<(env.overview?2500:Math.min(650,env.visibility+130))+mesh.boundingSphere.radius;
 }
 return {barriers,road,update};
}
