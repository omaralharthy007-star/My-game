import * as T from 'three';
import {Sky} from 'three/examples/jsm/objects/Sky.js';
import {courses,bikes,events} from './courses.js';
import {drawing} from './garage.js';
import {makeTrack} from './track.js';
import {createRider,stepRider,place,autopilot} from './physics.js';
import {makeLibrary} from './materials.js';
import {makeMaterials,buildWorld,shared} from './world.js';
import {makeCockpit,makeBike} from './bikeModel.js';
import {makeAudio} from './audio.js';
import {loadProfile,saveProfile,buyOrEquip,payout} from './profile.js';
const $=id=>document.getElementById(id),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),{sin,cos,abs,PI,max,min,floor,exp,atan2,sqrt}=Math,clamp=(x,a,b)=>max(a,min(b,x));

// ---------------- profile & settings ----------------
const store=(()=>{try{const s=window.localStorage;s.getItem('x');return s}catch{return {}}})();
const profile=loadProfile(store),S=profile.settings,save=()=>saveProfile(profile,store);
const touch=navigator.maxTouchPoints>0,params=new URLSearchParams(location.search);
const QUALITY=['low','medium','high','ultra'],PRESET=[{pr:.75,shadow:0},{pr:1.15,shadow:1024},{pr:1.6,shadow:2048},{pr:2,shadow:4096}];
const autoDrive=params.has('auto');
const qLevel=()=>S.quality==='auto'?(touch?1:2):max(0,QUALITY.indexOf(S.quality));
let Q=qLevel();
let route=clamp(profile.map|0,0,3),eventId=clamp(profile.event|0,0,2),bike=bikes[profile.equipped]||bikes[0],view=profile.equipped;

