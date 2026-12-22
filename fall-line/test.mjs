// Headless checks for the simulation, the course geometry, the world builder and the profile.
// Run with: npm test
import assert from 'node:assert/strict';
import * as T from 'three';
import {bikes,courses,events} from './courses.js';
import {makeTrack} from './track.js';
import {createRider,stepRider,autopilot} from './physics.js';
import {buildWorld} from './world.js';
import {loadProfile,buyOrEquip,payout} from './profile.js';

// 1. Every course × event × bike is finishable by the autopilot with stable numbers.
let finishes=0,totalCrashes=0;
const DT=1/200;
for(let route=0;route<4;route++)for(let ev=0;ev<3;ev++){
 const trk=makeTrack(route,ev);
 for(let b=0;b<bikes.length;b++){
  const r=createRider(trk,bikes[b]);let t=0,done=false,crashes=0,tricks=0,gatesHit=0,lands=0;
  while(t<240&&!done){
   const inp=autopilot(r,{stairs:b%2===1});
   if(ev===2&&r.air&&r.flight>.08&&!r.style)inp.jump=true;
   const evs=[];stepRider(r,inp,DT,evs);t+=DT;
   assert(Number.isFinite(r.s+r.x+r.y+r.th+r.v),`NaN on ${courses[route].name} ${events[ev]} ${bikes[b].name}`);
   assert(r.v<bikes[b].speed*1.1,'speed above the bike limit');
   for(const e of evs){if(e.type==='finish')done=true;if(e.type==='crash')crashes++;if(e.type==='land'){lands++;if(e.trick)tricks++}if(e.type==='gate'&&e.hit)gatesHit++}
  }
  assert(done,`${courses[route].name} ${events[ev]} ${bikes[b].name} did not finish`);
  assert(crashes<=4,`${crashes} crashes on ${courses[route].name} ${events[ev]} ${bikes[b].name}`);
  if(ev===2)assert(tricks>0,'freestyle run landed no tricks');
  if(ev===1)assert(gatesHit>=trk.gates.length*.6,'slalom missed most gates');
  if(ev!==1)assert(lands>=trk.ramps.length*.5,'kickers are not producing airtime');
  finishes++;totalCrashes+=crashes
 }
}

// 1b. Arcade (Fall Line 2 style) steering: every course and event is finishable, and steering moves the bike across the road.
for(let route=0;route<4;route++)for(let ev=0;ev<3;ev++){
 const trk=makeTrack(route,ev),r=createRider(trk,bikes[0]);let t=0,done=false;
 while(t<240&&!done){const inp=autopilot(r,{arcade:true});if(ev===2&&r.air&&r.flight>.08&&!r.style)inp.jump=true;const evs=[];stepRider(r,inp,DT,evs);t+=DT;assert(Number.isFinite(r.x+r.vx));if(evs.some(e=>e.type==='finish'))done=true}
 assert(done,`arcade ${courses[route].name} ${events[ev]} did not finish`);finishes++
}
{
 const trk=makeTrack(3,1),r=createRider(trk,bikes[0]);r.v=10;
 for(let i=0;i<200;i++)stepRider(r,{steer:1,pedal:0,front:0,rear:0,lean:0,assist:true,arcade:true},DT,[]);
 assert(r.x>1.5,'holding right in arcade mode should move the bike right');
}

// 2. Porto Alto split sections: the terrace starts and ends flush, and the stair-gap line is rideable.
{
 const trk=makeTrack(0,0);
 assert.equal(trk.splits.length,2);
 for(const k of trk.splits){
  assert.equal(trk.terrace(k.a,k),0);assert.equal(trk.terrace(k.b,k),0);
  assert(trk.terrace(k.b-trk.STAIR-.1,k)>1.2,'terrace should stand above the street before the stairs');
  assert(trk.wall((k.a+k.b)/2,0),'divider should block the centre');
 }
 for(const stairs of [true,false]){
  const r=createRider(trk,bikes[0]),lane=[];let t=0;
  while(r.s<trk.L&&t<200){const evs=[];stepRider(r,autopilot(r,{stairs}),DT,evs);t+=DT;if(trk.near(r.s)&&r.s>trk.splits[0].a+8&&r.s<trk.splits[0].b-8)lane.push(r.x)}
  assert(lane.length>0&&lane.every(x=>stairs?x<0:x>0),'autopilot should hold the chosen line through the split');
 }
}

