// Simulate steering, jumps and shop transitions without a graphics device.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as T from 'three';
import {bikes,courses,events} from './courses.js';
import {drawing} from './garage.js';
const src=fs.readFileSync('game.js','utf8').replace(/^import .*$/gm,'');
const setup=src.slice(0,src.indexOf('const canvas='));
const noop=()=>{},mock=()=>new Proxy({classList:{toggle:noop}},{get:(obj,k)=>obj[k]??(()=>mock())});
let el={},localStorage={},document={getElementById:k=>el[k]??=mock(),createElement:mock,querySelectorAll:()=>[],querySelector:mock,body:mock()};
const runner=new Function('T','bikes','courses','events','drawing','document','localStorage','assert','noop',setup+
`const gl=true,renderer={shadowMap:{},setPixelRatio:noop,setSize:noop,render:noop},innerWidth=390,innerHeight=844,devicePixelRatio=2,requestAnimationFrame=noop,addEventListener=noop,navigator={maxTouchPoints:1};`+
src.slice(src.indexOf('const scene='))+`
let count=0;
view=4; $('buy').onclick();assert.equal(profile.credits,0);assert.equal(profile.equipped,0);
for(route=0;route<4;route++)for(eventId=0;eventId<3;eventId++){
 buildCourse();world.traverse(o=>{if(o.geometry){o.geometry.computeBoundingSphere();assert(Number.isFinite(o.geometry.boundingSphere.radius))}});
 for(let id=0;id<5;id++){
 profile.equipped=id;menu();ride();
 for(let j=0;j<13000&&mode==='race';j++){
 let f=(heading(s+6)-heading(s))/6*v*v*.85/6;
 let target=0;for(let ob of obstacles)if(ob.s>s&&ob.s<s+16)target=-Math.sign(ob.x)*1.2;
 let gate=gates.find(g=>g.s>s);if(eventId===1&&gate)target=gate.x;
 let desired=(target-x)*2+f-vx*.4;keys.left=desired<-.7;keys.right=desired>.7;
 if(!ground&&flight>.081&&eventId===2&&!style)jump();
 physics(.01);
 }
 assert.equal(mode,'end');assert.equal(s,L);
 if(eventId===2)assert(points>0&&clean>0);
 if(eventId===1)assert(gateCount>0);
 count++
 }
}
assert.equal(Object.keys(profile.records).length,12);
route=eventId=0;let before=profile.credits;view=2;$('buy').onclick();assert.equal(profile.credits,before-250);$('buy').onclick();assert.equal(profile.credits,before-250);
console.log(count,'finishes, 12 records, garage OK');`);
runner(T,bikes,courses,events,drawing,document,localStorage,assert,noop)