// ---------------- renderer ----------------
const canvas=document.createElement('canvas'),gl=params.has('canvas')?null:canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'});
const renderer=gl?new T.WebGLRenderer({canvas,context:gl}):{domElement:canvas,shadowMap:{},info:{render:{}},setPixelRatio(){},setSize(w,h){canvas.width=w;canvas.height=h},render:paint,getPixelRatio:()=>1};
document.body.prepend(renderer.domElement);
if(gl){renderer.toneMapping=T.ACESFilmicToneMapping;renderer.outputColorSpace=T.SRGBColorSpace;renderer.shadowMap.type=T.PCFSoftShadowMap}
const scene=new T.Scene(),cam=new T.PerspectiveCamera(75,1,.03,1400),world=new T.Group();
scene.add(cam,world);scene.fog=new T.FogExp2(0xc7e1ed,.006);
const sun=new T.DirectionalLight(0xfff1dc,3.2),hemi=new T.HemisphereLight(0xcfe6ff,0x7a6a58,.35);
scene.add(sun,sun.target,hemi);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:1,far:160});sun.shadow.normalBias=.03;sun.shadow.bias=-.0002;
const sky=new Sky();sky.scale.setScalar(4500);
const pmrem=gl?new T.PMREMGenerator(renderer):null;
let pixelRatio=1,prMax=1,lib=null,mats=null,matCache={};
function applyQuality(){
 Q=qLevel();const p=PRESET[Q];prMax=min(p.pr,devicePixelRatio||1);pixelRatio=prMax;cam.far=[380,900,1400,1400][Q];cam.updateProjectionMatrix();
 renderer.setPixelRatio(pixelRatio);renderer.shadowMap.enabled=!!p.shadow;sun.castShadow=!!p.shadow;
 if(p.shadow){sun.shadow.mapSize.set(p.shadow,p.shadow);sun.shadow.map?.dispose();sun.shadow.map=null}
 if(gl){for(const k in matCache)for(const m of Object.values(matCache[k]))if(m?.dispose&&!Array.isArray(m))m.dispose();matCache={};lib=makeLibrary(Q)}
}
function resize(){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
addEventListener('resize',resize);

// ---------------- course ----------------
let trk,heading,elevation,width,ramp,P,L,woods,snow,night,track,sections,obstacles,gates,minimap=null,crowd=[];
const LOOK=[
 {elev:34,az:205,turb:5,ray:1.3,fog:0xcfdde4,dens:.0042,sun:0xfff0d8,si:3.3,exp:.62},
 {elev:24,az:250,turb:8,ray:2.2,fog:0xd8d4b0,dens:.0075,sun:0xffd9a8,si:3,exp:.6},
 {elev:20,az:160,turb:2.2,ray:.9,fog:0xdbe8f4,dens:.006,sun:0xf6fbff,si:3.4,exp:.55},
 {night:true,fog:0x2a2347,dens:.011,sun:0x8aa0ff,si:1.4,exp:1.35}
];
function buildCourse(){
 for(const o of [...world.children]){o.geometry?.dispose();world.remove(o)}
 trk=makeTrack(route,eventId);({heading,elevation,width,ramp,P,L,woods,snow,night,sections,obstacles,gates}=trk);track=trk.course;
 if(gl){
  mats=matCache[route]??=makeMaterials(lib,route);
  ({crowd}=buildWorld({trk,mats,group:world,quality:Q,eventId}));
  const look=LOOK[route];
  scene.fog.color.set(look.fog);scene.fog.density=look.dens*(Q===0?1.7:1);sun.color.set(look.sun);sun.intensity=look.si;renderer.toneMappingExposure=look.exp;
  scene.environment?.dispose?.();
  if(look.night){
   scene.remove(sky);scene.background=new T.Color(0x120f26);
   const env=new T.Scene();env.background=new T.Color(0x1a1533);
   for(let i=0;i<24;i++){const m=new T.Mesh(new T.BoxGeometry(2,8,.2),new T.MeshBasicMaterial({color:[0xff378d,0x43efff,0xffc55f,0x66dfff][i%4]}));m.position.set(sin(i)*14,2+i%3*3,cos(i)*14);m.lookAt(0,2,0);env.add(m)}
   scene.environment=pmrem.fromScene(env,.02).texture;scene.environmentIntensity=1.2;hemi.intensity=.9;hemi.color.set(0x6a5cff);hemi.groundColor.set(0x1a1030)
  }else{
   scene.add(sky);scene.background=null;
   const u=sky.material.uniforms,phi=T.MathUtils.degToRad(90-look.elev),theta=T.MathUtils.degToRad(look.az);
   u.turbidity.value=look.turb;u.rayleigh.value=look.ray;u.mieCoefficient.value=.004;u.mieDirectionalG.value=.82;
   sunDir.setFromSphericalCoords(1,phi,theta);u.sunPosition.value.copy(sunDir);
   const env=new T.Scene(),s2=new Sky();s2.scale.setScalar(1000);s2.material.uniforms.sunPosition.value.copy(sunDir);
   for(const k of ['turbidity','rayleigh','mieCoefficient','mieDirectionalG'])s2.material.uniforms[k].value=u[k].value;env.add(s2);
   scene.environment=pmrem.fromScene(env).texture;scene.environmentIntensity=.75;hemi.intensity=.3;hemi.color.set(0xcfe6ff);hemi.groundColor.set(0x7a6a58)
  }
 }
 drawMinimap();
}
const sunDir=V(.4,.8,.3);

// ---------------- rider, models, input ----------------
let rider,cockpit=null,bikeMesh=null;
let modelKey='';
function makeModels(){
 if(!gl||modelKey===bike.color+Q)return;modelKey=bike.color+Q;
 for(const m of [cockpit?.root,bikeMesh?.root])if(m){m.parent?.remove(m);m.traverse(o=>o.geometry?.dispose())}
 const color=new T.Color(bike.color).getHex();
 cockpit=makeCockpit(color,Q>=2?1:0);cam.add(cockpit.root);
 bikeMesh=makeBike(color,Q>=2?1:0);scene.add(bikeMesh.root)
}
const keys={},hold={front:0,rear:0,down:0,up:0},input={steer:0,pedal:0,front:0,rear:0,lean:0,assist:true,jump:false};
let touchSteer=0,tiltSteer=0,tiltZero=null,padSteer=0,padState={},keySteer=0;
const mapping={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowDown:'down',KeyS:'down',ArrowUp:'up',KeyW:'up',KeyQ:'front',KeyE:'rear',ShiftLeft:'manual',ShiftRight:'manual'};
function readInput(dt){
 const ramp=(k,on,rate=4.5)=>hold[k]=on?min(1,hold[k]+dt*rate):max(0,hold[k]-dt*8);
 const kTarget=(keys.right?1:0)-(keys.left?1:0);
 keySteer+=(kTarget-keySteer)*(1-exp(-dt*(arcadeMode()?10:kTarget?5.5:9)));
 pollPad();
 let steer=keySteer+touchSteer+(S.tilt?tiltSteer:0)+padSteer;
 input.steer=clamp(steer*S.sensitivity,-1,1);
 ramp('down',keys.down||padState.brake);ramp('up',keys.up||padState.pedal);
 ramp('front',keys.front||keys.tfront||padState.front);ramp('rear',keys.rear||keys.trear||padState.rear);
 const air=rider.air;
 input.pedal=air?0:hold.up;
 input.front=air?0:max(hold.front,hold.down*(arcadeMode()?.45:.7));input.rear=air?0:max(hold.rear,hold.down);
 input.lean=air?clamp(hold.down+hold.rear-hold.up-hold.front+(padState.lean||0),-1,1):(keys.manual?1:0)+(padState.lean>0?padState.lean:0);
 input.assist=S.assist;input.autoPedal=S.autoPedal;input.arcade=arcadeMode();
}
function pollPad(){
 let gp=null;try{gp=navigator.getGamepads?.()[0]}catch{}if(!gp){padSteer=0;padState={};return}
 const dz=v=>abs(v)<.12?0:v;padSteer=dz(gp.axes[0]);
 const b=i=>gp.buttons[i]?.value||0,prev=padState;
 padState={pedal:b(0)>.5||b(5)>.5,brake:false,rear:b(6)>.3,front:b(7)>.3,lean:-dz(gp.axes[1]),jump:b(2)>.5,cam:b(3)>.5,pause:b(9)>.5};
 if(padState.jump&&!prev.jump)jump();if(padState.cam&&!prev.cam)toggleCamera();if(padState.pause&&!prev.pause)(mode==='race'?overlay(false):mode==='paused'&&ride(false))
}
function jump(){if(mode==='race'&&!rider.crashed)input.jump=true}

// ---------------- state ----------------
let mode='menu',elapsed=0,penalty=0,points=0,combo=0,clean=0,gateCount=0,sector=0,best=0,splits=[],pbSplits=[],lastDelta=null,msgTime=0,crashes=0;
let s=0,x=0,steer=0,bounce=0,style=0,trick=0,alt=0;   // mirrored for the canvas fallback
const arcadeMode=()=>S.steering!=='realistic';
const key=()=>route+':'+eventId+(arcadeMode()?'':':r');
const fmt=t=>{const cs=Math.round(t*100);return floor(cs/6000)+':'+((cs%6000)/100).toFixed(2).padStart(5,'0')};
const recordText=(i,j,book=profile.records)=>{const rec=book[i+':'+j+(book===profile.records&&!arcadeMode()?':r':'')];return !rec?'—':j===2?rec.value+' pts':fmt(rec.value)};
const audio=makeAudio();

// ---------------- menus (structure from Fall Line 2) ----------------
function show(id){
 for(const name of ['play','garage','records','result','settings'])$(name).hidden=id!==name;
 ['home','shop','log','opts'].forEach((name,i)=>$(name).classList.toggle('selected',['play','garage','records','settings'][i]===id));
 $('cash').innerHTML='<em>CR</em>'+profile.credits;
 $('rank').textContent='Level '+(1+floor(profile.runs/3))+'  /  '+profile.runs+' finishes';
 $('controls').textContent=arcadeMode()?(touch?'Hold arrows to steer  /  Brake  /  Tap jump in the air to trick':'← → Steer  /  ↓ Brake  /  Space Jump  /  Space again Trick  /  C Camera'):touch?'Drag left side to steer  /  FRONT + REAR brakes  /  In the air the brakes pitch the bike':'A D steer  /  W pedal  /  S brake (Q front, E rear)  /  Space hop  /  Shift manual  /  C camera';
 document.querySelector('nav').hidden=id==='result';
}
function menu(){
 mode='menu';clearInput();$('hud').hidden=true;$('screen').hidden=$('audio').hidden=false;
 show('play');bike=bikes[profile.equipped];view=profile.equipped;
 const record=profile.records[key()];best=record?.value||0;pbSplits=record?.splits||[];
 $('badge').textContent='Downhill series  /  0'+(route+1);
 $('options').innerHTML=[[track.name,track.locale+' · '+L+' m · '+track.surface],[events[eventId],'Event 0'+(eventId+1)+' / 03']].map(([name,label],i)=>'<div class="picker"><button aria-label="Previous '+(i?'event':'course')+'" data-swap="'+i+'" data-dir="-1">‹</button><div><small>'+label+'</small><strong>'+name+'</strong></div><button aria-label="Next '+(i?'event':'course')+'" data-swap="'+i+'" data-dir="1">›</button></div>').join('');
 const extra=route===0&&eventId!==1?' Two split sections: the left terrace ends in a stair gap.':'';
 $('brief').innerHTML=['Beat '+(arcadeMode()?track.goldArcade:track.gold)+'s for gold. '+(arcadeMode()?'Steer into the bends to hold your line.':'Brake before the tight bends.')+extra,'Ride through '+gates.length+' blue gates. Miss one and add 3s.','Jump, then tap jump again to trick. Land level with the slope.'+extra][eventId]+'<br><span class="gold">Best &nbsp; '+recordText(route,eventId)+'</span>';
 $('bike').textContent=bike.name+'  /  Garage';
 makeModels();rider=createRider(trk,bike);rider.v=9;attract=true
}
$('options').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;const dir=+b.dataset.dir;
 if(b.dataset.swap==='0')profile.map=route=(route+4+dir)%4;else profile.event=eventId=(eventId+3+dir)%3;
 save();buildCourse();menu()
};
function garage(){
 show('garage');const b=bikes[view],owned=profile.owned.includes(view);
 $('bikePic').innerHTML=drawing(b.color,view);
 $('model').innerHTML='<small>0'+(view+1)+' / 05</small><strong style="color:'+b.color+'">'+b.name+'</strong>';
 $('meters').innerHTML=[['Speed',b.speed/32],['Grip',b.grip/1.5],['Brakes',b.brakes/20],['Jump',b.lift/7],['Travel',(b.travel??.2)/.22]].map(([n,val])=>'<div class="meter"><span>'+n+'</span><i><b style="width:'+Math.round(val*100)+'%;background:'+b.color+'"></b></i></div>').join('');
 $('tip').textContent=b.note+' '+Math.round((b.travel??.2)*1000)+' mm travel.'+(!owned&&b.cost>profile.credits?' Earn '+(b.cost-profile.credits)+' more CR.':'');
 $('buy').disabled=!owned&&profile.credits<b.cost;
 $('buy').textContent=owned?(profile.equipped===view?'Equipped ✓':'Equip bike'):'Unlock · '+b.cost+' CR'
}
$('buy').onclick=()=>{if(buyOrEquip(profile,bikes,view)){save();menu()}};
$('prev').onclick=()=>{view=(view+4)%5;garage()};$('next').onclick=()=>{view=(view+1)%5;garage()};
$('shop').onclick=$('bike').onclick=()=>{view=profile.equipped;garage()};
$('log').onclick=()=>{
 show('records');
 const legacy=Object.keys(profile.legacy).length;
 $('records').innerHTML='<h2>Race <em>log</em></h2><small>Time trial &nbsp; / &nbsp; Slalom &nbsp; / &nbsp; Freestyle</small>'+courses.map((c,i)=>'<div class="row"><div>'+c.name+'<small>'+c.locale+'</small></div><span>'+[0,1,2].map(j=>recordText(i,j)).join(' · ')+(legacy?'<small>Fall Line 2: '+[0,1,2].map(j=>recordText(i,j,profile.legacy)).join(' · ')+'</small>':'')+'</span></div>').join('')+'<button class="primary" id="done">Back to ride</button>';
 $('done').onclick=menu
};
// Settings
function settings(){
 show('settings');
 const opt=(id,label,values,cur,names=values)=>'<label class="set"><span>'+label+'</span><select id="'+id+'">'+values.map((v,i)=>'<option value="'+v+'"'+(String(v)===String(cur)?' selected':'')+'>'+names[i]+'</option>').join('')+'</select></label>';
 $('settings').innerHTML='<h2>Set<em>tings</em></h2>'+
  opt('sQuality','Graphics',['auto','low','medium','high','ultra'],S.quality,['Auto ('+QUALITY[touch?1:2]+')','Low','Medium','High','Ultra'])+
  opt('sSteer','Steering',['arcade','realistic'],S.steering,['Arcade (Fall Line 2 style)','Realistic (lean and grip)'])+
  opt('sCamera','Camera',['helmet','chase'],S.camera,['Helmet camera','Chase camera'])+
  opt('sShake','Camera shake',['full','reduced','off'],S.shake,['Full','Reduced','Off'])+
  '<label class="set"><span>Steering sensitivity</span><input id="sSens" type="range" min=".5" max="1.6" step=".05" value="'+S.sensitivity+'"><b id="sSensV">'+S.sensitivity.toFixed(2)+'</b></label>'+
  opt('sAssist','Landing assist',[true,false],S.assist,['On','Off'])+
  opt('sPedal','Auto-pedal when slow',[true,false],S.autoPedal,['On','Off'])+
  (touch?opt('sTilt','Tilt steering (gyroscope)',[false,true],S.tilt,['Off','On'])+opt('sSwap','Touch layout',[false,true],S.swap,['Steer left, brakes right','Steer right, brakes left']):'')+
  opt('sFps','Performance overlay',[false,true],S.fps,['Hidden','Shown'])+
  '<div class="row"><button class="primary" id="sDone">Save</button></div>';
 $('sSens').oninput=e=>{$('sSensV').textContent=(+e.target.value).toFixed(2)};
 $('sDone').onclick=()=>{
  const oldQ=S.quality,b=v=>v==='true';
  Object.assign(S,{steering:$('sSteer').value,quality:$('sQuality').value,camera:$('sCamera').value,shake:$('sShake').value,sensitivity:+$('sSens').value,assist:b($('sAssist').value),autoPedal:b($('sPedal').value),fps:b($('sFps').value)});
  if(touch){S.tilt=b($('sTilt').value);S.swap=b($('sSwap').value)}
  save();layout();best=profile.records[key()]?.value||0;if(S.quality!==oldQ){applyQuality();buildCourse()}menu()
 }
}
$('opts').onclick=settings;
$('home').onclick=$('back').onclick=$('quit').onclick=menu;
$('start').onclick=()=>ride();

