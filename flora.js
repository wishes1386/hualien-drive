// Mountain vegetation, clastic deposits and steam. OSM land cover, procedural silhouettes.
import * as T from 'three'
import {wood, farmland, grassland, grass, scree, vents, water} from './botany.js'

const {cos, sin, PI, floor, sqrt, min, max, abs, hypot} = Math
const tau = 2 * PI
function random(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
}
function coverMap(geo) {
  // Keep a metre-resolution distance field for the verge, including junctions.
  const n = 4096, o = n / 2, mask = new Uint8Array(n*n)
  const clearance = new Uint8Array(n*n).fill(255)
  const ix = (x,z) => (floor(z) + o)*n + floor(x) + o
  function region(points, category) {
    let start = Infinity, end = -Infinity
    for (const p of points) {start=min(start,p[1]); end=max(end,p[1])}
    for (let row=max(-o,floor(start)); row<min(o,end); row++) {
      const intersections=[], z=row+.5
      for (let i=0,j=points.length-1;i<points.length;j=i++) {
        const a=points[i], b=points[j]
        if ((a[1]>z) !== (b[1]>z)) intersections.push(a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]))
      }
      intersections.sort((a,b)=>a-b)
      for (let i=0;i<intersections.length;i+=2)
        mask.fill(category, ix(max(-o,Math.round(intersections[i])),row),ix(min(o, Math.round(intersections[i+1])),row))
    }
  }
  function outline(p, width) {
    for (let i=1;i<p.length;i++) {
      const [x,,z]=p[i-1], [X,,Z]=p[i],dx=X-x,dz=Z-z,d=dx*dx+dz*dz||1
      const radius=width+14
      const zmax=min(o,max(z,Z)+radius),xmax=min(o,max(x,X)+radius)
      for(let b=max(-o,floor(min(z,Z)-radius));b<zmax;b++){
        for(let a=max(-o,floor(min(x,X)-radius));a<xmax;a++){
          const u=a+.5-x,v=b+.5-z,t=min(1,max(0,(u*dx+v*dz)/d))
          const l=u-dx*t,h=v-dz*t,dist=sqrt(l*l+h*h)-width,index=ix(a,b)
          clearance[index]=min(clearance[index],max(0,dist*16))
        }
      }
    }
  }
  for (const w of wood) region(w,1)
  for (const f of farmland) region(f,2)
  for (const m of grassland) region(m,0)
  region(scree,3)
  for (const g of grass) region(g,4)
  for (const w of water) region(w,5)
  for (const p of [...geo.parking,...geo.buildings.map(b=>b.points)]) {
    region(p.map(([x,y,z])=>[x,z]),5)
    outline(p, .65)
  }
  for(const road of [...geo.roads,...(geo.oldRoads||[])]) outline(road.points, (road.width||3)*.5)
  return {mask, clearance, ix}
}

