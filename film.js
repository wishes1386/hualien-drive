// Linear scene buffer, local plane reflection, depth-based atmosphere and lens response.
import * as T from 'three';
const V=T.Vector3;
// Game viewport: shrinks when the street-view panel is docked beside (landscape) or below (portrait) it.
export const viewSize=()=>{const s=document.body.classList.contains('split'),p=innerHeight>innerWidth;return [s&&!p?Math.round(innerWidth*.6):innerWidth,s&&p?Math.round(innerHeight*.58):innerHeight]};
const post=`
varying vec2 v;
uniform sampler2D colorT,depthT,billow;
uniform mat4 rayToWorld;
uniform vec3 eye,solar,sunTint,fogTint,carPos,carDir;
uniform vec2 pixel,drift,sunUV;
uniform float nearZ,farZ,mist,rain,night,gold,wet,clockT,visibility,q,transmission,inside,beam,glass;
float sat(float a){return clamp(a,0.,1.);}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float depth(vec2 uv){
 float d=texture2D(depthT,uv).x;
 return nearZ/((1.-d)+nearZ*d/farZ);
}
vec3 getRay(vec2 uv){return (rayToWorld*vec4(uv*2.-1.,1.,1.)).xyz;}
vec3 glow(vec2 uv,float scale){
 vec3 t=textureLod(colorT,uv,scale).rgb;
 return min(t,vec3(6.))*smoothstep(.3,1.8,max(t.r,max(t.g,t.b)));
}
// Depth is a nearest-sampled buffer. Evaluate positions and normals at
// actual texel centres, including when the render and display scales differ.
vec2 centre(vec2 uv){return (floor(uv/pixel)+.5)*pixel;}
vec3 samplePoint(vec2 uv){return getRay(uv)*depth(uv);}
float contact(vec2 uv,float z){
 if(z>76.||q<.5)return 1.;
 uv=centre(uv);
 vec3 P=getRay(uv)*z;
 vec3 dx=samplePoint(uv+vec2(pixel.x,0.))-P,dy=samplePoint(uv+vec2(0.,pixel.y))-P;
 vec3 N=normalize(cross(dx,dy));
 float rot=hash(gl_FragCoord.xy)*6.283;
 float radius=clamp(.089/z,4.*pixel.y,.03);
 float sum=0.;
 for(int i=0;i<9;i++){
  rot+=2.39996;
  vec2 p=uv+vec2(sin(rot)*pixel.x/pixel.y,cos(rot))*radius*(float(i)+1.)/9.;
  vec3 dir=samplePoint(centre(p))-P;
  float d=length(dir);
  sum+=max(0.,dot(N,dir)/(d+.0001)-.095)*(1.-smoothstep(.02,clamp(z*.16,.21,1.18),d));
 }
 return 1.-.68*sat(sum*.194);
}
vec3 aces(vec3 x){
 x=max(vec3(0.),x);
 return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);
}
float luma(vec3 c){return dot(c,vec3(.24,.67,.09));}
vec3 resample(vec2 uv){
 vec3 M=texture2D(colorT,uv).rgb;
 if(q<.5)return M;
 float a=luma(texture2D(colorT,uv+pixel*vec2(-.8,.8)).rgb);
 float b=luma(texture2D(colorT,uv+pixel*.8).rgb);
 float c=luma(texture2D(colorT,uv-pixel*.8).rgb);
 float d=luma(texture2D(colorT,uv+pixel*vec2(.8,-.8)).rgb);
 vec2 diff=vec2(a+b-c-d,c+a-b-d);
 float contrast=length(diff);
 vec2 tang=vec2(-diff.x,diff.y)/(contrast+.0001);
 vec2 o=pixel*tang*.66;
 return mix(M,.5*(texture2D(colorT,uv+o).rgb+texture2D(colorT,uv-o).rgb),.54*smoothstep(.016,.18,contrast));
}
vec3 beads(vec2 uv,float size){
 vec2 st=vec2(uv.x*pixel.y/pixel.x,uv.y)*size;
 vec2 id=floor(st);float r=hash(id);
 float age=fract(clockT*(.25+r*.52)+r*6.);
 vec2 center=vec2(.21+.58*hash(id+4.),.32+.46*hash(id-6.));
 vec2 df=fract(st)-center+vec2(0.,age*age*.24);
 df.y*=.78;
 float d=length(df)/(.051+.091*r);
 float mask=(1.-smoothstep(.74,1.,d))*step(1.-rain*.54,r)*smoothstep(.0,.09,age)*(1.-smoothstep(.71,1.,age));
 return vec3(df*mask,mask);
}
void main(){
 vec2 uv=v;vec3 bead=vec3(0.);
 if(rain>.05){
  bead=beads(uv,25.)+beads(uv*.93+.16,56.)*.7;
  float clearZone=inside>.5?smoothstep(.27,.54,length((uv-vec2(.46,.55))*vec2(1.13,1.8))):smoothstep(.18,.59,length(uv-.5))*.78;
  bead*=clearZone*glass;
  uv+=bead.xy*.12;
 }
 float z=depth(uv);
 vec3 P=getRay(uv)*z,dir=normalize(P),world=eye+P;
 float dist=length(P),mu=max(0.,dot(dir,solar));

 vec3 color=resample(uv);
 color*=contact(uv,z);
 // Integrate the extinction of a moving, ground-hugging fog bank.
 if(texture2D(depthT,uv).x<1.){
  vec2 adv=drift*.48;
  float n=texture2D(billow,(eye.xz+dir.xz*min(68.,dist*.66)-adv)*.003).g;
  float n2=texture2D(billow,(world.xz-adv*.7)*.0027).r;
  float heightFactor=exp(clamp((eye.y-world.y)*.004,-1.1,.6));
  float beta=.00049+min(.026,2.63/visibility)+mist*mist*.007;
  float vapor=mix(1.,.36+.84*n+.42*n2,sqrt(mist));
  float att=1.-exp(-max(0.,dist-2.15)*beta*heightFactor*vapor*smoothstep(0.,11.,dist));
  vec3 haze=mix(fogTint*vec3(.68,.73,.84),fogTint,mist);
  haze+=sunTint*(.14*mu+.59*pow(mu,8.))*transmission;
  if(mist>.12 && beam>.5){
   float spot=pow(max(.0,dot(dir,carDir)),12.);
   haze+=vec3(.23,.21,.18)*spot*exp(-dist*.022)*mist;
  }
  color=mix(color,haze,att);
 }
 if(q>.5&&transmission>.03&&sunUV.x>-.45&&sunUV.x<1.45&&mu>.25){
  vec2 stepUv=(sunUV-uv)*.078;
  vec2 p=uv+stepUv*hash(gl_FragCoord.xy);
  float shaft=0.;
  for(int i=0;i<11;i++){
   p+=stepUv;
   shaft+=smoothstep(320.,3100.,depth(p))*(1.-float(i)/11.);
  }
  color+=sunTint*transmission*pow(mu,6.)*(.007+.037*gold)*shaft;
 }
 vec3 bloom=glow(uv,2.)*.15+glow(uv,3.)*.26+glow(uv,4.)*.37+glow(uv,5.)*.36+glow(uv,6.)*.28;
 color+=bloom*(.095+night*.26+mist*.14);
 color+=vec3(.25,.29,.36)*(max(0.,bead.y)*1.75+bead.z*.028)*(.94-night*.65);
 color*=1.07+.52*night+.16*gold;
 float lum=luma(color);
 color=mix(vec3(lum),color,.91);
 color*=mix(vec3(1.033,1.007,.948),vec3(.95,1.03,1.095),night);
 color=aces(color);
 vec2 lens=2.*abs(v-.5);
 float frame=pow(lens.x,12.)+pow(lens.y,12.);
 float vignette=(1.-.166*dot(lens,lens))*(1.-.35*smoothstep(.16,1.4,frame));
 color=color*vignette+vec3(.002,.003,.004);
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
 gl_FragColor.rgb+=.014*(hash(gl_FragCoord.xy+fract(clockT)*100.)-.5);
}`;

