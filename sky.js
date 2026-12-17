import * as T from 'three';
import {scree} from './botany.js';
const V=T.Vector3,C=T.Color;
export async function uniforms(){
 const textures=await Promise.all(['billow','grit'].map(name=>new T.TextureLoader().loadAsync(name+'.png')));
 for(let t of textures){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4}
 let values={billow:textures[0],grit:textures[1],solar:new V(),moon:new V(),drift:new T.Vector2(),fogTint:new C(),sunTint:new C(),
  cloud:0,rain:0,mist:0,night:0,clockT:0,gold:0,lunar:0,wet:0,mirrorMap:null,mirrorVP:new T.Matrix4(),mirrorOn:0,
  carPos:new V(),carDir:new V(),brakeOn:0,bike:0,lampsOn:0,beam:0,transmission:0};
 return Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]));
}
export function land(scene,g,U){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 let ctx=canvas.getContext('2d');ctx.fillStyle='#000';ctx.fillRect(0,0,512,512);ctx.fillStyle='white';ctx.filter='blur(7px)';ctx.beginPath();
 ctx.fill();
 const mask=new T.CanvasTexture(canvas);
 const mat=new T.MeshStandardMaterial({map:g.ortho,roughness:.98,side:T.DoubleSide});
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,U,{screeMask:{value:mask},span:{value:g.orthoSize}});
  s.vertexShader='varying vec3 WP,Wn;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nWP=position;Wn=normal;');
  s.fragmentShader='varying vec3 WP,Wn;uniform sampler2D grit,billow,screeMask;uniform float wet,span;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec2 uv=WP.xz+.26*vec2(WP.y,-WP.y);
   vec3 noise=texture2D(billow,uv*.0016).rgb;
   vec3 detail=texture2D(grit,uv*.096).rgb;
   float chips=texture2D(grit,uv*.317).g;
   vec3 ortho=texture2D(map,vMapUv).rgb;
   float farAway=smoothstep(.42,.495,max(abs(WP.x),abs(WP.z))/span);
   float slope=smoothstep(.15,.44,1.-abs(normalize(Wn).y));
   vec3 grass=mix(vec3(.036,.052,.022),vec3(.147,.132,.052),noise.b);
   vec3 boulder=vec3(.124,.107,.079)*(.52+noise.g);
   vec3 turf=mix(grass,boulder,slope);
   float dist=length(cameraPosition-WP);
   vec3 surface;
   if(span>3000.){
    // North: keep the photographed shadows. Brightness is not a land-cover
    // measurement. Only fade to the procedural terrain at the atlas edge.
    float micro=texture2D(grit,uv*.79).r;
    float grain=mix(.74+detail.g*.34+chips*.14+micro*.1,1.,smoothstep(22.,110.,dist));
    surface=mix(ortho*.96*grain,turf,farAway);
   }else{
    surface=mix(turf,mix(ortho,ortho*1.45+vec3(.013,.019,.004),.68),(1.-farAway)*(.24+.76*smoothstep(19.,135.,dist)));
    float bleached=texture2D(screeMask,(WP.xz-vec2(190.,-92.))/512.+(noise.bg-.5)*.033).r;
    surface=mix(surface,mix(vec3(.51,.408,.245),vec3(.18,.158,.128),noise.g),bleached);
    surface*=.29+.58*detail.g+.29*detail.r+.32*chips;
    float sparse=smoothstep(.19,.48,dot(surface,vec3(.2,.7,.1)))*(1.-bleached);
    surface=mix(surface,turf,sparse*.74);
   }
   diffuseColor.rgb=surface*(1.-.31*wet);
  `);
 };
 mat.polygonOffset=true;mat.polygonOffsetFactor=6;mat.polygonOffsetUnits=12;
 const mesh=new T.Mesh(g.terrain,mat);mesh.position.y=-.1;mesh.receiveShadow=true;scene.add(mesh);
}
const skyFragment=`
varying vec3 vDir;
uniform sampler2D billow;
uniform vec3 solar,moon,fogTint,sunTint;
uniform float cloud,mist,rain,night,gold,transmission,lunar;
uniform vec2 drift;
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
 vec3 dir=normalize(vDir);
 float alt=max(0.,dir.y),up=smoothstep(.0,.77,alt),sunD=length(dir-solar),mu=max(0.,dot(dir,solar));
 float a=exp(-4.8*alt),halo=exp(-sunD*3.4);
 vec3 blue=mix(vec3(.15,.386,.78),vec3(.032,.126,.357),up);
 vec3 dusk=mix(vec3(.39,.22,.27),vec3(.052,.089,.205),sqrt(alt));
 vec3 zenith=mix(mix(blue,dusk,gold),vec3(.0021,.006,.020),night);
 vec3 col=mix(zenith,fogTint,a);
 col+=(1.-night)*sunTint*(.27*halo+.2*mu*mu+.52*gold*exp(-3.*alt))*(1.-cloud);
 // Perspective cloud sheets at two altitudes, drifting with the local wind.
 vec2 coord=dir.xz/(alt+.095)*.076-drift*.000083;
 vec3 n=texture2D(billow,coord).rgb;
 float bill=n.g*.53+n.r*.24+texture2D(billow,coord*2.71-drift*.00008).b*.15+texture2D(billow,coord*6.).r*.08;
 float cover=smoothstep(.65-cloud*.59,.87-cloud*.56,bill);
 cover=mix(cover,1.,cloud*cloud*.87);
 vec3 rim=sunTint*(.49+1.12*halo)*(1.-night);
 vec3 deck=mix(fogTint*(1.13-.79*bill),rim,(1.-cloud)*(.66+.22*mu));
 deck+=rim*pow(mu,9.)*(1.-cloud)*.54;
 vec3 high=texture2D(billow,dir.xz/(alt+.165)*vec2(.142,.47)-drift*.000057).rgb;
 col+=high.g*max(high.b-.37,0.)*.42*(1.-night);
 col=mix(col,deck,cover*smoothstep(.005,.105,alt));
 float atten=transmission*max(.0,1.-cover*.69);
 col+=sunTint*(.89*halo+4.5*exp(-21.*sunD)+16.*exp(-58.*sunD)+64.*(1.-smoothstep(.008,.012,sunD)))*atten;
 if(night>.001){
  vec2 uv=vec2(atan(dir.x,dir.z),asin(clamp(dir.y,-1.,1.)))*346.;
  float k=hash(floor(uv));
  float star=smoothstep(.996,.99998,k)*(1.-smoothstep(.06,.34,length(fract(uv)-.5)));
  float d=length(moon-dir);
  vec3 nl=(dir-moon)/.013;
  vec3 norm=nl-moon*sqrt(max(.0,1.-dot(nl,nl)));
  float phase=smoothstep(-.055,.067,dot(norm,solar));
  vec3 light=vec3(.73,.84,1.)*((1.-smoothstep(.0118,.013,d))*(.033+phase*2.7)+lunar*.35*exp(-23.*d)+.94*star);
  col+=light*night*(1.-cover)*smoothstep(.005,.09,alt);
 }
 col=mix(col,fogTint,mist*mist);
 gl_FragColor=vec4(col,1.);
}`;
export function illumination(r,scene,U){
 const skyMat=new T.ShaderMaterial({uniforms:U,side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 vDir;void main(){vDir=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}`,fragmentShader:skyFragment});
 const sky=new T.Mesh(new T.BoxGeometry(2,2,2),skyMat);sky.frustumCulled=false;sky.renderOrder=3;scene.add(sky);
 const capture=new T.Scene();capture.add(sky.clone());
 const probe=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 const cube=new T.CubeCamera(.01,8,probe);scene.environment=probe.texture;
 const sun=new T.DirectionalLight(),hemi=new T.HemisphereLight();
 scene.add(sun,sun.target,hemi);
 sun.castShadow=true;Object.assign(sun.shadow.camera,{top:56,bottom:-56,left:-56,right:56,near:1,far:315});sun.shadow.camera.updateProjectionMatrix();
 sun.shadow.normalBias=.029;sun.shadow.bias=-.00014;sun.shadow.radius=2.1;
 let last=-1e5,lastH=-1,lastCloud=-1,lastQ=-1;
 function update(dt,camera,e,q,car){
  let {night,gold,cloud,fog,rain}=e;
  U.solar.value.copy(e.sun);U.moon.value.copy(e.moon);
  U.drift.value.x+=dt*e.windX;U.drift.value.y+=dt*e.windZ;
  for(let k of ['cloud','rain','night','gold','wet','lunar'])U[k].value=e[k];
  U.mist.value=fog;U.clockT.value=e.time;U.lampsOn.value=e.lamps;
  let transmit=(1-cloud*.89)*(1-fog*.94)*T.MathUtils.smoothstep(e.sun.y,-.014,.046);
  U.transmission.value=transmit;U.beam.value=e.lights?1:0;
  let tint=U.fogTint.value.setRGB(.84,1,1.16).lerp(new C(.68,.716,.764),cloud).lerp(new C(1.23,.55,.24),gold*(1-cloud*.76)).multiplyScalar(1-rain*.59).lerp(new C(.012,.024,.047),night);
  let ray=U.sunTint.value.setRGB(1,.93,.786).lerp(new C(1,.406,.113),gold);
  if(q!==lastQ){
   let n=[1024,2048,4096][q];sun.shadow.mapSize.set(n,n);
   if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
   lastQ=q;
  }
  const moon=Math.max(0,e.moon.y)*e.lunar*(1-cloud);
  scene.environmentIntensity=.48+.34*night;
  hemi.color.setRGB(.54,.692,.926).lerp(new C(.445,.482,.514),cloud).lerp(new C(.45,.33,.29),gold).lerp(new C(.048,.084,.17),night);
  hemi.groundColor.setRGB(.27,.247,.194).lerp(new C(.024,.033,.051),night);
  hemi.intensity=(1.41+cloud*.46)*(1-rain*.39);
  sun.color.copy(ray).lerp(new C(.44,.592,1),night);
  sun.intensity=transmit*(3.68-gold*.64)+night*moon*.58;
  let center=sun.target.position;
  center.set(Math.round(car.x/3)*3,Math.round(car.y/3)*3,Math.round(car.z/3)*3);
  sun.position.copy(center).addScaledVector(night>.94?e.moon:e.sun,148);
  r.shadowMap.autoUpdate=false;
  r.shadowMap.needsUpdate=sun.intensity>.006||last<0;
  if(last<0||Math.abs(lastH-e.hour)>.12||Math.abs(lastCloud-cloud)>.09||e.time-last>4){
   cube.update(r,capture);probe.texture.needsPMREMUpdate=true;last=e.time;lastCloud=cloud;lastH=e.hour;
   r.shadowMap.needsUpdate=true;
  }
 }
 return update;
}