// Sixteen cutouts share a single clump mesh, with individually oriented leaf clusters,
// locally lit twig tips and an occluded base. The atlas is drawn once at startup.
let atlasCache;
function foliageTexture(){
  if(atlasCache)return atlasCache
  const c=document.createElement('canvas')
  c.width=2048;c.height=2048
  const p=c.getContext('2d'), r=random(0x198337)
  const tone=(a,b,c,k)=>'rgb('+floor(a*k)+','+floor(b*k)+','+floor(c*k)+')'
  function branch(x,y,u,v,width,color){
    p.strokeStyle=color;p.beginPath();p.lineWidth=width
    p.moveTo(x,y);p.lineTo(u,v);p.stroke()
  }
  function blade(x,y,dx,dy,bend,w,color) {
    p.fillStyle=color;p.beginPath()
    p.moveTo(x-w*.4,y)
    p.quadraticCurveTo(x+dx*.26-w, y+dy*.5-bend, x+dx,y+dy)
    p.quadraticCurveTo(x+dx*.26+w, y+dy*.5-bend, x+w*.4,y)
    p.fill()
  }
  for(let k=0;k<16;k++){
    p.save();p.translate((k%4)*512,floor(k/4)*512)
    p.beginPath();p.rect(7,7,498,498);p.clip()
    if(k<3 || k===7 || k===12 || k===15) {
      // Miscanthus, arrow bamboo and short roadside grass.
      for(let i=0;i<(k>=12?300:190);i++){
        const a=r()*2-1, x=256+a*(k>=7?178:142), dx=(r()*2-1)*94+a*16,
          h=(.23+.77*r())*(k===7?396:315)*(1-a*a*.32),
          lum=(.5+r()*.72)*(.72+h*.0011), straw=(k!==2 && r()<(k===15?.57:.24))
        const color=straw?tone(180,149,91,lum):k===2?tone(86,111,46,lum):tone(133,131,83,lum)
        if(k===2){
          const top=495-h*1.22
          branch(x,505,x+dx,top,3,color)
          for(let j=0;j<10;j++){
            const t=.2+.8*r(),y=495-t*(495-top)
            blade(x+t*dx,y,(r()*68+20)*(j%2?1:-1),r()*56-35,26,7+r()*5,tone(114,128,79,lum*(1.2-y*.001)))
          }
        }else{
          blade(x,500,dx,-h,28+r()*110,3+r()*7,color)
          blade(x,500,-dx*.75,-h*.76,45+r()*100,3+r()*6,color)
        }
      }
      if(k<2 || k===15) {
        for(let i=0;i<(k===15?2:k?6:14);i++){
          const a=2*r()-1, x=256+a*120, y=100+abs(a)*80+r()*144, dx=45*a+48*r()
          const bend=r()*20-10, lum=.86+r()*.3
          p.beginPath();p.moveTo(x,487);p.quadraticCurveTo(x+bend,225,x+dx,y)
          p.strokeStyle=tone(201,172,115,lum); p.lineWidth=2.6;p.stroke()
          const angle=(dx-bend)*.011, l=48+42*r()
          for(let j=0;j<50;j++){
            const t=j/50, h=t*l, spread=(1-t*t)*(r()-.5)*29
            branch(x+dx+h*angle,y-h,x+dx+(h+21)*angle+spread,y-h-r()*28,1+r()*2.5,tone(242,222,181,lum*(.75+r()*.32)))
          }
        }
      }
      const g=p.createLinearGradient(0,200,0,495)
      g.addColorStop(0,'#1d221200');g.addColorStop(.59,'#292c1642');g.addColorStop(1,'#191f0ccb')
      p.globalCompositeOperation='source-atop';p.fillStyle=g;p.fillRect(0,0,512,512)
    }else{
      const shrub=k===3 || k===14, pine=k===6||k===8
      const base=227+r()*58, crown=pine?196:shrub?306:206, clusters=[]
      const skew=(k===13?79:k===9?-60:15*r()-7)
      let x=base
      const trunk=y=>base+skew*(1-y/512)
      for(let y=510;y>(shrub?180:79);y-=18) {
        const u=trunk(y)+(r()-.5)*(pine?4:8)
        branch(x,y+3,u,y-18,(y/510)*(shrub?33:17),tone(78,66,56,.64+r()*.32))
        x=u
      }
      // A few irregular scaffold branches carry finer, individually shaded sprays.
      const lobes=pine?37:k===5?11:k===13?9:16
      for(let i=0;i<lobes;i++){
        const t=r(), a=r()*tau
        const dx=pine?(t+.06)*(87+r()*105)*(i%2?-1:1):cos(a)*sqrt(t)*156
        const dy=pine?t*361+53:sin(a)*sqrt(t)*(shrub?182:k===11?89:118)+crown
        const u=trunk(dy)+dx,v=dy+(pine?0:r()*19)
        const y=min(465,v+abs(dx)*.62+r()*65), w=trunk(y)+dx*.46
        branch(trunk(y),y,w,v+24,4+r()*4,'#43382e')
        branch(w,v+24,u,v,3+r()*3,'#544636')
        const count=pine?4:9
        for(let j=0;j<count;j++){
          const a=r()*tau,d=r()*64
          const tx=u+cos(a)*d,ty=v+sin(a)*d*(pine?.57:1)
          branch(w,v+24,tx,ty,1.8+r()*2,'#413526')
          const rad=pine?16+r()*24:23+r()*37
          for(let q=0;q<3;q++){
            const ang=r()*tau,R=r()*rad*.78
            clusters.push([tx+R*cos(ang),ty+R*sin(ang),rad*(.37+.47*r()),r()*.52+.66])
          }
        }
      }
      clusters.sort((a,b)=>a[3]-b[3])
      const palette=pine?[69,81,72]:k===4||k===10?[96,102,64]:k===11?[124,112,72]:k===5||k===14?[83,98,82]:[86,98,66]
      for(const [cx,cy,rad,l] of clusters){
        const intensity=l*(1.16-cy*.00136)
        p.beginPath();p.ellipse(cx,cy,rad*.84,rad*.69,0,0,tau)
        p.fillStyle=tone(46,54,35,intensity);p.fill()
        for(let j=0;j<72;j++) {
          const a=r()*tau,R=sqrt(r()),x=R*cos(a),y=R*sin(a)
          const h=(shrub?3:2)+r()*(shrub?5:4),brightness=intensity*(.63+.61*r()-.28*y)
          p.fillStyle=tone(...palette,brightness)
          p.beginPath();p.ellipse(cx+x*rad,cy+y*rad*.8,h*.52,h,a+r()-.5,0,tau);p.fill()
        }
      }
    }
    p.restore()
  }
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  atlasCache=tex
  return tex
}

