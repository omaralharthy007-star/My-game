// Bicycle simulation: a pitch-plane "half bike" (heave + pitch on front/rear spring-dampers)
// combined with a kinematic steering model on the course frame (s, x, yaw relative to course).
// Grip comes from the actual load on each tyre, so braking, landing and cornering interact.
const {sin,cos,atan,tan,abs,min,max,sqrt,exp,sign}=Math,clamp=(x,a,b)=>max(a,min(b,x));
export const G=9.81;
export const BODY={mass:95,inertia:31,lf:.62,lr:.62,cg:1.05,wheel:.37};

// Convert the garage stats into a full setup. Travel and spring rates are per bike.
export function setupFor(bike,tune={}){
 const travel=bike.travel??.2,sag=tune.sag??.27;
 const k=BODY.mass*G/2/(travel*sag)*(tune.stiff??1);
 return {travel,k,c:2*sqrt(k*BODY.mass/2)*(bike.damping??.42)*(tune.damp??1),
  top:bike.speed,brake:bike.brakes,grip:bike.grip,hop:bike.lift*.6,steerMax:.46}
}

export function createRider(trk,bike,tune){
 const r={trk,bike,set:setupFor(bike,tune),s:0,x:0,vx:0,psi:0,v:7,r:0,lean:0,y:0,vy:0,th:0,w:0,
  cf:0,cr:0,nf:0,nr:0,air:false,airTime:0,flight:0,alt:0,lockF:false,lockR:false,slip:0,slide:0,
  crashed:0,crashCause:'',style:0,trick:0,pedalling:0,steerAngle:0,brakeF:0,brakeR:0,gear:1,impact:0};
 place(r,0,0);return r
}

// Put the bike on the ground at rest (used at start and after a crash).
export function place(r,s,x){
 const {trk,set}=r;r.s=s;r.x=x;r.psi=0;r.r=0;r.vx=0;r.vy=0;r.w=0;r.air=false;r.flight=0;r.style=0;r.trick=0;r.slide=0;
 const gf=trk.base(s+BODY.lf,x),gr=trk.base(s-BODY.lr,x),c0=BODY.mass*G/2/set.k;
 r.th=atan((gf-gr)/(BODY.lf+BODY.lr));
 r.y=(gf+gr)/2+BODY.wheel+set.travel-c0;r.cf=r.cr=c0
}

const grade=(trk,s,x)=>max(-.7,min(.7,(trk.base(s+.35,x)-trk.base(s-.35,x))/.7));
// Slope of the riding surface without kicker lips: the reference for landings, wheelies and stoppies.
const plainGrade=(trk,s,x)=>(trk.elevation(s+.4)+trk.lane(s+.4,x)-trk.elevation(s-.4)-trk.lane(s-.4,x))/.8;

