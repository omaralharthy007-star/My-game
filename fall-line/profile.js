// Player profile: kept in the same localStorage key as Fall Line 2 so credits and bikes carry over.
// Records set with the old arcade physics are moved to `legacy` (shown, not compared) because
// the new simulation brakes for corners and is not comparable.
export const DEFAULT_SETTINGS={steering:'arcade',quality:'auto',camera:'helmet',shake:'full',sensitivity:1,tilt:false,assist:true,fps:false,swap:false,autoPedal:true};
export function loadProfile(storage){
 const p={owned:[0,1],equipped:0,credits:0,runs:0,records:{},legacy:{},map:0,event:0,v3:false,settings:{...DEFAULT_SETTINGS}};
 try{
  const saved=JSON.parse(storage.fallLineV2||'{}');Object.assign(p,saved);p.settings={...DEFAULT_SETTINGS,...(saved.settings||{})};
  if(!saved.records&&+storage.altoPB)p.records={'0:0':{value:+storage.altoPB,splits:[]}};
 }catch{}
 if(!p.v3){p.legacy={...p.records};p.records={};p.v3=true}
 return p
}
export function saveProfile(p,storage){try{storage.fallLineV2=JSON.stringify(p)}catch{}}
export function buyOrEquip(p,bikes,i){
 if(!p.owned.includes(i)){if(p.credits<bikes[i].cost)return false;p.credits-=bikes[i].cost;p.owned.push(i)}
 p.equipped=i;return true
}
// Medal and payout for a finished run. eventId 2 (Freestyle) scores points; the others are timed.
export function payout(course,eventId,total,points,penalty,record,arcade=false){
 const goal=(arcade?course.goldArcade??course.gold:course.gold)+(eventId===1?6:0);
 const medal=eventId===2?(points>=3000?2:points>=1500?1:0):total<goal?2:total<goal+10?1:0;
 return {medal,credits:100+medal*65+(!penalty?50:0)+(record?40:0)}
}
