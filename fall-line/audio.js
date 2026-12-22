// Layered, fully synthesised bike audio (no sample files are needed).
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function makeAudio(){
 let ac=null,master,layers={},muted=false,breathT=0,crowdBoost=0;
 function noiseBuffer(sec=2,brown=false){
  const b=ac.createBuffer(1,ac.sampleRate*sec,ac.sampleRate),d=b.getChannelData(0);let last=0;
  for(let i=0;i<d.length;i++){const w=Math.random()*2-1;if(brown){last=(last+.02*w)/1.02;d[i]=last*3.5}else d[i]=w}
  return b
 }
 function loop(buffer,type,freq,q=1){
  const src=ac.createBufferSource();src.buffer=buffer;src.loop=true;
  const f=ac.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;
  const g=ac.createGain();g.gain.value=0;src.connect(f).connect(g).connect(master);src.start();return {f,g,src}
 }
 function init(){
  if(ac)return ac.resume();
  try{ac=new (window.AudioContext||window.webkitAudioContext)()}catch{return}
  master=ac.createGain();master.gain.value=.8;
  const comp=ac.createDynamicsCompressor();comp.threshold.value=-14;master.connect(comp).connect(ac.destination);
  const white=noiseBuffer(2),brown=noiseBuffer(3,true);
  layers.wind=loop(brown,'bandpass',400,.5);
  layers.roll=loop(white,'bandpass',700,.9);
  layers.rumble=loop(brown,'lowpass',160,.7);
  layers.brake=loop(white,'bandpass',2600,3);
  layers.skid=loop(white,'bandpass',950,2.2);
  layers.crowd=loop(white,'bandpass',1100,.6);
  layers.crowd2=loop(brown,'bandpass',420,1.2);
  layers.ambience=loop(brown,'lowpass',500,.3);
  // Freehub: narrow pulse train through a high-pass filter, rate follows wheel speed.
  const real=new Float32Array(48),imag=new Float32Array(48);for(let i=1;i<48;i++)real[i]=1;
  const hub=ac.createOscillator();hub.setPeriodicWave(ac.createPeriodicWave(real,imag));
  const hp=ac.createBiquadFilter();hp.type='highpass';hp.frequency.value=2800;const hg=ac.createGain();hg.gain.value=0;
  hub.connect(hp).connect(hg).connect(master);hub.start();layers.hub={osc:hub,g:hg};
  // Brake squeal
  const sq=ac.createOscillator();sq.type='sine';sq.frequency.value=1850;const sg=ac.createGain();sg.gain.value=0;sq.connect(sg).connect(master);sq.start();layers.squeal={osc:sq,g:sg};
  layers.white=white;layers.brown=brown
 }
 function burst(freq,dur,vol,type='bandpass',q=1.5,buf){
  if(!ac||muted)return;const t=ac.currentTime,src=ac.createBufferSource();src.buffer=buf||layers.white;
  const f=ac.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;const g=ac.createGain();
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0005,t+dur);src.connect(f).connect(g).connect(master);src.start(t,Math.random());src.stop(t+dur+.05)
 }
 function thump(freq,dur,vol){
  if(!ac||muted)return;const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();
  o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(freq*.4,t+dur);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0005,t+dur);o.connect(g).connect(master);o.start(t);o.stop(t+dur+.02)
 }
 const set=(p,v,t=.06)=>{if(ac)p.setTargetAtTime(v,ac.currentTime,t)};
 return {
  init,get ctx(){return ac},
  set muted(m){muted=m;if(ac)set(master.gain,m?0:.8,.05)},get muted(){return muted},
  // Called each frame with the rider state.
  update(st,dt){
   if(!ac)return;const v=st.v,ground=!st.air&&!st.crashed,surf=st.surface;
   set(layers.wind.g.gain,clamp(v*v*.00028,0,.32));set(layers.wind.f.frequency,250+v*38);
   const rollVol=ground?clamp(v*.011,0,.2)*(surf==='snow'?.5:1):0;
   set(layers.roll.g.gain,rollVol);set(layers.roll.f.frequency,{cobble:520,dirt:380,snow:1800,wet:2400}[surf]+v*14);
   set(layers.rumble.g.gain,ground?clamp(v*.02*(surf==='cobble'?1.6:surf==='dirt'?1.2:.6),0,.45):0);
   const coast=!st.pedalling&&v>1.5&&!st.crashed;
   set(layers.hub.g.gain,coast?clamp(.012+v*.0012,0,.04):0,.03);set(layers.hub.osc.frequency,clamp(v/(2*Math.PI*.37)*36,8,900),.02);
   const b=Math.max(st.brakeF,st.brakeR)*(ground?1:0);
   set(layers.brake.g.gain,clamp(b*v*.006,0,.14));
   set(layers.squeal.g.gain,b>.7&&v>6?.012+.006*Math.sin(ac.currentTime*30):0,.05);
   set(layers.skid.g.gain,st.skid&&ground?clamp(.05+v*.01,0,.28):0,.03);
   crowdBoost=Math.max(0,crowdBoost-dt*.4);
   const crowd=clamp(st.crowd*.12+crowdBoost,0,.3);set(layers.crowd.g.gain,crowd);set(layers.crowd2.g.gain,crowd*.8);
   set(layers.ambience.g.gain,st.racing?.05:.03,.5);
   // Breathing: rate rises with effort; one exhale burst per cycle.
   breathT-=dt*(.35+v*.02+st.pedalling*.6);
   if(breathT<=0&&st.racing&&!st.crashed){breathT=1;burst(800,.45,.035,'bandpass',1.2)}
  },
  hit(kind,power=1){
   if(!ac||muted)return;
   switch(kind){
    case 'land':thump(70,.22,.35*clamp(power+.3,.3,1));burst(3400,.07,.08*power+.02,'bandpass',4);burst(180,.18,.25*power,'lowpass',.7,layers.brown);break;
    case 'bump':thump(90,.08,.05*power);burst(3800,.04,.04*power,'bandpass',5);break;
    case 'chain':burst(4200,.05,.05*power,'bandpass',6);break;
    case 'hop':thump(130,.08,.12);break;
    case 'shift':burst(5200,.03,.05,'bandpass',8);thump(900,.02,.03);break;
    case 'crash':burst(600,.6,.5,'lowpass',.8);thump(55,.5,.5);setTimeout(()=>burst(2600,.25,.18,'bandpass',3),90);setTimeout(()=>burst(1800,.2,.14,'bandpass',3),260);break;
    case 'scrape':burst(2200,.18,.12*power,'bandpass',2);break;
    case 'cheer':crowdBoost=Math.min(.35,crowdBoost+.25*power);break;
    case 'beep':thump(880,.14,.12);break;
    case 'go':thump(1320,.3,.16);break;
    case 'gate':thump(940,.18,.1);break;
    case 'miss':thump(110,.2,.16);break;
    case 'finish':thump(1100,.6,.16);crowdBoost=.35;break;
   }
  }
 }
}
