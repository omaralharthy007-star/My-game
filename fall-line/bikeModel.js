// First-person cockpit and full third-person bike + rider, built from parametric geometry.
import * as T from 'three';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),{PI,sin,cos,max,min}=Math;

const cache=new Map();
export function finish(name,color,rough=.5,metal=0,extra={}){
 const key=name+color+rough+metal;
 if(!cache.has(key))cache.set(key,extra.clearcoat?new T.MeshPhysicalMaterial({color,roughness:rough,metalness:metal,...extra}):new T.MeshStandardMaterial({color,roughness:rough,metalness:metal,...extra}));
 return cache.get(key)
}
const M={
 alu:()=>finish('alu',0x23272b,.32,.85),silver:()=>finish('silver',0xc5ccd2,.22,1),
 kashima:()=>finish('kashima',0xc9953f,.24,1),rubber:()=>finish('rubber',0x121314,.92,0),
 tyre:()=>finish('tyre',0x1a1a1a,.95,0),glove:()=>finish('glove',0x1f2428,.78,0),
 gloveAccent:()=>finish('gloveA',0xeeeeee,.6,0),hose:()=>finish('hose',0x0d0f10,.55,0),
 lower:()=>finish('lower',0x14171a,.45,.25),rotor:()=>finish('rotor',0xb8bec4,.3,1),
 carbon:()=>finish('carbon',0x15181b,.35,.4),plate:()=>finish('plate',0xf4f4ef,.6,0),
 skin:()=>finish('skin',0x8a5a3c,.7,0)
};
function rod(parent,a,b,r,mat,r2=r,seg=14){
 const d=b.clone().sub(a),m=new T.Mesh(new T.CylinderGeometry(r2,r,d.length(),seg),mat);
 m.position.copy(a).lerp(b,.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());parent.add(m);return m
}
function tube(parent,pts,r,mat,seg=32){const m=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),seg,r,8),mat);parent.add(m);return m}
function add(parent,geo,mat,p,rot){const m=new T.Mesh(geo,mat);if(p)m.position.copy(p);if(rot)m.rotation.set(...rot);parent.add(m);return m}

// A knobbly wheel centred at the origin spinning about X. Returns {group, spin}.
export function makeWheel(radius=.37,detail=1,accent=0xdfff30){
 const g=new T.Group(),spin=new T.Group();g.add(spin);
 const tireR=.052;
 add(spin,new T.TorusGeometry(radius-tireR*.55,tireR,12,64),M.tyre(),null,[0,PI/2,0]);
 add(spin,new T.TorusGeometry(radius-tireR*1.35,.016,8,64),M.alu(),null,[0,PI/2,0]);
 add(spin,new T.TorusGeometry(radius-tireR*1.42,.004,6,64),finish('rimDecal',accent,.4,.2),null,[0,PI/2,0]);
 // Knobs: alternating centre and shoulder blocks, instanced.
 const knobs=detail?72:36,geo=new T.BoxGeometry(.032,.016,.022),inst=new T.InstancedMesh(geo,M.tyre(),knobs*2),o=new T.Object3D();
 for(let i=0;i<knobs;i++){
  const a=i/knobs*PI*2,r=radius+.004;
  for(let j=0;j<2;j++){
   const side=i%2?(j?.032:-.032):(j?.012:-.012);
   o.position.set(side,cos(a)*r,sin(a)*r);o.rotation.set(-a,0,j?.25:-.25);o.scale.set(i%2?.8:1.1,1,1);o.updateMatrix();inst.setMatrixAt(i*2+j,o.matrix)
  }
 }
 spin.add(inst);
 const spokes=detail?32:16;
 for(let i=0;i<spokes;i++){const a=i/spokes*PI*2,s=i%2?1:-1;rod(spin,V(s*.03,cos(a+.2)*.025,sin(a+.2)*.025),V(s*.008,cos(a)*(radius-.075),sin(a)*(radius-.075)),.0013,M.silver(),.0013,4)}
 rod(spin,V(-.05,0,0),V(.05,0,0),.022,M.alu());
 // 200 mm rotor with cut-outs suggested by a thin ring + arms.
 const rotor=new T.Group();rotor.position.x=-.045;spin.add(rotor);
 add(rotor,new T.TorusGeometry(.094,.008,4,48),M.rotor(),null,[0,PI/2,0]);
 for(let i=0;i<6;i++){const a=i/6*PI*2;rod(rotor,V(0,cos(a)*.03,sin(a)*.03),V(0,cos(a+.4)*.088,sin(a+.4)*.088),.004,M.rotor(),.004,4)}
 return {group:g,spin,radius}
}