function leavesMaterial(uniforms,atlas,depth=false) {
  const material=depth?new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}):
    new T.MeshLambertMaterial({vertexColors:!atlas})
  material.map=atlas
  material.alphaTest=atlas ? .37 : 0
  material.side=T.DoubleSide
  material.shadowSide=T.DoubleSide
  material.customProgramCacheKey=()=>'leaf'+!!atlas+depth
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader='uniform vec2 breeze, floraCenter; uniform vec4 ranges; uniform float seconds; attribute vec2 variant; attribute vec4 band;\n'+shader.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n'+(atlas?'vMapUv=vMapUv*.25+variant;':''))
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 place=instanceMatrix[3].xz;
        float radius=dot(ranges,band);
        float fade=smoothstep(.69,1.,distance(place,floraCenter)/radius);
        transformed.y-=fade;
        transformed.xz*=1.-.68*fade;
        float phase=dot(place,vec2(.65,.34))-seconds*1.65;
        float wave=.75+.24*sin(phase)+.16*sin(phase*2.6);
        float amp=clamp(position.y,0.,1.);
        vec2 displacement=amp*amp*wave*breeze;
        float sizeX=length(instanceMatrix[0].xz);
        transformed.xz+=vec2(dot(displacement,instanceMatrix[0].xz),dot(displacement,instanceMatrix[2].xz))/max(.0001,sizeX*sizeX)
          *min(1.8,sizeX);
      `)
    // Keep both sides of a leafy clump facing the sky.
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''))
  }
  return material
}
function clump(count) {
  const p=[],n=[],uv=[],indices=[]
  for(let i=0;i<count;i++){
    const a=i*PI/count, c=cos(a),s=sin(a), b=i*4
    for(const y of [0,1]) for(const t of [-1,1]){
      const dx=t*(.47+y*.05),dz=.045*(i%2?-1:1)+.06*y
      p.push(c*dx+s*dz,y,-s*dx+c*dz)
      n.push(c*t*.47,.72+.24*y,-s*t*.47)
      uv.push(.5+t*.5,y)
    }
    indices.push(b,b+1,b+2,b+2,b+1,b+3)
  }
  const g=new T.BufferGeometry()
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  return g
}
function tuft(){
  const r=random(32567),p=[],n=[],c=[],indices=[]
  for(let j=0;j<12;j++){
    const a=r()*tau, x=.29*cos(a)*r(), z=.29*sin(a)*r()
    const h=.43+r()*.57,l=.08+.37*r(),w=.011+r()*.012,b=p.length/3
    const tint=new T.Color(r()<.16?0xcfad64:0x93a74e).multiplyScalar(.67+r()*.6)
    for(const [u,sign] of [[0,-1],[0,1],[.6,-.8],[.6,.8],[1,0]]){
      p.push(x+u*u*l*cos(a)-w*sign*sin(a),h*u,z+u*u*l*sin(a)+w*sign*cos(a))
      n.push(-cos(a)*.6,.66+u*.34,-sin(a)*.6)
      c.push(...tint.clone().multiplyScalar(.2+u*.97).toArray())
    }
    indices.push(b,b+1,b+2,b+2,b+1,b+3,b+2,b+3,b+4)
  }
  const g=new T.BufferGeometry()
  g.setIndex(indices)
  for(const [k,arr] of [['position',p],['normal',n],['color',c]])
    g.setAttribute(k,new T.Float32BufferAttribute(arr,3))
  return g
}
function outcrop(){
  const g=new T.DodecahedronGeometry(.56),p=g.attributes.position,c=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const k=.9+.21*sin(x*24-y*17+z*13)
    p.setXYZ(i,x*k+.25*y,y*k,z*k)
    const col=new T.Color(0xcac5b9).multiplyScalar(.59+y*.69+k*.3)
    if(y>.14 && x<.26) col.lerp(new T.Color(0x9da06e),.37)
    c.push(...col.toArray())
  }
  g.computeVertexNormals()
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  return g
}

function steamCloud(scene,geo) {
  const r=random(3754287), d=128, data=new Uint8Array(d*d*4), noise=new Float32Array(d*d)
  for(let i=0;i<noise.length;i++) noise[i]=r()
  function value(u,v) {
    const x=floor(u), z=floor(v), t=u-x, f=v-z, i=x+z*d
    return (noise[i]*(1-t)+noise[i+1]*t)*(1-f)+(noise[i+d]*(1-t)+noise[i+d+1]*t)*f
  }
  for(let i=0;i<noise.length;i++){
    const x=(i%d)/d,y=floor(i/d)/d
    let f=0
    for(let k=1;k<6;k++) f+=(value(x*2**k,y*2**k)-.5)*1.32**(-k)
    const edge=max(0,min(1,1-hypot(2*x-1,2*y-1)))
    data.set([255,255,255, floor(255*min(1,edge**1.4*max(.025,1+1.9*f)))],i*4)
  }
  const tex=new T.DataTexture(data,d,d)
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  const clouds=[]
  for (const [x,z] of vents) {
    const strength=x>480?1:x>460?.62:.16+r()*.18
    const steps=floor(27*sqrt(strength))
    for(let j=0;j<steps;j++){
      clouds.push([x,geo.height(x,z),z,strength,(j+r())/steps,r()*tau,r()*tau,.8+.5*r()])
    }
  }
  const plane=new T.PlaneGeometry(1,1)
  const fade=new T.InstancedBufferAttribute(new Float32Array(clouds.length),1)
  plane.setAttribute('opacityFactor',fade)
  const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,color:0xfffefa})
  mat.onBeforeCompile=s=>{
    s.vertexShader='attribute float opacityFactor; varying float alphaMist;\n'+s.vertexShader.replace(
      '#include <begin_vertex>',`
      #include <begin_vertex>
      alphaMist=opacityFactor;
      `)
    s.fragmentShader='varying float alphaMist;\n'+s.fragmentShader.replace(
      '#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a*=alphaMist;')
  }
  const cloud=new T.InstancedMesh(plane,mat,clouds.length)
  cloud.name='小油坑硫氣'
  cloud.frustumCulled=false
  scene.add(cloud)
  const obj=new T.Object3D()
  let wx=0,wz=0
  return (dt,camera,env)=>{
    wx+=(env.windX-wx)*min(1,dt*.48)
    wz+=(env.windZ-wz)*min(1,dt*.48)
    const t=env.time
    cloud.visible=hypot(camera.position.x-435,camera.position.z-155)<(1-.83*env.fog)*1600
    if(!cloud.visible)return
    for(let i=0;i<clouds.length;i++){
      const [x,y,z,size,offset,a,b,k]=clouds[i],u=(t/(4+7*size)+offset)%1
      const scale=(5+u*48)*size*k
      const drift=(4+7*size)*u*u*.87
      obj.position.set(x+wx*drift+cos(a+t*.26)*scale*.17,
        y+size*(1.2+u*58)+scale*.14*sin(b+t*.2),z+wz*drift+sin(a+t*.21)*scale*.19)
      obj.quaternion.copy(camera.quaternion)
      obj.rotateZ(b+.16*t*(i%2?-1:1))
      obj.scale.set(scale,scale*.94,1)
      obj.updateMatrix()
      cloud.setMatrixAt(i,obj.matrix)
      fade.setX(i,min(1,u*18)*(1-u*u)*.64)
    }
    mat.color.setRGB(.88,.9,.93).multiplyScalar(1-env.night*.955)
    cloud.instanceMatrix.needsUpdate=true
    fade.needsUpdate=true
  }
}

// Dynamic rings are regenerated from stationary seeds on a world-aligned grid.
// A card always reappears at the same coordinates and orientation after a turn.
function patch(scene,geometry,material,depth,limit,name) {
  const mesh=new T.InstancedMesh(geometry,material,limit)
  mesh.count=0;mesh.name=name;mesh.frustumCulled=false;mesh.receiveShadow=true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.renderOrder=2
  const variety=depth?new T.InstancedBufferAttribute(new Float32Array(limit*2),2):null
  if(variety) {
    geometry.setAttribute('variant',variety)
    mesh.customDepthMaterial=depth
    mesh.castShadow=true
  }
  const color=new T.Color(),matrix=new T.Matrix4()
  function add(x,y,z,w,h,angle,tint,lum,type=0,depthScale=1) {
    const i=mesh.count
    if(i>=limit)return
    const c=cos(angle)*w, s=sin(angle)*w
    matrix.set(c,0,s*depthScale,x, 0,h,0,y, -s,0,c*depthScale,z, 0,0,0,1)
    mesh.setMatrixAt(i,matrix)
    mesh.setColorAt(i,color.set(tint).multiplyScalar(lum))
    if(variety)variety.setXY(i,(type%4)*.25,(3-floor(type/4))*.25)
    mesh.count++
  }
  function commit() {
    mesh.visible=mesh.count>0
    if(!mesh.visible)return
    for (const a of [variety,mesh.instanceColor,mesh.instanceMatrix]) if(a) {
      a.clearUpdateRanges();a.addUpdateRange(0,a.itemSize*mesh.count);a.needsUpdate=true
    }
  }
  scene.add(mesh)
  return {mesh,add,commit}
}

// Broad soft contact under the canopy, including beyond the sun shadow map.
// Rebuild a local 512 m field only as the car crosses each 19 m threshold.
function canopyShade(scene,geo,trees,shrubs) {
  const mesh=scene.children.find(m=>geo.terrain&&m.geometry===geo.terrain)
  if(!mesh)return ()=>{}
  const c=new T.Vector2(), field=new Uint8Array(256*256)
  const tex=new T.DataTexture(field,256,256,T.RedFormat)
  tex.minFilter=tex.magFilter=T.LinearFilter
  const material=mesh.material, compile=material.onBeforeCompile
  material.onBeforeCompile=function(shader,r){
    compile.call(this,shader,r)
    shader.uniforms.grove={value:tex}
    shader.uniforms.groveCenter={value:c}
    shader.fragmentShader='uniform sampler2D grove; uniform vec2 groveCenter;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec2 localPlant=(vMapUv-.5)*vec2(span,-span)-groveCenter;
      float occlusion=texture2D(grove,localPlant/512.+.5).r;
      diffuseColor.rgb*=1.-occlusion*(1.-smoothstep(201.,252.,length(localPlant)));
      `)
  }
  function stamp(pool,strength,limit) {
    const array=pool.mesh.instanceMatrix.array
    for(let i=0;i<pool.mesh.count*16;i+=16){
      const x=127.5+(array[i+12]-c.x)*.5,z=127.5+(array[i+14]-c.y)*.5
      if(x<0||x>255||z<0||z>255)continue
      const r=max(1.15,sqrt(array[i]**2+array[i+2]**2)*.40)
      const f=min(1,max(0,(limit-2*sqrt((x-127.5)**2+(z-127.5)**2))*.026))
      if(f<=0)continue
      for(let b=max(0,floor(z-r));b<=min(255,z+r);b++){
        const dz=(b-z)**2
        for(let a=max(0,floor(x-r));a<=min(255,x+r);a++){
          const t=1.-(dz+(a-x)**2)/(r*r)
          if(t>0)field[b*256+a]=max(field[b*256+a],t*t*strength*f)
        }
      }
    }
  }
  let prev=-1
  return (x,z,quality,range)=>{
    if(prev===quality&&(x-c.x)**2+(z-c.y)**2<19*19)return
    prev=quality;c.set(Math.round(x),Math.round(z))
    field.fill(0);stamp(trees,184,range.x);stamp(shrubs,156,range.y)
    tex.needsUpdate=true
  }
}

