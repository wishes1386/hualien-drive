// Synthesised ambience on the engine's audio context: wind (grows with speed), rain, and a city traffic bed.
// Everything is filtered noise, so there are no audio files to load.
const noiseBuffer=(ctx,kind)=>{
 const n=ctx.sampleRate*3,buf=ctx.createBuffer(1,n,ctx.sampleRate),d=buf.getChannelData(0);
 let last=0,b0=0,b1=0,b2=0;
 for(let i=0;i<n;i++){
  const w=Math.random()*2-1;
  if(kind==='brown'){last=(last+.02*w)/1.02;d[i]=last*3.5}
  else if(kind==='pink'){b0=.99765*b0+w*.099046;b1=.963*b1+w*.2965164;b2=.57*b2+w*1.0526913;d[i]=(b0+b1+b2+w*.1848)*.2}
  else d[i]=w;
 }
 // cross-fade the loop seam
 const f=2000;for(let i=0;i<f;i++){const t=i/f;d[i]=d[i]*t+d[n-f+i]*(1-t)}
 return buf;
};
const layer=(ctx,kind,out)=>{
 const src=ctx.createBufferSource();src.buffer=noiseBuffer(ctx,kind);src.loop=true;
 const gain=ctx.createGain();gain.gain.value=0;src.connect(gain);gain.connect(out);src.start();
 return {src,gain};
};

export function ambience(ctx,out){
 const bus=ctx.createGain();bus.gain.value=1;bus.connect(out);
 // wind: pink noise, low-pass opens with speed
 const wind=layer(ctx,'pink',bus),windF=ctx.createBiquadFilter();windF.type='lowpass';windF.frequency.value=400;windF.Q.value=.6;
 wind.gain.disconnect();wind.gain.connect(windF);windF.connect(bus);
 // rain: white noise, band shaped to hiss + patter
 const rain=layer(ctx,'white',bus),rainHP=ctx.createBiquadFilter(),rainLP=ctx.createBiquadFilter();
 rainHP.type='highpass';rainHP.frequency.value=1800;rainLP.type='lowpass';rainLP.frequency.value=7500;
 rain.gain.disconnect();rain.gain.connect(rainHP);rainHP.connect(rainLP);rainLP.connect(bus);
 // traffic: brown rumble + mid-band swell that drifts like passing vehicles
 const rumble=layer(ctx,'brown',bus),rumbleF=ctx.createBiquadFilter();rumbleF.type='lowpass';rumbleF.frequency.value=220;
 rumble.gain.disconnect();rumble.gain.connect(rumbleF);rumbleF.connect(bus);
 const swell=layer(ctx,'pink',bus),swellF=ctx.createBiquadFilter();swellF.type='bandpass';swellF.frequency.value=700;swellF.Q.value=.8;
 swell.gain.disconnect();swell.gain.connect(swellF);swellF.connect(bus);
 const lfo=ctx.createOscillator(),lfoG=ctx.createGain();lfo.frequency.value=.13;lfoG.gain.value=.5;lfo.connect(lfoG);lfo.start();
 const mod=ctx.createGain();mod.gain.value=.5;lfoG.connect(mod.gain);swellF.disconnect();swellF.connect(mod);mod.connect(bus);
 const set=(p,v,t=.4)=>p.setTargetAtTime(v,ctx.currentTime,t);
 return {
  // speed m/s, rain 0..1, wind m/s (weather), traffic 0..1 (density), urban 0..1 (near buildings), covered: inside tunnel etc. not used
  update({speed=0,rain:r=0,wind:w=0,traffic=0,urban=1}){
   const v=Math.min(1,Math.abs(speed)/28),air=Math.min(1,w/12);
   set(wind.gain.gain,.02+.34*v*v+.12*air);set(windF.frequency,260+1500*v+500*air,.3);
   set(rain.gain.gain,.28*Math.min(1,r*1.2));
   set(rumble.gain.gain,(.05+.22*traffic)*urban);
   set(swell.gain.gain,(.01+.09*traffic)*urban);
  }
 };
}