// 3. Braking physics: locking the rear on snow skids; a full front brake at speed on stone lifts the rear wheel.
{
 const trk=makeTrack(2,1),r=createRider(trk,bikes[0]);r.v=14;let skid=false;
 for(let i=0;i<200;i++){const evs=[];stepRider(r,{steer:0,pedal:0,front:0,rear:1,lean:0,assist:true},DT,evs);if(evs.some(e=>e.type==='skid'&&e.rear))skid=true}
 assert(skid,'rear brake should lock on snow');
 const t2=makeTrack(0,1),r2=createRider(t2,bikes[1]);r2.v=13;let minLoad=1e9;
 for(let i=0;i<120;i++){const evs=[];stepRider(r2,{steer:0,pedal:0,front:1,rear:0,lean:0,assist:true},DT,evs);minLoad=Math.min(minLoad,r2.nr)}
 assert(minLoad<150,'hard front braking should unload the rear wheel');
}

// 3b. Slalom gates crossed during crash recovery are still reported.
{
 const trk=makeTrack(0,1),g=trk.gates[0],r=createRider(trk,bikes[0]);r.s=g.s-1.5;r.x=g.x+3;r.v=9;r.crashed=1.5;const evs=[];
 for(let i=0;i<100;i++)stepRider(r,{steer:0,pedal:0,front:0,rear:0,lean:0,assist:true},DT,evs);
 assert(evs.some(e=>e.type==='gate'&&e.hit===false),'gate passed while crashed must register as a miss');
}

// 4. The world builder produces finite geometry for every course and event (stub materials, no GPU).
{
 const stub=()=>{const m=new T.MeshBasicMaterial();m.userData.tile=1;return m};
 const mats=new Proxy({},{get:(o,k)=>o[k]??=(k==='banners'||k==='arrows'?[stub(),stub(),stub(),stub(),stub(),stub()]:stub())});
 for(let route=0;route<4;route++)for(let ev=0;ev<3;ev++){
  const group=new T.Group(),trk=makeTrack(route,ev);buildWorld({trk,mats,group,quality:2,eventId:ev});
  let verts=0;group.traverse(o=>{if(o.geometry){o.geometry.computeBoundingSphere();assert(Number.isFinite(o.geometry.boundingSphere.radius));verts+=o.geometry.attributes.position.count}});
  assert(verts>1000)
 }
}

// 5. Profile: Fall Line 2 saves keep credits and bikes; old-physics records move to legacy; garage rules hold.
{
 const store={fallLineV2:JSON.stringify({owned:[0,1,2],equipped:2,credits:900,runs:7,records:{'0:0':{value:33.1,splits:[]}}})};
 const p=loadProfile(store);
 assert.equal(p.credits,900);assert.deepEqual(p.owned,[0,1,2]);assert.equal(p.equipped,2);
 assert.equal(p.legacy['0:0'].value,33.1);assert.deepEqual(p.records,{});assert.equal(p.settings.camera,'helmet');
 const again=loadProfile({fallLineV2:JSON.stringify(p)});assert.equal(again.legacy['0:0'].value,33.1,'migration runs once');
 const fresh=loadProfile({});
 assert.equal(buyOrEquip(fresh,bikes,2),false);assert.equal(fresh.credits,0);assert.equal(fresh.equipped,0);
 fresh.credits=300;assert.equal(buyOrEquip(fresh,bikes,2),true);assert.equal(fresh.credits,50);assert.equal(fresh.equipped,2);
 assert.equal(buyOrEquip(fresh,bikes,2),true);assert.equal(fresh.credits,50,'re-equipping is free');
 assert.equal(payout(courses[0],0,courses[0].gold-1,0,0,true).medal,2);
 assert.equal(payout(courses[0],2,0,3200,0,false).medal,2);
 assert.equal(payout(courses[0],0,courses[0].goldArcade+1,0,0,false,true).medal,1,'arcade uses its own gold time');
 assert.equal(fresh.settings.steering,'arcade');
}
console.log(finishes,'autopilot finishes ('+totalCrashes+' crashes), split lines, brakes, world build and profile OK');