// ---------- First-person cockpit (in camera space; camera looks down -Z) ----------
export function makeCockpit(color=0xdfff30,detail=1){
 const root=new T.Group(),steer=new T.Group(),pivot=V(0,-.34,-.6);
 root.add(steer);steer.position.copy(pivot);
 const axis=V(0,.88,.47).normalize();          // steering axis tilted toward the rider (63 deg head angle)
 const down=axis.clone().negate();
 // Bars: 780 mm wide, 25 mm rise, slight back-sweep.
 const barPts=[-.39,-.3,-.16,-.05,0,.05,.16,.3,.39].map(x=>{const ax=Math.abs(x);return V(x,ax>.05?min(.025,(ax-.05)*.2):0,ax*.06)});
 tube(steer,barPts,.0115,M.alu(),48);
 rod(steer,V(-.045,0,0),V(.045,0,0),.0175,M.alu());                       // clamp area
 // Direct-mount stem and top cap
 add(steer,new T.BoxGeometry(.075,.03,.055),M.alu(),V(0,-.008,.018));
 for(const x of [-.025,.025])for(const z of [.002,.035])rod(steer,V(x,.008,z),V(x,.02,z),.0035,M.silver(),.0035,6);
 // Upper and lower crowns with stanchions (dual-crown downhill fork)
 const crownTop=V(0,-.03,.012),crownLow=crownTop.clone().addScaledVector(down,.2);
 for(const c of [crownTop,crownLow]){const m=add(steer,new T.BoxGeometry(.21,.028,.05),M.alu(),c);m.quaternion.setFromUnitVectors(V(0,1,0),axis)}
 const fork=new T.Group();steer.add(fork);
 const lowers=new T.Group();fork.add(lowers);
 const stanchionTop=crownTop.clone().addScaledVector(axis,.02),stanchionLen=.56;
 for(const q of [-1,1]){
  const top=stanchionTop.clone().add(V(q*.082,0,0)),bot=top.clone().addScaledVector(down,stanchionLen);
  rod(fork,top,bot,.0175,M.kashima());
  rod(fork,top.clone().addScaledVector(down,-.012),top.clone().addScaledVector(down,.012),.02,M.alu());
  // Lowers slide up the stanchions with compression (moved in update)
  const lt=top.clone().addScaledVector(down,.38),lb=top.clone().addScaledVector(down,.78);
  rod(lowers,lt,lb,.024,M.lower());
  rod(lowers,lt,lt.clone().addScaledVector(down,.02),.027,M.rubber());               // dust wiper
  if(q<0)add(lowers,new T.BoxGeometry(.035,.07,.05),M.alu(),lb.clone().addScaledVector(axis,.11).add(V(.02,0,0)));   // caliper
 }
 const axle=stanchionTop.clone().addScaledVector(down,.78);
 const arch=tube(lowers,[axle.clone().add(V(-.082,.32*axis.y,.32*axis.z)),axle.clone().add(V(0,.4*axis.y,.36*axis.z)),axle.clone().add(V(.082,.32*axis.y,.32*axis.z))],.012,M.lower(),12);
 const wheel=makeWheel(.37,detail,color);wheel.group.position.copy(axle);lowers.add(wheel.group);
 // Number plate in front of the bars
 const plate=new T.CanvasTexture((()=>{const c=document.createElement('canvas');c.width=256;c.height=200;const x=c.getContext('2d');x.fillStyle='#f3f1ea';x.fillRect(0,0,256,200);x.fillStyle='#'+new T.Color(color).getHexString();x.fillRect(0,0,256,38);x.fillStyle='#14191d';x.font='italic 900 120px Arial';x.textAlign='center';x.fillText('68',128,160);x.font='900 24px Arial';x.fillText('FALL LINE',128,28);return c})());
 plate.colorSpace=T.SRGBColorSpace;
 const pm=add(steer,new T.PlaneGeometry(.2,.155),new T.MeshStandardMaterial({map:plate,roughness:.6,side:T.DoubleSide}),V(0,-.06,-.07));pm.rotation.x=-.5;

 // Brake levers, hands and fingers
 const levers=[],fingers=[];
 for(const q of [-1,1]){
  const side=new T.Group();side.position.set(q*.24,0,.004);steer.add(side);
  add(side,new T.BoxGeometry(.05,.022,.03),M.alu(),V(q*.005,.012,-.005));                         // master cylinder
  add(side,new T.CylinderGeometry(.012,.012,.03,10),M.alu(),V(-q*.012,.028,-.01),[0,0,PI/2]);      // reservoir
  const lever=new T.Group();lever.position.set(q*.02,.01,-.02);side.add(lever);
  tube(lever,[V(0,0,0),V(q*.03,-.004,-.012),V(q*.07,-.012,-.008),V(q*.098,-.02,.004)],.0045,M.alu(),12);
  levers.push({lever,q});
  // Hose loop to the frame/fork
  tube(steer,[V(q*.24,.02,-.01),V(q*.2,.03,-.08),V(q*.09,-.05,-.12),V(q*.06,-.2,-.06)],.0028,M.hose(),20);
  if(detail&&q>0)add(side,new T.BoxGeometry(.03,.02,.035),M.carbon(),V(.02,-.018,.012));        // shifter pod
  // Grips with lock-on collars
  rod(steer,V(q*.305,.018,.02),V(q*.392,.024,.024),.0165,M.rubber());
  for(const x of [.302,.395])rod(steer,V(q*(x-.003),.02,.021),V(q*(x+.003),.02,.021),.0175,M.silver());
  // Glove: palm wraps the grip; index finger rests on the lever.
  const hand=new T.Group();hand.position.set(q*.35,.02,.02);steer.add(hand);
  const palm=add(hand,new T.SphereGeometry(.042,20,14),M.glove(),V(0,.022,.012));palm.scale.set(1.25,.72,1.05);
  add(hand,new T.BoxGeometry(.035,.003,.02),M.gloveAccent(),V(0,.052,.01));
  for(let f=0;f<4;f++){
   const fx=q*(-.032+f*.022)*-1,len=[.05,.052,.048,.04][f];
   const finger=new T.Group();finger.position.set(fx,.03,-.012);
   const prox=new T.Group(),dist=new T.Group();finger.add(prox);
   add(prox,new T.CapsuleGeometry(.0095,len*.5,4,8),M.glove(),V(0,0,-len*.25),[PI/2,0,0]);
   dist.position.set(0,0,-len*.55);prox.add(dist);
   add(dist,new T.CapsuleGeometry(.0088,len*.45,4,8),M.glove(),V(0,0,-len*.22),[PI/2,0,0]);
   if(f===0){finger.position.set(q*-.06,.016,-.016);lever.add(finger);finger.position.set(q*.045,.012,-.006);finger.rotation.y=q*.2}
   else hand.add(finger);
   prox.rotation.x=f?-1.15:-.3;dist.rotation.x=f?-1.35:-.9;
   fingers.push({finger,prox,dist,f,q})
  }
  const thumb=add(hand,new T.CapsuleGeometry(.01,.035,4,8),M.glove(),V(q*-.035,-.004,-.02),[.9,0,q*.9]);
  // Forearm and sleeve toward the bottom corner of the screen
  rod(root,V(q*.35,-.31,-.56),V(q*.5,-.5,-.3),.03,M.glove(),.042);
  rod(root,V(q*.5,-.5,-.3),V(q*.58,-.62,-.08),.046,finish('sleeve',color,.85,0),.055);
 }
 const forearms=root.children.slice(-4);
 return {root,steer,fork,lowers,wheel,levers,fingers,axis,forearms,
  update(state,dt){
   steer.quaternion.setFromAxisAngle(axis,-state.steerAngle*1.6);
   const comp=min(.2,max(0,state.compF||0));
   lowers.position.copy(axis).multiplyScalar(comp*.9);
   wheel.spin.rotation.x-=state.v*dt/.37;
   for(const {lever,q} of levers){const b=q<0?state.brakeR:state.brakeF;lever.rotation.y=q*(b*.32)}
   for(const fg of fingers){if(fg.f===0){const b=fg.q<0?state.brakeR:state.brakeF;fg.prox.rotation.x=-.3-b*.5;fg.dist.rotation.x=-.9-b*.25}}
  }}
}

