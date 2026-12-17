// Arc length along the driving line, in metres including grade. Steering
// always goes through the same tyre and suspension model as manual input.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function navigation(geo,car){
 const pts=geo.route,n=pts.length-1;
 const s=[0],segments=[],limit=Array(n+1).fill(9.4);
 for(let i=0;i<n;i++){
  const [x,y,z]=pts[i],[a,b,c]=pts[i+1],dx=a-x,dz=c-z;
  const len=Math.hypot(dx,b-y,dz),plan=Math.hypot(dx,dz);
  s.push(s[i]+len);
  segments.push({x,z,dx,dz,len,plan,yaw:Math.atan2(dx,-dz)});
 }
 const length=s[n];
 // Limit lateral acceleration in bends and start braking before the apex.
 limit[n]=0;
 for(let i=n-1;i>0;i--){
  const a=segments[i-1],b=segments[i];
  const curvature=Math.abs(Math.sin(b.yaw-a.yaw))*2/(a.plan+b.plan);
  limit[i]=Math.min(limit[i],Math.sqrt(3.6/Math.max(.001,curvature)));
 }
 for(let i=n-1;i>=0;i--)limit[i]=Math.min(limit[i],Math.sqrt(limit[i+1]**2+5*segments[i].len));
 function project(){
  let index=0,d2=Infinity,progress=0;
  for(let i=0;i<n;i++){
   const a=segments[i],x=car.x-a.x,z=car.z-a.z;
   if(x*x+z*z>d2+2*a.plan*Math.sqrt(d2)+a.plan*a.plan)continue;
   const t=clamp((x*a.dx+z*a.dz)/(a.plan*a.plan));
   const d=(x-t*a.dx)**2+(z-t*a.dz)**2;
   if(d<d2){index=i;d2=d;progress=s[i]+a.len*t}
  }
  return {index,progress,remaining:length-progress,offset:Math.sqrt(d2)};
 }
 function drive(e){
  const {index,progress,remaining}=project();
  if(remaining<.48)return {gas:0,brake:0,turn:0,hand:true};
  let i=index;
  const look=Math.min(length,progress+3.25+.46*Math.max(0,car.speed));
  while(i<n-1&&s[i+1]<look)i++;
  const a=segments[i],t=(look-s[i])/a.len;
  // Move closer to the centre of the much narrower, unmarked service road.
  const side=1.52;
  const x=a.x+t*a.dx-side*a.dz/a.plan-car.x,z=a.z+t*a.dz+side*a.dx/a.plan-car.z;
  const turn=remaining<2?0:Math.atan(2*car.wheelbase*Math.sin(Math.atan2(x,-z)-car.yaw)/Math.max(2,Math.hypot(x,z)))/car.steerLimit;
  const fraction=(progress-s[index])/segments[index].len;
  const v=Math.sqrt(limit[index]**2*(1-fraction)+limit[index+1]**2*fraction);
  const target=v*(1-.14*e.wet);
  return {gas:clamp(.8*(target-car.speed)),brake:clamp(.45*(car.speed-target)),hand:false,turn:clamp(turn,-1,1)};
 }
 return {length,project,drive};
}