export function makeFlora(scene,geo) {
  const {mask,clearance,ix}=coverMap(geo)
  const atlas=foliageTexture()
  const u={breeze:{value:new T.Vector2()},seconds:{value:0},floraCenter:{value:new T.Vector2()},ranges:{value:new T.Vector4()}}
  const leafy=leavesMaterial(u,atlas)
  const depth=leavesMaterial(u,atlas,true)
  const bladeMaterial=leavesMaterial(u,null)
  const stoneMaterial=new T.MeshLambertMaterial({vertexColors:true})
  const steam=steamCloud(scene,geo)
  const trees=patch(scene,clump(2),leafy,depth,25600,'山林')
  const shrubs=patch(scene,clump(2),leafy,depth,27300,'灌叢')
  const groundShade=canopyShade(scene,geo,trees,shrubs)
  const reeds=patch(scene,clump(2),leafy,depth,28000,'芒草與箭竹')
  const verge=patch(scene,tuft(),bladeMaterial,null,1700,'路肩草叢')
  const hills=patch(scene,clump(2),leafy,depth,20000,'山腰箭竹林')
  const rocks=patch(scene,outcrop(),stoneMaterial,null,760,'安山岩')
  const brimstone=patch(scene,outcrop(),stoneMaterial,null,780,'硫磺裸坡')
  {
    const r=random(24881)
    for(let i=0;i<1170;i++) {
      const x=331+r()*210,z=60+r()*169
      if(mask[ix(x,z)]!==3) continue
      const w=.9+r()**3*8
      brimstone.add(x,geo.height(x,z)-.13*w,z,w,w*(.45+r()),tau*r(),
        r()<.25?0xebc473:r()<.63?0xddd4bc:0x968475,.64+.79*r(),0,.7+.53*r())
    }
    brimstone.commit()
  }
  brimstone.mesh.renderOrder=1
  // The aerial image provides a coarse canopy indicator outside mapped woods.
  const canopy=document.createElement('canvas')
  canopy.width=canopy.height=1024
  const ctx=canopy.getContext('2d')
  if(geo.ortho?.image)ctx.drawImage(geo.ortho.image,0,0,1024,1024)
  const aerial=ctx.getImageData(0,0,1024,1024).data
  const px=(x,z)=>4*(Math.max(0,Math.min(1023,floor(512+z/5)))*1024+Math.max(0,Math.min(1023,floor(512+x/5))))
  // Greenness and darkness of the photo: tree canopy is dark green, lawns brighter green, roofs and asphalt grey.
  const treeShade=(x,z)=>{const q=px(x,z),g=aerial[q+1];return g-aerial[q]>3&&g-aerial[q+2]>4?max(0,min(1,(104-g)/34)):0}
  const lawn=(x,z)=>{const q=px(x,z);return aerial[q+1]-aerial[q]>7&&aerial[q+1]>aerial[q+2]+8}
  const layers=[]
  function layer(pool,space,distances,step,salt,plant) {
    const slot=pool===hills?1:layers.length
    if(slot<4) {
      const geometry=pool.mesh.geometry
      const band=new Float32Array(4*geometry.attributes.position.count)
      for(let v=slot;v<band.length;v+=4)band[v]=1
      geometry.setAttribute('band',new T.BufferAttribute(band,4))
    }
    // Retain neighbouring tiles in memory. Upload their contiguous instance
    // arrays nearest first, so the mountainside occludes more distant leaves.
    const block=slot===3?4:8, scale=space*block
    const mesh=pool.mesh
    const attr=mesh.geometry.attributes.variant
    let previous=new Map(),lastX=Infinity,lastZ=Infinity,lastQuality=-1
    function generate(tx,tz){
      const start=mesh.count
      for(let b=tz*block;b<(tz+1)*block;b++){
        for(let a=tx*block;a<(tx+1)*block;a++){
          const hash=Math.imul(a,73856093)^Math.imul(b,19349663)^salt
          const r=random(Math.imul(hash^(hash>>>16),0x27d4eb2d))
          const x=(a+r())*space,z=(b+r())*space
          if(abs(x)>2040 || abs(z)>2040)continue
          const index=ix(x,z),edge=clearance[index]/16,category=mask[index]
          if(edge<.74||category>4||category===3)continue
          plant(x,z,edge,category,r)
        }
      }
      if(mesh.count===start)return {count:0}
      return {count:mesh.count-start,
        matrix:mesh.instanceMatrix.array.slice(16*start,16*mesh.count),
        colors:mesh.instanceColor.array.slice(3*start,3*mesh.count),
        atlas:attr?.array.slice(2*start,2*mesh.count)}
    }
    layers.push((cx,cz,quality)=>{
      if(lastQuality===quality&&(cx-lastX)**2+(cz-lastZ)**2<step*step)return
      lastX=cx;lastZ=cz;lastQuality=quality
      const radius=distances[quality]
      if(slot<4&&pool!==hills)u.ranges.value.setComponent(slot,radius-step-scale*.5)
      const tiles=[],count=Math.ceil(radius/scale),i=floor(cx/scale),j=floor(cz/scale)
      for(let b=j-count;b<=j+count;b++){
        for(let a=i-count;a<=i+count;a++){
          const d=((a+.5)*scale-cx)**2+((b+.5)*scale-cz)**2
          if(d<radius*radius)tiles.push({a,b,d})
        }
      }
      tiles.sort((a,b)=>a.d-b.d)
      mesh.count=0
      const next=new Map()
      for(const {a,b} of tiles){
        const index=a+4096*b
        if(mesh.count+block*block>mesh.instanceMatrix.count)break
        const t=previous.get(index)
        if(t?.count) {
          mesh.instanceMatrix.array.set(t.matrix,mesh.count*16)
          mesh.instanceColor.array.set(t.colors,mesh.count*3)
          if(attr)attr.array.set(t.atlas,mesh.count*2)
          mesh.count+=t.count
        }
        next.set(index,t||generate(a,b))
      }
      previous=next
      pool.commit()
    })
  }
  const cluster=(x,z)=>.45*sin(.047*x+.056*z)+.28*sin(.064*x-.031*z)+.27*cos(.108*x-.125*z)
  layer(trees,4.64,[229,387,483],19,9143,(x,z,edge,k,r)=>{
    if(k===4||edge<2.9)return
    const hill=cluster(x,z)
    const shade=treeShade(x,z)
    const forest=k===1?.9:k===2?.01:.01+.9*shade
    if(r()>forest+.08*hill*shade)return
    const evergreen=false
    const h=(evergreen?10.4:6.7)*(1.12+.4*hill)*(.53+.88*r())*min(1,edge/5)
    const w=min((evergreen?.72:1.14)*h*(.8+.45*r()),1.74*edge)
    const type=evergreen?r()<.5?6:8:[4,5,9,10,11,13][floor(r()*6)]
    const tint=evergreen?0xe0e2d8:r()<.5?0xf4f3e0:0xeaf4f8
    trees.add(x,geo.height(x,z)-h*.21,z,w,h,r()*tau,tint,.52+r()*.64,type)
  })
  layer(shrubs,2.31,[89,167,204],8,51377,(x,z,edge,k,r)=>{
    if(k===4||edge<1.12)return
    const e=cluster(x,z)
    const sh=treeShade(x,z)
    if(r()>(k===2?.04:k===1?.9:.02+.55*sh)+.12*e*sh)return
    const w=min(edge*1.53,3.16+r()*3.07)
    const h=w*(.35+.39*r())
    const type=r()<.16?2:r()<.45?14:3
    shrubs.add(x,geo.height(x,z)-.28*h,z,w,h,r()*tau,r()<.47?0xeeedd4:0xf7f9f2,.51+.59*r(),type)
  })
  layer(reeds,.76,[26,52,64],3,76543,(x,z,edge,k,r)=>{
    if(!lawn(x,z)||r()<(k===4?.34:.55))return
    const thicket=cluster(x*1.03,z*1.03)
    const short=edge<1.36||k===4||(k===2&&r()<.61)
    const type=short?7:r()<.32+.32*thicket?2:r()<.29?0:r()<.42?1:15
    const h=(.83+r()*.91)*(short?.37:type===2?1.18:1)
    const w=min(1.59*edge,1.7+.88*r())
    reeds.add(x,geo.height(x,z)-h*.16,z,w,h,r()*tau,
      thicket>.23?0xe4e3c9:0xf9f6ef,.55+.43*r(),type)
  })
  layer(verge,.79,[8,13,17],1.6,223126,(x,z,edge,k,r)=>{
    if(!lawn(x,z)||edge>4.3&&r()<.32)return
    const h=(.15+.33*r())
    verge.add(x,geo.height(x,z)-.06,z,.54+.54*r(),h,r()*tau,0xcbbda8,.5+r()*.49)
  })
  layer(hills,2.96,[81,164,199],8,135313,(x,z,edge,k,r)=>{
    if(true)return
    const w=min(edge*1.42,5.4+4.94*r())
    const h=w*(.28+.24*r())*(k===2?.43:1)
    const type=r()<.44?12:r()<.42?2:15
    hills.add(x,geo.height(x,z)-.29*h,z,w,h,r()*tau,0xe2e0d0,.48+.42*r(),type)
  })
  hills.mesh.castShadow=false
  layer(rocks,3.54,[41,68,89],6,2121,(x,z,edge,k,r)=>{
    if(true)return
    const w=min(edge*1.4,.56+r()**3*3)
    rocks.add(x,geo.height(x,z)-.1*w,z,w,w*(.41+.57*r()),tau*r(),
      r()>.68?0x879176:0x8b8784,.42+.48*r(),0,.5+.76*r())
  })
  return (dt,camera,env,quality=1)=>{
    const {x,z}=camera.position
    u.floraCenter.value.set(x,z)
    for(const refresh of layers)refresh(x,z,quality)
    groundShade(x,z,quality,u.ranges.value)
    shrubs.mesh.castShadow=reeds.mesh.castShadow=quality>0
    trees.mesh.castShadow=true
    brimstone.mesh.visible=(x-440)**2+(z-140)**2<630**2
    u.seconds.value=env.time
    u.breeze.value.set(env.windX,env.windZ).clampLength(0,13).multiplyScalar(.019)
    leafy.color.setScalar(1-env.wet*.29)
    bladeMaterial.color.setScalar(1-env.wet*.29)
    stoneMaterial.color.setScalar(1-env.wet*.52)
    steam(dt,camera,env)
  }
}

// Shared plant geometry and shaders. Distribution is route-specific.
export {random,foliageTexture,leavesMaterial,clump,tuft,patch,canopyShade}