// ---------------- race flow ----------------
function notice(text,t=1){$('msg').textContent=text;msgTime=t}
function clearInput(){for(const k in keys)keys[k]=false;touchSteer=0;document.querySelectorAll('.on').forEach(b=>b.classList.remove('on'))}
let attract=false;
async function ride(reset=true){
 audio.init();clearInput();attract=false;
 if(S.tilt&&touch&&window.DeviceOrientationEvent?.requestPermission){try{await DeviceOrientationEvent.requestPermission()}catch{}}
 tiltZero=null;tiltSteer=0;
 if(reset){
  rider=createRider(trk,bike);rider.v=6;splits=[];points=combo=clean=gateCount=sector=crashes=0;elapsed=penalty=0;lastDelta=null;
  marks.count=0;marks.instanceMatrix.needsUpdate=true;markIndex=0;notice('GO',.7);audio.hit('go')
 }
 mode='race';$('screen').hidden=$('audio').hidden=true;$('hud').hidden=false
}
function overlay(end){
 mode=end?'end':'paused';clearInput();$('screen').hidden=$('audio').hidden=false;$('hud').hidden=true;
 const total=elapsed+penalty,score=eventId===2?points:total,record=!profile.records[key()]||(eventId===2?score>best:score<best);
 const {medal,credits}=payout(track,eventId,total,points,penalty,record,arcadeMode());
 if(end){
  if(record){best=score;pbSplits=splits.slice();profile.records[key()]={value:best,splits:pbSplits}}
  profile.runs++;profile.credits+=credits;save();audio.hit('finish')
 }
 show('result');
 $('course').textContent=track.name+' / '+events[eventId]+(end&&record?' / New best':'');
 $('heading').innerHTML=end?'<em>'+['BRONZE','SILVER','GOLD'][medal]+'</em>':'PAUSED';
 $('desc').innerHTML=(eventId===2?points+' pts · '+clean+' tricks':fmt(total)+' · +'+penalty+'s penalties')+' · '+floor(rider.s)+' m · '+crashes+' crash'+(crashes===1?'':'es')+'<br>'+(eventId===1?gateCount+'/'+gates.length+' gates · ':'')+'Air time '+rider.airTime.toFixed(1)+'s · Best '+recordText(route,eventId)+(end?'<br><b class="gold">+'+credits+' CR</b>':'');
 $('go').textContent=end?'Race again ↻':'Resume ▶';$('again').hidden=end
}
$('go').onclick=()=>ride(mode!=='paused');$('again').onclick=$('reset').onclick=()=>ride();$('pause').onclick=()=>overlay(false);
function toggleCamera(){S.camera=S.camera==='helmet'?'chase':'helmet';save();notice(S.camera==='helmet'?'HELMET CAM':'CHASE CAM',.7)}
$('cam').onclick=toggleCamera;
$('audio').onclick=()=>{audio.init();audio.muted=!audio.muted;$('audio').textContent=audio.muted?'SOUND OFF':'SOUND ON';audio.hit('beep')};

