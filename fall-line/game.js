import {bikes} from './courses.js';
import {parks,modes,course,spawn,tick,clamp,abs,PI,wrap,round,max,min,hypot} from './physics.js';
import {drawing} from './garage.js';
import {buildWorld,draw} from './park.js';
const $=id=>document.getElementById(id);
const profile={credits:0,owned:[0,1],equipped:0,runs:0,map:0,event:0,results:{}};
try{
 const old=JSON.parse(localStorage.fallLineV2||'{}');
 for(let k of ['credits','owned','equipped'])if(k in old)profile[k]=old[k];
 Object.assign(profile,JSON.parse(localStorage.flowPark1||'{}'));
}catch{}
function save(){try{localStorage.flowPark1=JSON.stringify(profile)}catch{}}
let route=profile.map,eventId=profile.event,view=profile.equipped,bike=bikes[view],mode='menu',keys={},c,p,reset=true,last=0,hop=false;
const key=()=>route+':'+eventId;
const fmt=t=>(t||0).toFixed(2)+'s';
const best=(i,j)=>{let r=profile.results[i+':'+j];return r==null?'—':j===1?fmt(r):r+' pts'};
function show(id){
 for(let n of ['play','garage','records','result','guide'])$(n).hidden=n!==id;
 ['home','shop','log'].forEach((n,i)=>$(n).classList.toggle('selected',['play','garage','records'][i]===id));
 $('cash').innerHTML='<em>CR</em>'+profile.credits;
 $('rank').textContent=profile.runs+' sessions';
 $('controls').textContent=navigator.maxTouchPoints?'Left · steer & pedal   /   Right · balance & flip':'WASD · Ride  /  IJKL · Balance  /  Space · Hop';
 document.querySelector('nav').hidden=$('help').hidden=id==='result'
}
function menu(){
 mode='menu';clear();reset=true;
 if(!c||c.id!==route||c.event!==eventId){c=course(route,eventId);buildWorld(c)}
 p=spawn(c);bike=bikes[profile.equipped];view=profile.equipped;
 $('screen').hidden=false;$('hud').hidden=true;show('play');
 $('badge').textContent='Freestyle cycling  /  0'+(route+1);
 $('options').innerHTML=[[c.meta.name,c.meta.tag],[modes[eventId],['Free ride · no timer','2 laps · '+c.length+' m each','Score run · 1 lap'][eventId]]].map(([name,label],i)=>'<div class="picker"><button aria-label="Previous '+(i?'event':'course')+'" data-swap="'+i+'" data-dir="-1">‹</button><div><small>'+label+'</small><strong>'+name+'</strong></div><button aria-label="Next '+(i?'event':'course')+'" data-swap="'+i+'" data-dir="1">›</button></div>').join('');
 $('brief').innerHTML=['Explore the bowl and ramps. Pause to bank your run.','Follow the gates for two laps. A bail adds two seconds.','Chain tricks between gates. Ride a full lap to bank points.'][eventId]+'<br><span class="gold">Best &nbsp; '+best(route,eventId)+'</span>';
 $('bike').textContent=bike.name+' / Garage'
}
$('options').onclick=e=>{
 let b=e.target.closest('button');if(!b)return;
 let d=+b.dataset.dir;
 if(b.dataset.swap==='0')profile.map=route=(route+d+4)%4;
 else profile.event=eventId=(eventId+d+3)%3;
 save();menu()
}
function garage(){
 show('garage');let b=bikes[view],owned=profile.owned.includes(view);
 $('bikePic').innerHTML=drawing(b.color,view);
 $('model').innerHTML='<small>0'+(view+1)+' / 05</small><strong style="color:'+b.color+'">'+b.name+'</strong>';
 $('meters').innerHTML=[['Speed',b.speed/32],['Grip',b.grip/1.5],['Brakes',b.brakes/20],['Jump',b.lift/7]].map(([n,val])=>'<div class="meter"><span>'+n+'</span><i><b style="width:'+Math.round(val*100)+'%;background:'+b.color+'"></b></i></div>').join('');
 $('tip').textContent=b.note+(!owned&&b.cost>profile.credits?' Earn '+(b.cost-profile.credits)+' more CR.':'');
 $('buy').disabled=!owned&&profile.credits<b.cost;
 $('buy').textContent=owned?(profile.equipped===view?'Equipped ✓':'Equip bike'):'Unlock · '+b.cost+' CR'
}
$('buy').onclick=()=>{
 let b=bikes[view];
 if(!profile.owned.includes(view)){if(profile.credits<b.cost)return;profile.credits-=b.cost;profile.owned.push(view)}
 profile.equipped=view;save();menu()
}
$('prev').onclick=()=>{view=(view+4)%5;garage()};$('next').onclick=()=>{view=(view+1)%5;garage()};
$('shop').onclick=$('bike').onclick=()=>{view=profile.equipped;garage()};
$('log').onclick=()=>{
 show('records');
 $('records').innerHTML='<h2>Ride <em>log</em></h2><small>Playground · Race · Trick lap</small>'+parks.map((track,i)=>'<div class="row"><div>'+track.name+'</div><span>'+[0,1,2].map(j=>best(i,j)).join(' · ')+'</span></div>').join('')+'<button class="primary" id="done">Back to ride</button>';
 $('done').onclick=menu
};
$('home').onclick=$('back').onclick=$('quit').onclick=$('close').onclick=menu;
$('help').onclick=()=>show('guide');
let ac,gain,filter,muted=false;
function audio(){
 try{if(!ac){
 ac=new AudioContext();let buffer=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),a=buffer.getChannelData(0);
 for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
 let node=ac.createBufferSource();node.buffer=buffer;node.loop=true;filter=ac.createBiquadFilter();gain=ac.createGain();gain.gain.value=0;node.connect(filter).connect(gain).connect(ac.destination);node.start()
 }ac.resume()}catch{}
}
function hit(f,d){
 if(!ac||muted)return;
 let osc=ac.createOscillator(),vol=ac.createGain();osc.frequency.value=f;osc.frequency.exponentialRampToValueAtTime(f*.45,ac.currentTime+d);vol.gain.value=.16;vol.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);osc.connect(vol).connect(ac.destination);osc.start();osc.stop(ac.currentTime+d)
}
$('audio').onclick=()=>{muted=!muted;$('audio').textContent=muted?'SOUND OFF':'SOUND ON';audio();hit(540,.16)};
const pads=['steer','balance'].map(name=>{
 let el=$(name),knob=el.querySelector('i'),stick={x:0,y:0,id:null};
 function move(e){
 if(e.pointerId!==stick.id)return;
 let r=el.getBoundingClientRect(),x=(e.clientX-r.x-r.width/2)/(.35*r.width),y=(e.clientY-r.y-r.height/2)/(.35*r.width),len=max(1,hypot(x,y));
 stick.x=abs(x/len)<.13?0:x/len;stick.y=abs(y/len)<.13?0:y/len;
 knob.style.transform='translate('+stick.x*r.width*.34+'px,'+stick.y*r.width*.34+'px)'
 }
 el.onpointerdown=e=>{if(stick.id!=null)return;e.preventDefault();stick.id=e.pointerId;el.setPointerCapture(e.pointerId);move(e)};
 el.onpointermove=move;
 stick.clear=()=>{stick.id=null;stick.x=stick.y=0;knob.style.transform=''};
 el.onpointerup=el.onlostpointercapture=el.onpointercancel=e=>{if(stick.id===e.pointerId)stick.clear()};
 return stick
});
function clear(){keys={};hop=false;pads.forEach(a=>a.clear())}
$('jump').onpointerdown=e=>{e.preventDefault();hop=true};
function ride(fresh=true){
 clear();audio();if(fresh){p=spawn(c);reset=true;hit(550,.17)}
 mode='race';$('screen').hidden=true;$('hud').hidden=false;
}
function overlay(finish){
 clear();mode=finish?'end':'pause';$('screen').hidden=false;$('hud').hidden=true;
 let value=eventId===1?p.time+p.bails*2:p.score,old=profile.results[key()];
 let record=old==null||(eventId===1?value<old:value>old),credits=0;
 if(finish){
 if(record)profile.results[key()]=value;
 credits=(c.free?0:110)+min(300,Math.floor(p.score/10));
 profile.credits+=credits;profile.runs++;save();hit(810,.35)
 }
 show('result');$('heading').innerHTML=finish?(record?'NEW <em>BEST</em>':'FINISHED'):'PAUSED';
 $('course').textContent=c.meta.name+' / '+modes[eventId];
 $('desc').textContent=(eventId===1?fmt(value)+' incl. penalties':p.score+' points')+' · '+p.bails+' bails · '+p.log.size+' moves'+(finish?' · +'+credits+' CR':'');
 $('go').textContent=finish?'Ride again':'Resume';
 $('again').hidden=finish;$('again').textContent=c.free?'Bank run':'Restart'
}
$('go').onclick=()=>ride(mode!=='pause');$('start').onclick=$('reset').onclick=()=>ride();
$('pause').onclick=()=>overlay(false);$('again').onclick=()=>c.free?overlay(true):ride();
addEventListener('keydown',e=>{
 if(e.repeat)return;let k=e.code;
 if(k==='Escape'||k==='KeyP'){if(mode==='race')overlay(false);else if(mode==='pause')ride(false);return}
 if(mode!=='race')return;
 if(k==='Space'){e.preventDefault();hop=true}
 if(k==='KeyR')ride();
 keys[k]=true
});
addEventListener('keyup',e=>keys[e.code]=false);
addEventListener('blur',()=>{if(mode==='race')overlay(false)});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='race')overlay(false)});
const keyAxis=(a,b)=>Number(!!keys[a])-Number(!!keys[b]);
function frame(t){
 let dt=min(.1,(t-last)/1000);last=t;
 if(mode==='race'){
 let input={turn:pads[0].x||keyAxis('KeyD','KeyA')||keyAxis('ArrowRight','ArrowLeft'),drive:-pads[0].y||keyAxis('KeyW','KeyS')||keyAxis('ArrowUp','ArrowDown'),tilt:pads[1].y||keyAxis('KeyK','KeyI'),bank:pads[1].x||keyAxis('KeyL','KeyJ'),hop};
 for(let left=dt;left>0&&!p.done;left-=.008){tick(c,p,bike,input,min(.008,left));input.hop=hop=false}
 if(p.signal){hit({score:930,launch:220,crash:74}[p.signal],.15);p.signal=''}
 $('clock').innerHTML=(eventId===1?fmt(p.time+p.bails*2):p.score)+'<small>'+(eventId===1?'Time':'Points')+'</small>';
 $('speed').innerHTML=round(p.v*3.6)+'<small>km/h</small>';
 $('objective').textContent=c.free?(p.combo?'×'+p.combo+' COMBO':'FREE RIDE'):'LAP '+(p.laps+1)+'/'+(eventId===1?2:1)+' · GATE '+(p.next+1)+'/16';
 $('bar').style.width=(c.free?p.chain*20:(p.laps+p.next/16)*100/(eventId===1?2:1))+'%';
 $('msg').textContent=p.ttl>0?p.msg:p.stunt?(p.stunt===1?'WHEELIE':'NOSE MANUAL'):p.time<4?'Pedal up · steer sideways':'';
 let ok=(abs(p.bar)<=2.1||abs(wrap(p.bar))<=1.05)&&abs(wrap(p.yaw*2))<1.44&&abs(wrap(p.roll))<.75&&abs(wrap(p.pitch))<.81;
 $('land').classList.toggle('ok',ok);
 $('land').textContent=p.air?(ok?'✓ ':'↻ ')+[p.yaw,p.pitch,p.roll].map((a,i)=>['SPIN ','FLIP ','ROLL '][i]+round(a*180/PI)+'°').join('  ')+(abs(p.bar)>2?' BAR '+round(p.bar*180/PI)+'°':''):'';
 if(p.done)overlay(true)
 }
 if(gain){gain.gain.value=mode==='race'&&!muted?p.v*.005:0;filter.frequency.value=190+p.v*38}
 draw(p,bike,t,mode==='menu',dt,reset);reset=false;requestAnimationFrame(frame)
}
menu();requestAnimationFrame(frame)