// ---------- Third-person bike and rider (bike space: -Z forward, origin on the ground mid-wheelbase) ----------
export function makeBike(color=0xdfff30,detail=1){
 const root=new T.Group(),frame=new T.Group(),paint=finish('frame'+color,color,.35,.35,{clearcoat:1});
 root.add(frame);
 const R=.37,P={rear:V(0,R,.62),front:V(0,R,-.62),bb:V(0,.36,.08),head:V(0,.92,-.42),headLow:V(0,.78,-.48),seat:V(0,.88,.2),shockA:V(0,.72,.05),shockB:V(0,.45,-.12)};
 rod(frame,P.headLow,P.bb,.034,paint,.03);                 // down tube
 rod(frame,P.head,P.seat,.027,paint,.022);                 // top tube
 rod(frame,P.bb,P.seat,.03,paint);                         // seat tube
 rod(frame,P.head,P.headLow,.036,paint);                   // head tube
 const swing=new T.Group();frame.add(swing);
 for(const q of [-1,1]){rod(swing,P.rear.clone().setX(q*.06),P.bb.clone().setX(q*.04),.018,paint);rod(swing,P.rear.clone().setX(q*.06),V(q*.03,.66,.14),.014,paint)}
 rod(frame,P.shockA,P.shockB,.014,M.silver());
 const coil=tube(frame,[...Array(14)].map((_,i)=>P.shockA.clone().lerp(P.shockB,.1+i*.06).add(V(sin(i*2.2)*.03,0,cos(i*2.2)*.03))),.006,finish('coil',0xff6a2b,.4,.4),80);
 rod(frame,P.seat,P.seat.clone().add(V(0,.08,.03)),.016,M.alu());
 add(frame,new T.BoxGeometry(.13,.04,.26),M.rubber(),P.seat.clone().add(V(0,.1,.05)));
 // Fork and front wheel on a steering group
 const steer=new T.Group();steer.position.copy(P.head);frame.add(steer);
 const ax=P.head.clone().sub(P.front).normalize();
 for(const q of [-1,1])rod(steer,V(q*.08,.12,0),P.front.clone().sub(P.head).add(V(q*.08,0,0)),.017,M.kashima());
 for(const y of [.1,-.18])add(steer,new T.BoxGeometry(.2,.03,.05),M.alu(),ax.clone().multiplyScalar(y));
 rod(steer,V(-.39,.18,.05),V(.39,.18,.05),.012,M.alu());
 add(steer,new T.BoxGeometry(.06,.04,.08),M.alu(),V(0,.15,.02));
 const front=makeWheel(R,detail,color),rear=makeWheel(R,detail,color);
 front.group.position.copy(P.front).sub(P.head);steer.add(front.group);
 rear.group.position.copy(P.rear);swing.add(rear.group);
 // Cranks and pedals
 const crank=new T.Group();crank.position.copy(P.bb);frame.add(crank);
 for(const q of [-1,1]){const arm=new T.Group();arm.rotation.x=q>0?0:PI;crank.add(arm);rod(arm,V(q*.06,0,0),V(q*.07,-.17,0),.012,M.alu());add(arm,new T.BoxGeometry(.1,.015,.09),M.alu(),V(q*.11,-.17,0))}
 add(crank,new T.TorusGeometry(.08,.006,6,32),M.silver(),V(.05,0,0),[0,PI/2,0]);

 // Rider in the attack position
 const rider=new T.Group();root.add(rider);
 const jersey=finish('jersey'+color,color,.85,0),pants=finish('pants',0x1b1f24,.9,0),pads=finish('pads',0x2a2f35,.7,0);
 const limb=(a,b,r,mat,r2)=>rod(rider,a,b,r,mat,r2,10);
 const hip=V(0,1.02,.14),sh=V(0,1.42,-.18),hand=V(0,1.1,-.37);
 for(const q of [-1,1]){
  const foot=V(q*.11,.2,.08),knee=V(q*.15,.7,-.16);
  limb(hip.clone().setX(q*.1),knee,.06,pants,.05);limb(knee,foot,.048,pads,.038);
  add(rider,new T.BoxGeometry(.09,.06,.22),M.rubber(),foot.clone().add(V(0,-.01,-.03)));
  const elbow=V(q*.3,1.25,-.18);limb(sh.clone().setX(q*.17),elbow,.045,jersey,.04);limb(elbow,hand.clone().setX(q*.36),.038,jersey,.032);
  add(rider,new T.SphereGeometry(.035,10,8),M.glove(),hand.clone().setX(q*.36))
 }
 const torso=limb(hip,sh,.15,jersey,.13);torso.scale.z=.75;
 const head=new T.Group();head.position.set(0,1.62,-.3);rider.add(head);
 add(head,new T.SphereGeometry(.14,18,14),finish('helmet',0xf2f2f2,.3,.1,{clearcoat:1}));
 add(head,new T.TorusGeometry(.12,.03,8,20,PI),finish('chin',color,.35,.1),V(0,-.07,-.05),[PI/2.2,0,PI]);
 add(head,new T.BoxGeometry(.2,.06,.04),finish('goggle',0x1c6bb8,.1,.6),V(0,0,-.13));
 add(head,new T.BoxGeometry(.24,.03,.16),finish('peak',color,.4,0),V(0,.12,-.12));
 root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=false}});
 return {root,frame,steer,front,rear,crank,rider,swing,
  update(st,dt){
   steer.rotation.y=st.steerAngle*1.4;
   front.spin.rotation.x-=st.v*dt/R;rear.spin.rotation.x-=st.v*dt/R;
   if(st.pedalling)crank.rotation.x-=dt*6;
   rider.position.y=-(st.compF+st.compR)*.35+.02*sin(st.t*1.7);
   rider.rotation.x=(st.brakeF+st.brakeR)*.04;
  }}
}