// One fixed step. input: steer -1..1, pedal 0..1, front 0..1, rear 0..1, lean -1(fwd)..1(back), assist bool.
export function stepRider(r,inp,dt,events){
 const {trk,set}=r,{mass:m,inertia:I,lf,lr,cg,wheel}=BODY;
 r.trick=max(0,r.trick-dt);r.impact*=exp(-dt*6);
 if(r.crashed>0){
  r.crashed-=dt;r.v*=exp(-dt*2.6);const was=r.s;r.s=min(trk.L,r.s+r.v*dt);
  // Gates slid past while down still count (as misses unless the rider is inside them).
  if(trk.eventId===1)for(const g of trk.gates)if(was<g.s&&r.s>=g.s)events.push({type:'gate',hit:abs(r.x-g.x)<1.24});
  if(r.s>=trk.L){events.push({type:'finish'});return}
  if(r.crashed<=0){place(r,r.s,clamp(r.x*.35,-1.5,1.5));r.v=3.5;events.push({type:'respawn'})}
  return
 }
 const mu=trk.grip*set.grip*(trk.near?.(r.s)&&r.x<0&&trk.terrace(r.s,trk.near(r.s))>.05?.95:1);
 // --- vertical: springs at each wheel
 const sf=r.s+lf*cos(r.psi),sr=r.s-lr*cos(r.psi),xf=r.x+lf*sin(r.psi),xr=r.x-lr*sin(r.psi);
 const gF=trk.groundY(sf,xf),gR=trk.groundY(sr,xr);
 const aF=r.y+lf*sin(r.th),aR=r.y-lr*sin(r.th);
 const cF=gF+wheel+set.travel-aF,cR=gR+wheel+set.travel-aR;
 const dF=(cF-r.cf)/dt,dR=(cR-r.cr)/dt;r.cf=cF;r.cr=cR;
 const force=(c,d)=>c<=0?0:max(0,set.k*min(c,set.travel)+set.c*d+(c>set.travel?set.k*9*(c-set.travel)+set.c*2*d:0));
 let Ff=force(cF,dF),Fr=force(cR,dR);
 r.nf=Ff;r.nr=Fr;
 const contactF=cF>0,contactR=cR>0,wasAir=r.air;
 r.air=!contactF&&!contactR;
 r.alt=max(0,-max(cF,cR));
 const slope=grade(trk,r.s,r.x),slopeAng=atan(plainGrade(trk,r.s,r.x)+(trk.ramp(r.s)>0&&contactF&&contactR?(trk.ramp(r.s+.3)-trk.ramp(r.s-.3))/.6:0));

 // --- landing checks
 if(wasAir&&!r.air&&r.flight>.12){
  const miss=r.th-slopeAng;
  if(r.style&&r.trick>.085){crash(r,'Late trick',events);return}
  if(miss<-.52){crash(r,'Over the bars',events);return}
  if(miss>.62){crash(r,'Looped out',events);return}
  const hard=clamp(-r.vy/8,0,1);
  if(abs(miss)>.3){r.v*=.86;events.push({type:'sketchy'})}
  events.push({type:'land',power:hard,air:r.flight,trick:r.style});
  r.impact=max(r.impact,hard);r.flight=0;r.style=0;r.trick=0;
 }
 if(r.air){r.flight+=dt;r.airTime+=dt}else if(!wasAir)r.flight=0;

 // --- longitudinal
 const ground=!r.air,v=r.v;
 let brakeF=0,brakeR=0;r.lockF=r.lockR=false;r.brakeF=inp.front;r.brakeR=inp.rear;
 if(contactF&&inp.front>0){const want=inp.front**1.35*set.brake*m*.62,cap=mu*Ff*1.12;if(want>cap){brakeF=cap*.82;r.lockF=v>1}else brakeF=want}
 if(contactR&&inp.rear>0){const want=inp.rear**1.35*set.brake*m*.45,cap=mu*Fr*1.05;if(want>cap){brakeR=cap*.8;r.lockR=v>1}else brakeR=want}
 if(v<.4){brakeF=brakeR=0}
 const drive=contactR?(inp.pedal*m*2.6*max(0,1-v/15)+((inp.autoPedal??inp.assist)&&v<5.5?m*1.6:0)):0;
 r.pedalling=drive>1?1:0;
 const drag=m*(G*.19/(set.top*set.top))*v*v+(ground?m*G*.011:0);
 let acc=(drive-brakeF-brakeR-drag)/m+(ground?-G*slope/(1+slope*slope):0);
 r.v=max(0,v+acc*dt);

 // --- steering
 const arcade=!!inp.arcade;
 if(arcade){
  // Fall Line 2 handling: the bike follows the road and steering moves it across the street.
  // The bend pushes the bike to the outside, so you steer into corners instead of braking for them.
  const bend=(trk.heading(r.s+2)-trk.heading(r.s-2))/4;
  r.vx+=((inp.steer*min(v*.57,10)-r.vx)*(r.air?1.8:6*mu)-bend*v*v*.85)*dt;
  r.psi=atan(r.vx/max(v,1));r.r=0;r.slip=0;r.slide=0;r.steerAngle=inp.steer*.16;
  r.lean+=(clamp(bend*v*v/G*.8+inp.steer*.28,-.75,.75)-r.lean)*(1-exp(-dt*7));
 }else{
 const steerMax=set.steerMax/sqrt(1+.085*v*v);
 const delta=r.air?0:inp.steer*steerMax;r.steerAngle=inp.steer*steerMax;
 const rCmd=v*tan(delta)/(lf+lr);
 r.r+=(rCmd-r.r)*(1-exp(-dt*(r.air?1.5:7.5)));
 if(r.air)r.r*=exp(-dt*1.2);
 let latNeed=abs(v*r.r),longUse=(brakeF+brakeR+drive)/m,latMax=sqrt(max(0,(mu*G)**2-longUse*longUse));
 if(ground&&latNeed>latMax&&v>2){
  r.slip=(latNeed-latMax)/max(latMax,.5);r.r=sign(r.r)*latMax/v;r.slide+=dt;
  if(r.slide>.45&&r.slip>.55&&v>7){crash(r,'Lost traction',events);return}
 }else{r.slip=0;r.slide=max(0,r.slide-dt*2)}
 if(!arcade&&r.lockF&&abs(inp.steer)>.5&&v>6&&ground){r.slide+=dt*1.5;if(r.slide>.6){crash(r,'Front wheel washed out',events);return}}
 r.lean+=(atan(v*r.r/G)-r.lean)*(1-exp(-dt*8));
 }

 // --- pitch / heave dynamics
 let torque=lf*Ff*cos(r.th)-lr*Fr*cos(r.th)-(brakeF+brakeR)*cg+drive*cg*.6;
 if(ground)torque+=inp.lean*m*G*.17;
 else{
  // Rider body-English, plus an optional assist that settles the bike toward the landing slope.
  const ahead=grade(trk,r.s+r.v*.35,r.x),target=atan(ahead);
  torque+=inp.lean*I*7+(inp.assist&&!inp.lean?(target-r.th)*I*4.2-r.w*I*1.6:0)
 }
 r.w+=torque/I*dt-(ground?r.w*dt*2.2:0);
 r.th+=r.w*dt;
 r.vy+=(Ff+Fr-m*G)/m*dt;
 r.y+=r.vy*dt;
 // Bunny hop / tricks
 if(inp.jump){
  if(ground&&r.cf>0&&r.cr>0){r.vy+=set.hop;r.w+=1.1;events.push({type:'hop'})}
  else if(r.air&&!r.style&&r.alt>.14){r.style=inp.steer<0?-1:1;r.trick=.52;events.push({type:'trick'})}
 }
 if(contactF!==contactR){const pitch=r.th-slopeAng;if(pitch<-.62&&r.v>3){crash(r,'Over the bars',events);return}if(pitch>1.05){crash(r,'Looped out',events);return}}

 // --- planar motion on the course
 const old=r.s;
 if(arcade){r.s+=v*dt;r.x+=r.vx*dt}
 else{const k=trk.curvature(r.s),sd=v*cos(r.psi)/max(.55,1-k*r.x);r.psi+=(r.r-k*sd)*dt;r.psi=clamp(r.psi,-1.2,1.2);r.s+=sd*dt;r.x+=v*sin(r.psi)*dt}
 const hit=trk.wall(r.s,r.x);
 if(hit){
  const into=(arcade?r.vx:v*sin(r.psi))*hit.side;
  r.x=hit.limit-hit.side*.02;
  if(into>(arcade?6:4.6)&&!r.air){crash(r,'Hit the barrier',events);return}
  if(into>0){if(arcade)r.vx=-hit.side*min(3.6,into*.6);else r.psi=-hit.side*.06;r.v*=1-min(.35,.06+into*.05);events.push({type:'scrape',power:into})}
 }
 for(let ob of trk.obstacles)if(old<ob.s&&r.s>=ob.s&&abs(r.x-ob.x)<1.15){
  if(r.alt<.55){crash(r,'Hit the barrier',events);return}else events.push({type:'clear'})
 }
 for(let g of trk.gates)if(trk.eventId===1&&old<g.s&&r.s>=g.s)events.push({type:'gate',hit:abs(r.x-g.x)<1.24});
 if(r.lockF||r.lockR||r.slip>.1)events.push({type:'skid',front:r.lockF,rear:r.lockR||r.slip>.1});
 const gear=clamp(1+floor(v/2.6),1,12);if(gear!==r.gear){r.gear=gear;if(r.pedalling)events.push({type:'shift'})}
 if(r.s>=trk.L){r.s=trk.L;events.push({type:'finish'})}
}
const floor=Math.floor;
export function crash(r,cause,events){r.crashed=1.7;r.crashCause=cause;r.style=0;r.trick=0;r.impact=1;events.push({type:'crash',cause})}