// ---------------- controls ----------------
for(const b of document.querySelectorAll('[data-key]')){
 const k=b.dataset.key;
 b.onpointerdown=e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch{}if(k==='jump')jump();else keys[k]=true;b.classList.add('on')};
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>{keys[k]=false;b.classList.remove('on')}
}
{const zone=$('steerZone'),knob=$('knob');let id=null,x0=0;
 zone.onpointerdown=e=>{e.preventDefault();id=e.pointerId;try{zone.setPointerCapture(id)}catch{}x0=e.clientX;knob.style.left=x0+'px';knob.style.top=e.clientY+'px';knob.hidden=false};
 zone.onpointermove=e=>{if(e.pointerId!==id)return;const r=min(innerWidth,innerHeight)*.22;touchSteer=clamp((e.clientX-x0)/r,-1,1);knob.firstChild.style.transform='translateX('+touchSteer*40+'px)'};
 zone.onpointerup=zone.onpointercancel=zone.onlostpointercapture=()=>{id=null;touchSteer=0;knob.hidden=true}}
addEventListener('deviceorientation',e=>{
 if(!S.tilt||mode!=='race'||e.beta==null)return;
 const ang=screen.orientation?.angle??window.orientation??0,raw=ang===90?e.beta:ang===-90||ang===270?-e.beta:e.gamma;
 if(tiltZero===null)tiltZero=raw;tiltSteer=clamp((raw-tiltZero)/22,-1,1)
});
addEventListener('keydown',e=>{
 if(e.repeat)return;if(mode==='menu'&&e.target?.tagName==='BUTTON'&&(e.code==='Space'||e.code==='Enter'))return;
 if(['SELECT','INPUT'].includes(e.target?.tagName))return;
 const k=e.code;if(k==='Space'||k==='Enter'||k.startsWith('Arrow'))e.preventDefault();
 if(k==='Escape'||k==='KeyP'){if(mode==='race')overlay(false);else if(mode==='paused')ride(false);return}
 if(k==='KeyC'){toggleCamera();return}
 if(k==='KeyR'&&mode!=='menu')ride();else if(mode!=='race'&&(k==='Enter'||k==='Space')&&!$('play').hidden)ride(mode!=='paused');
 else if(k==='Space')jump();else if(mapping[k])keys[mapping[k]]=true
});
addEventListener('keyup',e=>{if(mapping[e.code])keys[mapping[e.code]]=false});
addEventListener('blur',()=>{if(mode==='race')overlay(false)});
function layout(){document.body.classList.toggle('arcade',arcadeMode());document.body.classList.toggle('swap',!!S.swap);document.body.classList.toggle('touch',touch);$('fps').hidden=!S.fps}