function rainField(scene,U){
 let p=[],id=[],seeds=[];
 for(let i=0;i<8500;i++){
  const a=[Math.random()*36-18,Math.random()*18-9,Math.random()*36-18];
  p.push(...a,...a);id.push(0,1);let s=Math.random();seeds.push(s,s)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('endPt',new T.Float32BufferAttribute(id,1));g.setAttribute('seed',new T.Float32BufferAttribute(seeds,1));
 const m=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`attribute float seed,endPt;uniform vec2 drift,wind;uniform float clockT;varying float fade;
 void main(){
  vec3 a=position+vec3(drift.x*.59,-clockT*(11.+4.*seed),drift.y*.59)-cameraPosition;
  a=mod(a+vec3(18.,9.,18.),vec3(36.,18.,36.))-vec3(18.,9.,18.);
  fade=(.14+.86*endPt)*smoothstep(.7,3.,length(a))*(1.-smoothstep(7.,19.,length(a)))*(.32+.68*seed);
  a+=vec3(wind.x*.52,-14.,wind.y*.52)*endPt*(.008+.019*seed);
  gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+a,1.);
 }`,fragmentShader:`uniform float night,rain;varying float fade;void main(){gl_FragColor=vec4(.69,.79,.9,fade*rain*(.34-night*.215));}`});
 const drops=new T.LineSegments(g,m);drops.frustumCulled=false;scene.add(drops);
 const sg=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(Array.from({length:1350},()=>Math.random()),3));
 const spray=new T.Points(sg,new T.ShaderMaterial({depthWrite:false,transparent:true,uniforms:U,
  vertexShader:`uniform float clockT,speed,bike;uniform vec3 carDir,carPos;varying float fade;
  void main(){
   float t=fract(position.x+clockT*1.9),d=(.74+t*(position.y-.39)*1.5)*sign(position.y-.5);
   vec3 pt=carPos-carDir*(1.42-.65*bike+t*abs(speed)*.47)+vec3(-carDir.z,0.,carDir.x)*d*mix(1.,.14,bike);
   pt.y+=.11+position.z*sin(3.14159*t)*min(abs(speed)*.074,1.1);
   gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
   gl_PointSize=min(118.,(45.+t*160.)/max(1.,gl_Position.w));
   fade=(1.-t)*min(1.,abs(speed)*.067);
  }`,fragmentShader:`uniform float wet,night; varying float fade;
  void main(){gl_FragColor=vec4(vec3(.38,.43,.46)*(1.-night*.76),wet*.19*fade*(1.-smoothstep(.0,.5,length(gl_PointCoord-.5))));}`}));
 spray.frustumCulled=false;scene.add(spray);
 return {drops,spray};
}
export function film(r,scene,cam,world,car,U,geo){
 const half=r.extensions.has('EXT_color_buffer_float')||r.extensions.has('EXT_color_buffer_half_float');
 const opts={type:half?T.HalfFloatType:T.UnsignedByteType};
 const target=new T.WebGLRenderTarget(1,1,{...opts,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 const mirror=new T.WebGLRenderTarget(1,1,opts),rear=new T.WebGLRenderTarget(480,146,opts);
 const reflectCam=new T.PerspectiveCamera(),plane=new T.Plane(),clip=new T.Vector4(),cc=new T.Vector4();
 if(car.rearMaterial){car.rearMaterial.map=rear.texture;car.rearMaterial.needsUpdate=true}
 U.mirrorMap.value=mirror.texture;
 let values={colorT:target.texture,depthT:target.depthTexture,nearZ:cam.near,farZ:cam.far,rayToWorld:new T.Matrix4(),eye:cam.position,
   pixel:new T.Vector2(),visibility:0,sunUV:new T.Vector2(),q:1,inside:0,wind:new T.Vector2(),speed:0,glass:1};
 for(let [k,value] of Object.entries(values))U[k]={value};
 const {drops,spray}=rainField(scene,U);
 const output=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
 output.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:U,depthTest:false,depthWrite:false,
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:post})));
 let frame=0;
 function resize(q){
  const [vw,vh]=viewSize(),mobile=Math.min(vw,vh)<520;
  const scale=[.64,.86,1][q]*Math.min(1.45,Math.max(mobile?1.4:1,devicePixelRatio),2304/Math.max(vw,vh));
  let w=Math.round(vw*scale),h=Math.round(vh*scale);
  r.setSize(vw,vh);target.setSize(w,h);
  mirror.setSize(Math.floor(w*.48),Math.floor(h*.48));
  U.pixel.value.set(1/w,1/h);U.q.value=q;
 }
 function surface(){
  // Reflect camera, up vector and look direction about a tangent at the axles.
  const f=U.carDir.value,grade=(geo.height(car.x+f.x*2,car.z+f.z*2)-geo.height(car.x-f.x*2,car.z-f.z*2))*.25;
  const normal=new V(-grade*f.x,1,-grade*f.z).normalize(),pt=U.carPos.value;
  reflectCam.copy(cam);reflectCam.position.sub(pt).reflect(normal).add(pt);
  reflectCam.up.set(0,1,0).applyQuaternion(cam.quaternion).reflect(normal);
  reflectCam.lookAt(cam.getWorldDirection(new V()).reflect(normal).add(reflectCam.position));reflectCam.updateMatrixWorld();
  U.mirrorVP.value.multiplyMatrices(reflectCam.projectionMatrix,reflectCam.matrixWorldInverse);
  plane.setFromNormalAndCoplanarPoint(normal,pt).applyMatrix4(reflectCam.matrixWorldInverse);
  clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
  const p=reflectCam.projectionMatrix.elements;
  cc.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14]);
  clip.multiplyScalar(2/clip.dot(cc));p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1;p[14]=clip.w;
  world.road.visible=false;
  r.setRenderTarget(mirror);r.render(scene,reflectCam);world.road.visible=true;
 }
 function render(e,state,stats){
  frame++;let q=state.q;cam.updateMatrixWorld();
  U.wind.value.set(e.windX,e.windZ);U.speed.value=car.speed;
  U.visibility.value=e.visibility;U.inside.value=state.view===1&&!U.bike.value?1:0;
  U.mirrorOn.value=q>0&&e.wet>.18?1:0;
  const shadow=r.shadowMap.needsUpdate;r.shadowMap.needsUpdate=false;
  drops.visible=spray.visible=false;
  if(U.mirrorOn.value&&(q===2||frame%2===1))surface();
  if(state.view===1&&car.rearCamera&&frame%3===1){
   car.group.visible=false;r.setRenderTarget(rear);r.render(scene,car.rearCamera);car.group.visible=true;
  }
  r.shadowMap.needsUpdate=shadow;
  drops.visible=e.rain>.01;spray.visible=e.wet>.18&&Math.abs(car.speed)>1.5;
  drops.geometry.setDrawRange(0,Math.floor((q?8450:3460)*e.rain)*2);
  r.setRenderTarget(target);r.render(scene,cam);
  stats.draws=r.info.render.calls;stats.tris=r.info.render.triangles;
  const sun=e.sun.clone().multiplyScalar(526).add(cam.position).project(cam);
  U.sunUV.value.set(sun.x*.5+.5,sun.y*.5+.5);
  U.rayToWorld.value.copy(cam.matrixWorld).setPosition(0,0,0).multiply(cam.projectionMatrixInverse);
  r.setRenderTarget(null);r.render(output,flat);
 }
 return {render,resize,setWorld(next,g){world=next;geo=g}};
}