// Autopilot used by the tests and the attract mode. Returns an input object.
export function autopilot(r,opt={}){
 const {trk}=r,v=max(r.v,1),la=max(14,v*1.4);
 let target=opt.target??0;
 for(let ob of trk.obstacles)if(ob.s>r.s&&ob.s<r.s+la)target=-sign(ob.x)*1.4;
 const split=trk.near(r.s+v*1.5,4)||trk.near(r.s,0);
 if(split)target=opt.stairs?-2.6:2.6;
 if(trk.eventId===1){const g=trk.gates.find(g=>g.s>r.s);if(g)target=g.x}
 let kmax=0;for(let d=0;d<v*2.6+8;d+=1.5)kmax=max(kmax,abs(trk.curvature(r.s+d)));
 const mu=trk.grip*r.set.grip,vSafe=sqrt(.62*mu*G/max(kmax,.004));
 if(opt.arcade){
  const f=(trk.heading(r.s+6)-trk.heading(r.s))/6*v*v*.85/6,desired=(target-r.x)*2+f-(r.vx||0)*.4;
  return {steer:clamp(desired/1.2,-1,1),pedal:r.v<9?1:0,front:0,rear:r.v>r.set.top*.92?.4:0,lean:0,assist:true,jump:false,arcade:true}
 }
 const psiWant=clamp((target-r.x)*.22,-.35,.35);
 const k=trk.curvature(r.s),rWant=k*v+(psiWant-r.psi)*2.6;
 const steerMax=r.set.steerMax/sqrt(1+.085*v*v);
 const steer=clamp(atan(rWant*(BODY.lf+BODY.lr)/v)/steerMax,-1,1);
 const over=r.v-vSafe,turning=abs(trk.curvature(r.s))>.03;
 return {steer,pedal:r.v<9?1:0,front:over>0&&!turning?clamp(over*.3,0,.4):0,rear:over>0?clamp(over*.5,0,1):0,lean:0,assist:true,jump:false}
}
