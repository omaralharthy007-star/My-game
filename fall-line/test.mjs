import assert from 'node:assert/strict';
import {parks,course,spawn,tick,clamp,wrap} from './physics.js';
import {bikes} from './courses.js';
const idle={turn:0,drive:0,tilt:0,bank:0,hop:false};
let finishes=0;
for(let [i] of parks.entries())for(let bike of bikes)for(let event of [1,2]){
 let c=course(i,event),p=spawn(c);
 for(let j=0;j<20000&&!p.done;j++){
 let a=Math.atan2(p.z,p.x),[x,z]=c.path(a+.17);
 let aim=wrap(Math.atan2(x-p.x,z-p.z)-p.a);
 tick(c,p,bike,{...idle,turn:clamp(aim*2,-1,1),drive:1},.008)
 }
 assert(p.done,'course '+i+' '+bike.name+' '+event);assert.equal(p.laps,event===1?2:1);finishes++
}
console.log(finishes,'circuits completed');
let c=course(0,0);
function play(fn){
 let p=spawn(c);for(let i=0;i<200;i++)tick(c,p,bikes[0],{...idle,hop:i===0,...fn(i*.008)},.008);
 return p
}
for(let [name,fn] of [
 ['360°',t=>({turn:t<.92?1:0})],['180°',t=>({turn:t<.46?1:0})],
 ['Whip',t=>({turn:t<.21?1:t<.42?-1:0})],
 ['Tabletop',t=>({bank:t<.2?1:t<.4?-1:0})],
 ['Backflip',()=>({tilt:1})],['Frontflip',()=>({tilt:-1})],['Barrel roll',()=>({bank:1})],
 ['Superman',()=>({drive:-1})],['Tuck',t=>({drive:t>.2?1:0})],
 ['Dolphin',t=>({tilt:t<.22?1:t<.44?-1:0})]
]){
 let p=play(fn);assert(p.log.has(name),name+' '+p.msg);console.log(name,p.score)
}
assert.equal(play(()=>({})).score,0);assert.equal(play(t=>({turn:t<.25?1:0})).bails,1);
for(let sign of [-1,1]){
 let p=spawn(c);p.v=5;
 for(let i=0;i<165;i++)tick(c,p,bikes[0],{...idle,tilt:sign},.008);
 assert(p.log.has(sign===1?'Wheelie':'Nose manual'))
}
for(let b of bikes){
 let p=spawn(c),jumped=false;
 for(let i=0;i<350;i++){tick(c,p,b,{...idle,drive:1},.008);jumped||=p.air}
 console.log(b.name,jumped,p.score,p.bails);assert(jumped);assert.equal(p.score,0)
}
let bars=play(t=>t<.7?{turn:Math.cos(9*t),drive:Math.sin(9*t)}:{});
assert(bars.log.has('Barspin'),bars.msg);
console.log('Barspin OK')