// ---------------- effects: tyre marks and dust ----------------
const MARKS=700,marks=new T.InstancedMesh(new T.PlaneGeometry(.07,.42).rotateX(-PI/2),new T.MeshBasicMaterial({color:0x111111,transparent:true,opacity:.42,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),MARKS);
marks.count=0;marks.frustumCulled=false;scene.add(marks);let markIndex=0,lastMark=0;
const DUST=260,dustGeo=new T.BufferGeometry(),dustPos=new Float32Array(DUST*3),dustVel=new Float32Array(DUST*3),dustLife=new Float32Array(DUST);
dustGeo.setAttribute('position',new T.BufferAttribute(dustPos,3));
const dust=new T.Points(dustGeo,new T.PointsMaterial({size:.32,transparent:true,opacity:.5,depthWrite:false,color:0xcfc3ad}));dust.frustumCulled=false;scene.add(dust);let dustNext=0;
const mo=new T.Object3D();
function mark(sx,xx,yaw){
 const p=P(sx,xx);p.y=trk.groundY(sx,xx)+.012;mo.position.copy(p);mo.rotation.set(0,-yaw,0);mo.updateMatrix();
 marks.setMatrixAt(markIndex%MARKS,mo.matrix);markIndex++;marks.count=min(MARKS,markIndex);marks.instanceMatrix.needsUpdate=true
}
function puff(p,n,spread=1.2,up=1.4){for(let i=0;i<n;i++){const k=dustNext++%DUST;dustPos.set([p.x,p.y+.05,p.z],k*3);dustVel.set([(Math.random()-.5)*spread,Math.random()*up,(Math.random()-.5)*spread],k*3);dustLife[k]=1}}
function updateDust(dt){for(let k=0;k<DUST;k++){if(dustLife[k]<=0){dustPos[k*3+1]=-1e4;continue}dustLife[k]-=dt*.9;for(let j=0;j<3;j++)dustPos[k*3+j]+=dustVel[k*3+j]*dt;dustVel[k*3+1]-=dt*.8}dustGeo.attributes.position.needsUpdate=true}

// ---------------- physics events ----------------
function handle(ev){
 switch(ev.type){
  case 'land':
   audio.hit('land',ev.power);if(ev.power>.3)puff(P(rider.s,rider.x,trk.groundY(rider.s,rider.x)-elevation(rider.s)),12);
   if(ev.trick){clean++;combo=min(combo+1,5);const gain=(150+floor(ev.air*10)*10)*combo;points+=gain;notice('WHIP  ×'+combo+'   +'+gain,.8);audio.hit('cheer',.8)}
   if(eventId===2)points+=floor(ev.air*25);
   if(ev.air>.6&&!ev.trick)audio.hit('cheer',.4);break;
  case 'sketchy':notice('SKETCHY LANDING',.7);break;
  case 'crash':crashes++;penalty+=2;combo=0;notice(ev.cause.toUpperCase()+'   +2s',1.4);audio.hit('crash');crashFx();break;
  case 'respawn':notice('BACK ON',.5);break;
  case 'hop':audio.hit('hop');break;
  case 'trick':audio.hit('beep');break;
  case 'scrape':audio.hit('scrape',min(1,ev.power/3));if(ev.power>1.5)notice('BARRIER',.5);break;
  case 'clear':notice('CLEAN HOP',.65);break;
  case 'gate':if(ev.hit){gateCount++;audio.hit('gate');notice('GATE  '+gateCount,.6)}else{penalty+=3;notice('MISSED   +3s',.72);audio.hit('miss')}break;
  case 'shift':audio.hit('shift');break;
  case 'skid':
   if(rider.s-lastMark>.3){lastMark=rider.s;const yaw=heading(rider.s)+rider.psi;if(ev.rear)mark(rider.s-.6,rider.x,yaw);if(ev.front)mark(rider.s+.6,rider.x,yaw);if(trk.surface.type!=='cobble'||Math.random()<.3)puff(P(rider.s-.6,rider.x,trk.groundY(rider.s,rider.x)-elevation(rider.s)),2,.8,.9)}
   break;
  case 'finish':overlay(true);break
 }
}
let crashAt=null;
function crashFx(){crashAt={p:cam.position.clone(),yaw:heading(rider.s)+rider.psi,v:rider.v,spin:(Math.random()-.5)*6};puff(P(rider.s,rider.x,trk.groundY(rider.s,rider.x)-elevation(rider.s)),20,2,2)}

// ---------------- simulation tick ----------------
const DT=1/200;let acc=0;
function simulate(dt){
 acc=min(acc+dt,.1);const evs=[];
 while(acc>=DT){
  acc-=DT;
  if(mode==='race'){
   readInput(DT);elapsed+=DT;if(autoDrive)Object.assign(input,autopilot(rider,{stairs:true,arcade:arcadeMode()}),{jump:input.jump||(eventId===2&&rider.air&&rider.flight>.08&&!rider.style)});
   stepRider(rider,input,DT,evs);input.jump=false;
   const old=sector;
   if(eventId!==2&&sector<sections.length&&rider.s>=sections[sector]){const total=elapsed+penalty;lastDelta=Number.isFinite(pbSplits[sector])?total-pbSplits[sector]:null;splits.push(total);sector++;notice('SPLIT '+sector+'   '+(lastDelta!==null?(lastDelta>0?'+':'')+lastDelta.toFixed(2)+'s':fmt(total)),1.5);audio.hit('beep')}
  }else if(attract){
   const a=autopilot(rider);stepRider(rider,a,DT,evs);
   if(rider.s>=L-30||rider.crashed){place(rider,8,0);rider.v=9}
   evs.length=0
  }
  for(const e of evs)handle(e);evs.length=0;if(mode!=='race'&&!attract)break
 }
 ({s,x}=rider);steer=input.steer;style=rider.style;trick=rider.trick;alt=rider.alt;bounce=rider.impact*.15
}

// ---------------- cameras ----------------
const camPos=V(),look=V(),tmp=V();let shakeT=0,lastCf=0,lastCr=0,vib=0;
function bikeTransform(){
 const p=P(rider.s,rider.x);p.y=rider.y-rider.set.travel-.37+.5*(max(0,rider.cf)+max(0,rider.cr));
 return {p,yaw:heading(rider.s)+rider.psi}
}
function updateCamera(dt,t){
 const {p,yaw}=bikeTransform(),f=V(sin(yaw),0,-cos(yaw));
 const shakeScale={full:1,reduced:.4,off:0}[S.shake];
 const dc=abs(rider.cf-lastCf)+abs(rider.cr-lastCr);lastCf=rider.cf;lastCr=rider.cr;
 vib+=(clamp(dc/dt*.004,0,.06)-vib)*(1-exp(-dt*20));shakeT+=dt*(20+rider.v);
 const shake=(vib+rider.impact*.05)*shakeScale;
 const fovBase=cam.aspect<.85?92:72;
 cam.fov+=(fovBase+clamp(rider.v-8,0,22)*.5-cam.fov)*(1-exp(-dt*3));cam.updateProjectionMatrix();
 const chase=S.camera==='chase'||attract;
 if(bikeMesh){bikeMesh.root.visible=chase||rider.crashed>0;cockpit.root.visible=!chase&&!(rider.crashed>0)}
 if(bikeMesh){
  bikeMesh.root.position.copy(p);bikeMesh.root.rotation.set(rider.th,-yaw,-rider.lean,'YXZ');
  if(rider.crashed>0){const k=1-rider.crashed/1.7;bikeMesh.root.rotation.z=-(PI/2.2)*min(1,k*3)*(crashAt?.spin>0?1:-1);bikeMesh.rider.rotation.x=-min(1,k*2)*1.2;bikeMesh.rider.position.z=-min(1,k*2)*1.4}else{bikeMesh.rider.position.z=0}
  bikeMesh.update({steerAngle:rider.steerAngle,v:rider.v,pedalling:rider.pedalling,compF:max(0,rider.cf),compR:max(0,rider.cr),brakeF:rider.brakeF,brakeR:rider.brakeR,t},dt)
 }
 cam.rotation.order='YXZ';
 if(chase){
  const want=p.clone().addScaledVector(f,attract?-5.5:-4.4).add(V(0,attract?2.4:1.9,0));
  if(attract){const o=sin(t*.00013)*3.2;want.add(V(cos(yaw)*o,0,sin(yaw)*o))}
  camPos.lerp(want,1-exp(-dt*(attract?2.5:6)));if(camPos.distanceTo(want)>20)camPos.copy(want);
  const gy=trk.groundY(rider.s-4,rider.x)+.9;if(camPos.y<gy)camPos.y=gy;
  cam.position.copy(camPos);look.copy(p).add(V(0,1,0)).addScaledVector(f,2.5);cam.lookAt(look);
  cam.rotation.z+=sin(shakeT)*shake*.3
 }else if(rider.crashed>0&&crashAt){
  // Crash cam: cut out of the helmet to a pulled-back view of the bike and rider tumbling.
  const k=1-rider.crashed/1.7,cf=V(sin(crashAt.yaw),0,-cos(crashAt.yaw)),side=V(cos(crashAt.yaw),0,sin(crashAt.yaw));
  const want=p.clone().addScaledVector(cf,-3.2-k*1.5).addScaledVector(side,1.6*Math.sign(crashAt.spin||1)).add(V(0,1.5+k*.8,0));
  if(k<.05)camPos.copy(want);camPos.lerp(want,1-exp(-dt*5));cam.position.copy(camPos);
  cam.lookAt(p.clone().add(V(0,.5,0)));cam.rotation.z+=sin(k*30)*(1-k)*.04*shakeScale
 }else{
  // Helmet camera: head is stabilised relative to the bike, which pitches/leans more.
  cam.position.copy(p).addScaledVector(f,-.12);cam.position.y=rider.y+1.27-rider.set.travel*.5+rider.impact*-.05;
  cam.rotation.y=-yaw-rider.r*.08;
  cam.rotation.x=-.2+rider.th*.62+sin(shakeT*1.3)*shake*.5;
  cam.rotation.z=-rider.lean*.42+sin(shakeT)*shake*.4;
  camPos.copy(cam.position)
 }
 if(cockpit){
  cockpit.root.rotation.set(rider.th*.38,0,-rider.lean*.58);
  cockpit.root.position.set(0,-sin(shakeT*1.3)*shake*.25-rider.impact*.03,0);
  cockpit.update({steerAngle:rider.steerAngle,v:rider.v,compF:max(0,rider.cf),brakeF:rider.brakeF,brakeR:rider.brakeR},dt)
 }
 const aim=P(rider.s+12);sun.target.position.copy(aim);sun.position.copy(aim).addScaledVector(sunDir,90);
 shared.uRider.value.copy(p)
}

// ---------------- HUD ----------------
let mapTx=null;
function drawMinimap(){
 const c=$('map'),ctx=c.getContext('2d'),W=c.width=120*2,H=c.height=120*2;let a=1e9,b=-1e9,cc=1e9,d=-1e9;
 const pts=[];for(let k=0;k<=L;k+=4){const p=P(k);pts.push([p.x,p.z]);a=min(a,p.x);b=max(b,p.x);cc=min(cc,p.z);d=max(d,p.z)}
 const sc=min((W-30)/(b-a||1),(H-30)/(d-cc||1));mapTx=pp=>[15+(pp[0]-a)*sc+((W-30)-(b-a)*sc)/2,15+(pp[1]-cc)*sc+((H-30)-(d-cc)*sc)/2];
 ctx.clearRect(0,0,W,H);ctx.lineCap=ctx.lineJoin='round';
 for(const [w,col] of [[14,'#0009'],[6,'#f4f1e8']]){ctx.lineWidth=w;ctx.strokeStyle=col;ctx.beginPath();pts.forEach(pp=>ctx.lineTo(...mapTx(pp)));ctx.stroke()}
 ctx.fillStyle='#dfff30';for(const k of sections){const p=P(k);const [u,v]=mapTx([p.x,p.z]);ctx.fillRect(u-5,v-5,10,10)}
 mapBase=ctx.getImageData(0,0,W,H)
}
let mapBase=null,hudT=0;
function hud(dt){
 hudT+=dt;if(hudT<1/20)return;hudT=0;
 const total=elapsed+penalty;
 $('clock').innerHTML=fmt(total)+'<small>'+(lastDelta!==null?'<b class="'+(lastDelta>0?'slow':'fast')+'">'+(lastDelta>0?'+':'')+lastDelta.toFixed(2)+'</b> vs best · ':'')+Math.ceil(L-rider.s)+' m left</small>';
 $('speed').innerHTML=Math.round(rider.v*3.6)+'<small>KM/H · GEAR '+rider.gear+'</small>';
 $('objective').textContent=eventId===2?points+' PTS · ×'+max(1,combo):eventId===1?gateCount+' / '+gates.length+' GATES':'CHECKPOINT '+min(sector+1,4)+' / 4'+(crashes?'  ·  '+crashes+' CRASH'+(crashes>1?'ES':''):'');
 $('jump').textContent=rider.air?(rider.style?'WHIP':'TRICK'):'JUMP';
 $('bar').style.width=rider.s/L*100+'%';
 if(msgTime<=0){
  const next=obstacles.find(o=>o.s>rider.s&&o.s-rider.s<max(12,rider.v*1.4)),k=trk.near(rider.s+rider.v*2.5,0);
  let kmax=0;for(let d=6;d<rider.v*2.2+10;d+=2)kmax=max(kmax,abs(trk.curvature(rider.s+d)));
  const vSafe=sqrt(.7*trk.grip*rider.set.grip*9.81/max(kmax,.004));
  const gate=eventId===1&&gates.find(g=>g.s>rider.s&&g.s-rider.s<max(14,rider.v*1.2));
  $('msg').textContent=gate&&abs(gate.x-rider.x)>1.18?(gate.x>rider.x?'GATE  ❯':'❮  GATE'):next?(next.x>0?'❮ KEEP LEFT':'KEEP RIGHT ❯'):k&&rider.s<k.a?'SPLIT AHEAD  ·  LEFT = STAIR GAP':!arcadeMode()&&rider.v>vSafe+2.5?'BRAKE':'';
 }
 if(mapBase){const c=$('map').getContext('2d');c.putImageData(mapBase,0,0);const p=P(rider.s,rider.x),[u,v]=mapTx([p.x,p.z]);c.fillStyle='#ff4b1f';c.beginPath();c.arc(u,v,9,0,7);c.fill();c.strokeStyle='#fff';c.lineWidth=3;c.stroke()}
}

// ---------------- frame loop + dynamic resolution ----------------
let last=0,frames=0,frameMs=16,fpsT=0,wall=performance.now();
function frame(t){
 const raw=(t-last)/1000,dt=min(raw,.1);last=t;msgTime-=dt;
 if(mode!=='race')pollPad();   // keeps the gamepad's Start/Y buttons working while paused or in menus
 simulate(dt);
 shared.uTime.value=t/1000;
 updateCamera(dt,t);updateDust(dt);
 if(mode==='race')hud(dt);
 audio.update({v:rider.v,air:rider.air,crashed:rider.crashed>0,surface:trk.surface.type,pedalling:rider.pedalling,brakeF:mode==='race'?rider.brakeF:0,brakeR:mode==='race'?rider.brakeR:0,skid:rider.lockF||rider.lockR||rider.slip>.1,crowd:crowdNear(),racing:mode==='race'},dt);
 renderer.render(scene,cam);weather(t);
 // Dynamic resolution keeps frame time near 16.7 ms
 frames++;const now=performance.now();fpsT+=(now-wall)/1000;frameMs+=((now-wall)-frameMs)*.1;wall=now;
 if(fpsT>.5){
  if(gl&&mode==='race'){const floorPr=max(.5,prMax*.55);if(frameMs>19.5&&pixelRatio>floorPr){pixelRatio=max(floorPr,pixelRatio*.9);renderer.setPixelRatio(pixelRatio)}else if(frameMs<14.5&&pixelRatio<prMax){pixelRatio=min(prMax,pixelRatio*1.05);renderer.setPixelRatio(pixelRatio)}}
  if(S.fps){const i=renderer.info.render;$('fps').textContent=Math.round(frames/fpsT)+' FPS · '+frameMs.toFixed(1)+' ms · '+(i.calls??'–')+' draws · '+((i.triangles??0)/1000).toFixed(0)+'k tris · '+pixelRatio.toFixed(2)+'x · '+QUALITY[Q]}
  window.__perf={fps:frames/fpsT,ms:frameMs,calls:renderer.info.render.calls,tris:renderer.info.render.triangles,pr:pixelRatio,q:Q};
  frames=0;fpsT=0
 }
 requestAnimationFrame(frame)
}
function crowdNear(){let n=0;for(let i=0;i<crowd.length;i+=3)if(crowd[i].p.distanceToSquared(cam.position)<400)n++;return min(1,n/25)}

// ---------------- 2D overlay: rain/snow, impact flash, speed streaks ----------------
function weather(t){
 const ctx=$('fx').getContext('2d'),w=innerWidth,h=innerHeight;
 if(ctx.canvas.width!==w||ctx.canvas.height!==h){ctx.canvas.width=w;ctx.canvas.height=h}
 ctx.clearRect(0,0,w,h);if(mode==='paused')return;
 if(snow||night){ctx.fillStyle=snow?'#fff9':'#bddfff6b';for(let i=0;i<(night?150:100);i++){const y=((t*(night?.8:.09)*(1+i%4*.22)+i*97)%h),xx=(w*3+sin(13*i)*w+sin(t*.0008+i)*13-y*(night?.16:.07))%w;ctx.fillRect(xx,y,snow?1+i%3:1,snow?1+i%3:12)}}
 if(rider?.impact>.25){ctx.fillStyle='rgba(20,12,8,'+rider.impact*.25+')';ctx.fillRect(0,0,w,h)}
 if(mode==='race'&&rider.v>15){ctx.lineWidth=1;ctx.strokeStyle='rgba(255,255,255,'+min(.18,(rider.v-15)*.014)+')';for(let i=0;i<26;i++){const a=i*2.4,r=.4+((i+t*.006)%3)*.12;ctx.beginPath();ctx.moveTo(w*(.5+r*cos(a)),h*(.45+r*sin(a)));ctx.lineTo(w*(.5+(r+.08)*cos(a)),h*(.45+(r+.08)*sin(a)));ctx.stroke()}}
 if(night&&mode==='race'&&S.camera==='helmet'){ctx.fillStyle='#cfe6ff22';for(let i=0;i<14;i++){const px=(sin(i*91)*.5+.5)*w,py=(cos(i*37)*.5+.5)*h*.8,r=6+i%4*3;ctx.beginPath();ctx.arc(px,py+((t*.01*(i%3+1))%40),r,0,7);ctx.fill()}}
}

// ---------------- Canvas 2D fallback for devices without WebGL2 (from Fall Line 2) ----------------
function paint(){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,F=h*.5/Math.tan(cam.fov*PI/360),a=-cam.rotation.y,ca=cos(a),sa=sin(a);
 const bg=ctx.createLinearGradient(0,0,0,h*.6);bg.addColorStop(0,track.sky[0]);bg.addColorStop(1,track.sky[1]);ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 ctx.save();ctx.translate(w/2,h/2);ctx.rotate(cam.rotation.z);ctx.translate(0,F*cam.rotation.x);
 function project(k,u,y){const p=P(k,u,y).sub(cam.position),z=max(.22,p.x*sa-p.z*ca),sc=F/z;return [(p.x*ca+p.z*sa)*sc,-p.y*sc,sc]}
 function poly(color,...pts){ctx.fillStyle=color;ctx.beginPath();for(const p of pts)ctx.lineTo(p[0],p[1]);ctx.closePath();ctx.fill()}
 function line(col,r,...pts){ctx.lineWidth=r;ctx.strokeStyle=col;ctx.beginPath();for(const p of pts)ctx.lineTo(p[0],p[1]);ctx.stroke()}
 for(let k=floor(s)+65;k>=floor(s);k--){
  const e=k+1,l=width(k),r=width(e),y=ramp(k),z=ramp(e);
  const A=(q,b=0,d=0)=>project(k,q*(l+d),b),B=(q,b=0,d=0)=>project(e,q*(r+d),b);
  for(const q of [-1,1]){
   if(woods){poly(snow?'#d3e1ee':'#527148',A(q,0,0),B(q,0,0),B(q,0,24),A(q,0,24));if((k+q)%3===0){const p=A(q,0,3.6),sc=p[2];line('#422e27',sc*.24,p,[p[0],p[1]-sc*6]);poly('#1f5142',[p[0]-sc*1.8,p[1]-sc],[p[0]+sc*1.8,p[1]-sc],[p[0],p[1]-sc*7])}}
   else if((k+q*2)%7===0){const hh=(night?14:6)+abs(sin(k))*6,wp=(u,b)=>project(k+u,q*(l+2),b);poly(night?'#1b1b37':['#dfab79','#e5c59f','#fae2c7','#9fbab5'][abs(k)%4],wp(-4,-1),wp(-4,hh),wp(4,hh),wp(4,-1));poly('#bb5434',wp(-4,hh),wp(4,hh),wp(4,hh+1),wp(-4,hh+1))}
  }
  const a1=A(-1,y),a2=A(1,y),b1=B(-1,z),b2=B(1,z);
  poly(y||z?'#48535b':night?'#30334b':snow?'#c2d6e5':woods?'#a4754e':k%2?'#c6bfb1':'#c3bcae',a1,a2,b2,b1);
  for(const q of [-1,1])if(!woods)poly(night?'#26223a':q===1?'#ecad59':'#b07944',A(q),A(q,1.1),B(q,1.1),B(q));
  for(const ob of obstacles)if(k===ob.s&&k>s)for(let j=-1;j<=1;j++){const f=ob.x+j*.7;poly(j?'#fc5318':'#fff',project(k,f-.35,0),project(k,f+.35,0),project(k,f+.35,.55),project(k,f-.35,.55))}
  if(eventId===1&&k>s)for(const g of gates)if(k===g.s)line('#18f6f7',max(2,a1[2]*.14),project(k,g.x-1.24,0),project(k,g.x-1.24,3.2),project(k,g.x+1.24,3.2),project(k,g.x+1.24,0));
  if([2,...sections,L].includes(k)&&k>s){for(const q of [-1,1])line('#1c242b',a1[2]*.32,A(q),A(q,4.7));line('#1c242b',a1[2],A(-1,4.2),A(1,4.2))}
 }
 ctx.restore();ctx.save();ctx.translate(w/2,h*.89+bounce*h*.26);ctx.scale(min(w,h*1.16)/950,min(w,h*1.16)/950);ctx.rotate(.1*steer+.55*style*sin(PI*trick/.52));ctx.lineCap='round';
 ctx.fillStyle='#141a1d';ctx.beginPath();ctx.ellipse(0,-40,34,180,0,0,PI*2);ctx.fill();
 for(const q of [-1,1]){line('#172029',38,[q*62,90],[q*50,-54]);line('#d79844',22,[q*54,10],[q*50,-48]);line('#1e262b',34,[0,34],[q*320,-10]);line('#171d22',100,[q*480,167],[q*320,-6]);line(bike.color,96,[q*352,32],[q*351,30])}
 ctx.restore()
}

// ---------------- boot ----------------
applyQuality();resize();buildCourse();layout();menu();camPos.copy(P(0,0,3));
requestAnimationFrame(frame);
window.__game={setQuality(q){S.quality=q;applyQuality();buildCourse();menu()},teleport(s,x=0,v=10){place(rider,s,x);rider.v=v},get rider(){return rider},get mode(){return mode},ride,overlay,buildCourse,get trk(){return trk},setCourse(r,e){route=r;eventId=e;buildCourse();menu()},input,keys,S,profile};
