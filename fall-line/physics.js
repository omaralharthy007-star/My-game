export const {sin,cos,abs,PI,max,min,hypot,round,atan2}=Math, TAU=PI*2;
export const clamp=(x,a,b)=>max(a,min(b,x)),wrap=a=>atan2(sin(a),cos(a));
export const parks=[
 {name:'Marina Plaza',tag:'Muscat · Skatepark',r:42,grip:1,theme:['#5699ca','#ffe0b0','#9eafb6','#d4c8ad','#fc643b']},
 {name:'Cedar Circuit',tag:'Forest · Pump track',r:48,grip:.94,theme:['#409da8','#fff1c4','#be8f67','#6b895e','#ffc13a']},
 {name:'Alpine Ring',tag:'Alps · Snow circuit',r:54,grip:.8,theme:['#6b9dcb','#eefaff','#acbfd2','#e5eff6','#2475cf']},
 {name:'Neon District',tag:'City · Night ride',r:46,grip:.9,theme:['#161538','#a3568a','#454562','#292749','#30f8d0']}
];
export const modes=['Playground','Circuit race','Trick lap'];
// The same continuous ground function drives mesh vertices, tires and landings.
export function course(id,event){
 const meta=parks[id],free=event===0;
 function radius(a){return meta.r+[3*sin(3*a),6*sin(3*a)+2*cos(5*a),8*sin(2*a),4*cos(4*a)+2*sin(3*a)][id]}
 function path(a,offset=0){let r=radius(a)+offset;return [cos(a)*r,sin(a)*r]}
 function tangent(a){let [x,z]=path(a-.005),[u,v]=path(a+.005);return atan2(u-x,v-z)}
 const limit=free?52:76;
 // Center, half width, half length, crest height, orientation, profile
 const features=[[0,-19,5,7,2.8,0,0],[0,13,5,8,3.6,0,0],[-17,-14,6,10,2,0,1],[-17,14,6,10,2,0,1],[19,0,11,13,3.7,0,2],[1,36,6,19,2.2,1,0],[1,-39,6,17,1.7,1,0],[-35,0,6,7,2.7,0,0],[-35,24,6,7,3.4,0,0],[-35,-24,6,7,3.4,0,0]];
 function height(x,z){
 if(!free){
 let a=atan2(z,x),b=(a/TAU*([8,12,7,10][id])+1.5)%1;
 return max(0,1-abs(b-.5)*5)**2*(event===2?1.75:.55)
 }
 let h=max(0,(max(abs(x),abs(z))-46)/6)**2*3;
 for(let [cx,cz,w,l,y,q,type] of features){
 let dx=abs(x-cx),dz=abs(z-cz),u=(q?dz:dx)/w,v=(q?dx:dz)/l;
 if(u>=1||v>=1)continue;
 if(type===2){let d=hypot(u,v);if(d<1)h-=y*(1-d*d)**2}
 else h=max(h,y*min(1,(1-u)*4)*(type===1?(1+cos(v*PI))/2:(1-v)**1.45))
 }
 return h
 }
 let gates=Array.from({length:16},(_,i)=>path((i+1)*TAU/16));
 let length=0;
 for(let i=1;i<=256;i++){let [x,z]=path(i*TAU/256),[a,b]=path((i-1)*TAU/256);length+=hypot(x-a,z-b)}
 return {id,event,free,meta,limit,features,height,radius,path,tangent,gates,length:round(length)}
}
export function spawn(c){
 let [x,z]=c.free?[0,-32]:c.path(0);
 return {x,z,y:c.height(x,z),v:0,a:c.free?0:c.tangent(0),vy:0,pitch:0,roll:0,yaw:0,air:false,spin:0,bar:0,body:0,lean:0,airtime:0,time:0,laps:0,next:0,score:0,combo:0,chain:0,bails:0,stunt:0,streak:0,groundAngle:0,travel:0,lock:0,msg:'',ttl:0,done:false,log:new Set()}
}
function award(p,names,base){
 p.combo=min(6,p.combo+1);p.chain=5;let earned=round(base*p.combo);p.score+=earned;
 names.forEach(n=>p.log.add(n));p.msg=names.join(' + ')+'  +'+earned;p.ttl=1.45;p.signal='score'
}
function bail(p,msg){
 p.air=false;p.combo=p.streak=p.stunt=p.roll=p.pitch=p.yaw=p.spin=p.bar=p.body=p.vy=0;p.lock=.65;p.v*=.23;p.bails++;p.msg=msg;p.ttl=1.1;p.signal='crash'
}
export function tick(c,p,b,input,dt){
 if(p.done)return;
 const {turn,drive,tilt,bank,hop}=input;
 p.time+=dt;p.lock=max(0,p.lock-dt);p.ttl-=dt;p.chain-=dt;if(p.chain<=0)p.combo=0;
 const h=c.height,dir=sin(p.a),fwd=cos(p.a),grip=c.meta.grip*b.grip;
 const slope=(h(p.x+dir*.28,p.z+fwd*.28)-h(p.x-dir*.28,p.z-fwd*.28))/.56;
 if(!p.air){
 p.groundAngle=Math.atan(slope);
 let drag=1.15+.013*p.v*p.v;
 p.v=clamp(p.v+(p.lock?-10:drive<0?drive*b.brakes*grip:drive*8.8-drag-slope*8)*dt,0,b.speed*.79);
 p.a+=turn*dt*(p.lock?0:clamp(2.9-p.v*.082,1.23,2.9)*min(grip,1.18));
 p.lean+=(-turn*min(.52,p.v*.045)-p.lean)*dt*9;
 let manual=p.v>2&&!p.lock?tilt:0;
 p.pitch+=(manual*(manual>0?.84:.69)-p.pitch)*min(1,dt*7);
 p.roll+=(bank*.36-p.roll)*min(1,dt*9);
 if(abs(p.pitch)>.4&&p.v>2){
 let sign=Math.sign(p.pitch);
 if(p.stunt!==sign){p.stunt=sign;p.streak=0}
 p.streak+=dt;
 if(p.streak>=1){award(p,[sign>0?'Wheelie':'Nose manual'],45);p.streak-=1}
 }else p.streak=p.stunt=0;
 if((hop&&!p.lock)||(p.v>5&&slope>.24&&h(p.x+dir*1.15,p.z+fwd*1.15)<p.y+.15)){
 p.arc=0;p.stickAngle=null;p.tuckReady=drive<.4;p.air=true;p.airtime=p.maxYaw=p.maxRoll=p.maxPitch=p.maxTuck=p.maxExtend=0;
 p.vy=clamp((hop?b.lift:3.9)+max(0,p.v*slope)*.65,4,10);
 p.pitch+=p.groundAngle;p.groundAngle=0;p.signal='launch';
 }
 }else{
 // Stick displacement controls angular velocity. Neutral holds the current angle.
 // Sweep the left stick around its edge to turn the bars with the hands.
 if(hypot(turn,drive)>.63){
 let theta=atan2(drive,turn);
 if(p.stickAngle!=null){
 let delta=wrap(theta-p.stickAngle);
 if(abs(delta)<1.72)p.arc+=delta
 }
 p.stickAngle=theta;
 }else p.stickAngle=null;
 p.bar=abs(p.arc)>.34?p.arc:0;
 p.airtime+=dt;p.yaw+=turn*dt*6.85;p.pitch+=tilt*dt*6.85;p.roll+=bank*dt*6.55;
 p.maxYaw=max(abs(p.yaw),p.maxYaw);p.maxPitch=max(abs(p.pitch),p.maxPitch);p.maxRoll=max(abs(p.roll),p.maxRoll);
 p.body+=(drive-p.body)*min(1,dt*10);
 if(drive<.4)p.tuckReady=true;if(abs(drive)>.8&&p.airtime>.2){if(drive<0)p.maxExtend=1;else if(p.tuckReady)p.maxTuck=1}
 p.vy-=12*dt;
 }
 p.spin+=p.v*dt/.36;p.travel+=p.v*dt;
 p.x+=sin(p.a)*p.v*dt;p.z+=cos(p.a)*p.v*dt;
 if(c.free&&(abs(p.x)>c.limit||abs(p.z)>c.limit)){
 if(abs(p.x)>c.limit)p.a=-p.a;
 if(abs(p.z)>c.limit)p.a=PI-p.a;
 p.x=clamp(p.x,-51.9,51.9);p.z=clamp(p.z,-51.9,51.9);p.v*=.68
 }
 if(!c.free){
 let a=atan2(p.z,p.x),d=hypot(p.x,p.z)-c.radius(a);
 if(abs(d)>6){
 [p.x,p.z]=c.path(a,Math.sign(d)*5.85);p.a=c.tangent(a);p.v*=.65;p.msg='Track edge';p.ttl=.5;p.combo=0
 }
 let [gx,gz]=c.gates[p.next];
 if(hypot(gx-p.x,gz-p.z)<7.2&&abs(wrap(a-(p.next+1)*TAU/16))<.045){
 p.next++;if(p.next===16){p.next=0;p.laps++;p.msg='Final lap';p.ttl=1.1;
 if(p.laps===(c.event===1?2:1))p.done=true}
 }
 }
 const ground=h(p.x,p.z);
 if(!p.air)p.y=ground;
 else{
 p.y+=p.vy*dt;
 if(p.y<=ground&&p.vy<=0){
 p.y=ground;p.air=false;p.vy=0;p.body=0;
 const half=round(p.yaw/PI),flip=round(p.pitch/TAU),roll=round(p.roll/TAU);
 if((abs(p.bar)>2.1&&abs(wrap(p.bar))>1.05)||abs(p.yaw-half*PI)>.72||abs(wrap(p.pitch))>.81||abs(wrap(p.roll))>.75){bail(p,'Bail · level the bike');return}
 let names=[],value=0;
 if(abs(p.bar)>5.2){names.push('Barspin');value+=260*abs(round(p.bar/TAU))}
 p.bar=0;
 if(half){names.push(abs(half)*180+'°');value+=120*abs(half)}
 else if(p.maxYaw>.92){names.push('Whip');value+=120}
 if(flip){names.push((abs(flip)>1?abs(flip)+'× ':'')+(flip>0?'Backflip':'Frontflip'));value+=330*abs(flip)}
 else if(p.maxPitch>.96){names.push('Dolphin');value+=110}
 if(roll){names.push('Barrel roll');value+=340*abs(roll)}
 else if(p.maxRoll>.97){names.push('Tabletop');value+=170}
 if(p.maxExtend){names.push('Superman');value+=140}
 if(p.maxTuck&&p.airtime>.36){names.push('Tuck');value+=95}
 if(names.length)award(p,names,value);
 if(abs(half)%2){p.a+=PI;p.v*=.6}
 p.pitch=p.roll=p.yaw=0;
 }
 }
}
