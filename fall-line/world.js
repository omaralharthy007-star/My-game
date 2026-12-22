// Course geometry builder: batches every static part into a few merged meshes per 36 m chunk
// (so frustum culling still works), plus instanced spectators and wind-animated cloth.
import * as T from 'three';
import {pbr} from './materials.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),{sin,cos,abs,PI,max,min,floor,sqrt}=Math;
export const shared={uTime:{value:0},uRider:{value:V()}};

function canvasTex(w,h,paint,srgb=true){const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t}
function windMaterial(map,mode,opt={}){
 const m=new T.MeshStandardMaterial({map,roughness:.85,side:T.DoubleSide,vertexColors:true,transparent:!!opt.transparent,alphaTest:opt.alphaTest??0});
 m.onBeforeCompile=sh=>{
  sh.uniforms.uTime=shared.uTime;
  sh.vertexShader='uniform float uTime;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float wgt=${mode==='flag'?'uv.x':'1.0-fract(uv.y)'};
   vec4 wp=modelMatrix*vec4(position,1.0);
   float ph=wp.x*.35+wp.z*.27;
   transformed.x+=sin(uTime*3.1+ph)*.12*wgt;transformed.z+=cos(uTime*2.3+ph*1.3)*.16*wgt;transformed.y+=sin(uTime*4.0+ph)*.05*wgt;`)
 };
 return m
}
function crowdMaterial(color){
 const m=new T.MeshStandardMaterial({color,roughness:.85,vertexColors:true});
 m.onBeforeCompile=sh=>{
  sh.uniforms.uTime=shared.uTime;sh.uniforms.uRider=shared.uRider;
  sh.vertexShader='uniform float uTime;uniform vec3 uRider;attribute float aArm;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec3 ip=vec3(instanceMatrix[3]);
   float ph=fract(sin(dot(ip.xz,vec2(12.9898,78.233)))*43758.5453)*6.2831;
   float near=1.0-smoothstep(6.0,45.0,distance(ip,uRider));
   float ex=.12+near*.95;
   transformed.y+=abs(sin(uTime*(3.0+ph*.35)+ph))*.09*ex;
   if(aArm>.5){
    float side=sign(transformed.x),lift=(.35+.65*(.5+.5*sin(uTime*(4.5+ph*.5)+ph)))*ex*2.5;
    vec3 sh=vec3(side*.24,1.42,0.);vec3 d=transformed-sh;float a=lift*side;
    transformed=sh+vec3(d.x*cos(a)-d.y*sin(a),d.x*sin(a)+d.y*cos(a),d.z);
   }`)
 };
 return m
}
function personGeometry(){
 // Rounded low-poly figure; vertex colour darkens the legs (trousers) and shoes, the instance colour tints the shirt.
 const parts=[],arm=[],tone=[];
 const cyl=(rt,rb,h,x,y,z,isArm=0,shade=1,sz=1)=>{const g=new T.CylinderGeometry(rt,rb,h,6,1,true);g.scale(1,1,sz);g.translate(x,y,z);parts.push(g);arm.push(isArm);tone.push(shade)};
 cyl(.075,.065,.82,-.1,.45,0,0,.28);cyl(.075,.065,.82,.1,.45,0,0,.28);     // trousers
 cyl(.22,.18,.62,0,1.15,0,0,1,.62);                                          // torso
 cyl(.055,.045,.58,-.27,1.14,0,1,1);cyl(.055,.045,.58,.27,1.14,0,1,1);       // arms
 return mergeAll(parts,arm,tone)
}
function headGeometry(){
 const g=new T.SphereGeometry(.12,8,6);g.scale(1,1.12,1.05);g.translate(0,1.66,0);
 const n=g.attributes.position.count,c=new Float32Array(n*3);
 for(let i=0;i<n;i++){const y=g.attributes.position.getY(i),hair=y>1.7?.28:1;c.set([hair,hair*.9,hair*.85],i*3)}
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('aArm',new T.Float32BufferAttribute(new Float32Array(n),1));return g
}
function mergeAll(geos,flags,tones){
 const pos=[],nor=[],arm=[],col=[];
 geos.forEach((g,k)=>{g=g.toNonIndexed();const p=g.attributes.position,n=g.attributes.normal,s=tones[k];for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(n.getX(i),n.getY(i),n.getZ(i));arm.push(flags[k]);col.push(min(1,s),min(1,s*.95),min(1,s*.92))}});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('aArm',new T.Float32BufferAttribute(arm,1));g.setAttribute('color',new T.Float32BufferAttribute(col,3));return g
}
export function makeMaterials(lib,route){
 const roadSet=[lib.cobble,lib.dirt,lib.snow,lib.asphalt][route];
 const sign=(text,bg='#121c24',fg='#edff37',w=768)=>pbr({map:canvasTex(w,128,(c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);c.fillStyle=fg;c.textAlign='center';c.font='italic 1000 88px Arial';c.fillText(text,W/2,97,W-45)})},{roughness:.55});
 const banners=['FALL LINE  ///  DOWNHILL','PORTO ALTO  DH','CIDADE INVICTA','RIBEIRA  CLASSIC','DOURO GRAVITY','68  ///  FALL LINE'].map((t,i)=>pbr({map:canvasTex(1024,128,(c,W,H)=>{c.fillStyle=['#14202a','#dfff30','#f4f1e8','#ff5a1f','#1b4f72','#0f1418'][i];c.fillRect(0,0,W,H);c.fillStyle=['#dfff30','#14202a','#173045','#fff','#f4f1e8','#dfff30'][i];c.textAlign='center';c.font='italic 900 76px Arial';c.fillText(t,W/2,92,W-40)})},{roughness:.6}));
 const ptFlag=windMaterial(canvasTex(192,128,(c,W,H)=>{c.fillStyle='#046a38';c.fillRect(0,0,W*.4,H);c.fillStyle='#da291c';c.fillRect(W*.4,0,W*.6,H);c.fillStyle='#ffe900';c.beginPath();c.arc(W*.4,H/2,H*.22,0,7);c.fill();c.fillStyle='#da291c';c.fillRect(W*.4-14,H/2-16,28,30);c.fillStyle='#fff';c.fillRect(W*.4-9,H/2-10,18,18)}),'flag');
 const cloth=windMaterial(null,'cloth');
 const railTex=canvasTex(128,128,(c,W,H)=>{c.clearRect(0,0,W,H);c.fillStyle='#1b1f22';for(let x=4;x<W;x+=21)c.fillRect(x,0,4,H);c.fillRect(0,0,W,9);c.fillRect(0,H-12,W,12);c.strokeStyle='#1b1f22';c.lineWidth=3;for(let x=0;x<W;x+=42){c.beginPath();c.arc(x+21,H*.55,15,0,7);c.stroke()}});
 const farFacade=canvasTex(256,256,(c,W,H)=>{c.fillStyle='#e9e1d2';c.fillRect(0,0,W,H);for(let y=24;y<H;y+=64)for(let x=16;x<W;x+=64){c.fillStyle='#2c3a44';c.fillRect(x,y,30,40);c.fillStyle='#cdbfa8';c.fillRect(x-3,y+40,36,5)}});
 return {
  road:pbr(roadSet,{tile:1.6,normal:route===0?1.4:1,env:route===3?1.6:.45,roughness:1}),
  plain:pbr(null,{roughness:.88}),
  wall:pbr(lib.plaster,{tile:3.2}),
  azulejo:pbr(lib.azulejo,{tile:1.4,env:1.3}),
  roof:pbr(lib.roof,{tile:2.2}),
  granite:pbr(lib.granite,{tile:1.2}),
  wood:pbr(lib.wood,{tile:1.6}),
  metal:pbr(lib.metal,{tile:1,metalness:.75,roughness:1}),
  glass:new T.MeshStandardMaterial({color:0x223038,roughness:.08,metalness:.6,envMapIntensity:1.6,vertexColors:true,side:T.DoubleSide}),
  glow:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),
  foliage:pbr(null,{roughness:.95}),
  water:new T.MeshStandardMaterial({color:0x1d3b40,roughness:.07,metalness:.1,envMapIntensity:1.4}),
  farFacade:new T.MeshStandardMaterial({map:farFacade,roughness:.9,vertexColors:true,side:T.DoubleSide}),
  tape:sign('///   FALL LINE   ///'),white:sign('◆  ALTO  ◆','#f5f6ef','#20313c'),arrows:[sign('❮ ❮ ❮ ❮ ❮'),sign('❯ ❯ ❯ ❯ ❯')],finish:sign('F I N I S H','#e2ff22','#182632'),
  banners,ptFlag,cloth,
  rail:new T.MeshStandardMaterial({map:railTex,alphaTest:.5,side:T.DoubleSide,roughness:.5,metalness:.6,vertexColors:true})
 }
}

export function buildWorld({trk,mats,group,quality,eventId,seed:seed0=1321}){
 const {P,heading,width,ramp,L,woods,snow,night,route}=trk;
 let seed=seed0+route;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296},pick=a=>a[floor(rnd()*a.length)];
 const batches=new Map(),base=new T.BoxGeometry(),rock=new T.DodecahedronGeometry(1,0),detail=quality>=2,crowd=[];
 const batch=m=>{if(!batches.has(m))batches.set(m,{p:[],uv:[],c:[],idx:[]});return batches.get(m)};
 function flush(){
  for(const [m,b] of batches){
   if(!b.idx.length)continue;const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
   geo.setIndex(b.idx);geo.computeVertexNormals();geo.computeBoundingSphere();
   const mesh=new T.Mesh(geo,m);mesh.castShadow=m!==mats.road&&m!==mats.glow&&m!==mats.water;mesh.receiveShadow=true;group.add(mesh)
  }batches.clear()
 }
 const tmp=new T.Color();
 function quad(m,a,b,c,d,col=0xffffff,u=1,v=1,off=0){
  const B=batch(m),i=B.p.length/3;tmp.set(col);
  for(const p of [a,b,c,d]){B.p.push(p.x,p.y,p.z);B.c.push(tmp.r,tmp.g,tmp.b)}
  B.uv.push(0,off,u,off,u,v+off,0,v+off);B.idx.push(i,i+1,i+2,i,i+2,i+3)
 }
 const pt=V();
 // Oriented box. Box UVs are scaled to metres when the material has a tile size; tall boxes get a cheap ground-contact AO gradient.
 function solid(p,w,h,d,a,color,m=mats.plain,geo=base,pitch=0){
  const B=batch(m),start=B.p.length/3,ca=cos(a),sa=sin(a),cp=cos(pitch),sp=sin(pitch),pos=geo.attributes.position,nor=geo.attributes.normal,uv=geo.attributes.uv,tile=m.userData.tile;
  tmp.set(color);const ao=h>1.6&&geo===base;
  for(let i=0;i<pos.count;i++){
   pt.fromBufferAttribute(pos,i);let lx=pt.x*w,ly=pt.y*h,lz=pt.z*d;
   const yy=ly*cp-lz*sp;lz=ly*sp+lz*cp;ly=yy;
   B.p.push(p.x+lx*ca-lz*sa,p.y+ly,p.z+lz*ca+lx*sa);
   const k=ao?(pt.y<0?.7:1):1;B.c.push(tmp.r*k,tmp.g*k,tmp.b*k);
   let u=uv.getX(i),v=uv.getY(i);
   if(tile&&geo===base){const nx=abs(nor.getX(i)),ny=abs(nor.getY(i));const su=nx>.5?d:w,sv=ny>.5?d:h;u*=su/tile;v*=sv/tile}
   B.uv.push(u,v)
  }
  if(geo.index)for(const i of geo.index.array)B.idx.push(i+start);else for(let i=0;i<pos.count;i++)B.idx.push(start+i)
 }
 const box=(s,x,y,w,h,d,col,m)=>solid(P(s,x,y),w,h,d,heading(s),col,m);
 const ivory=0xfff4d9,slate=0x263b41,coal=0x162128,acid=0xe0ff22;
 const person=(s,x,y=route===0?(x<0?trk.lane(s,-1):0)+.14:.01)=>crowd.push({p:P(s,x,y),a:heading(s)});

 // ---------- road surface (two halves so split sections can sit at different heights) ----------
 const stairs=[];
 for(let s=-8;s<L+35;s++){
  const e=s+1,w=width(s),v=width(e),y=ramp(s),z=ramp(e),k=trk.near(s)||trk.near(e);
  const shade=y||z?0xb9b4aa:0xffffff;
  if(!k){quad(mats.road,P(s,-w,y),P(s,w,y),P(e,v,z),P(e,-v,z),shade,2*w/1.6,1/1.6,s/1.6)}
  else{
   quad(mats.road,P(s,0,y),P(s,w,y),P(e,v,z),P(e,0,z),shade,w/1.6,1/1.6,s/1.6);
   const top=k.b-trk.STAIR,e2=min(e,top);
   if(s<top){const ly=trk.lane(s,-1),lz=trk.lane(e2-.001,-1);quad(mats.road,P(s,-w,ly),P(s,0,ly),P(e2,0,lz),P(e2,-width(e2),lz),0xe8e2d6,w/1.6,(e2-s)/1.6,s/1.6)}
  }
  if(z>.6&&z<=trk.RAMP_LEN)box(e,0,z+.02,w*1.95,.04,.17,acid);
  if(s%72===0&&s>0)flush();
 }
 // Staircases at the end of each terrace: granite treads and risers.
 for(const k of trk.splits){
  const top=k.b-trk.STAIR;
  for(let s=top;s<k.b+.01;s+=trk.RUN){
   const h=trk.terrace(s+.01,k),w=width(s);
   if(h<=0)continue;
   const ground=trk.elevation(s+trk.RUN/2);
   const p=P(s+trk.RUN/2,-w/2-.39);p.y=ground+h/2;
   solid(p,w-.78,h,trk.RUN+.01,heading(s),0xd8d2c6,mats.granite);
   const nose=P(s+.02,-w/2-.39);nose.y=ground+h-.01;solid(nose,w-.8,.03,.05,heading(s),0x9c968c,mats.granite);
  }
  // Divider wall with railing on the terrace side
  for(let s=k.a+1;s<k.b-.4;s+=1){
   const h=trk.terrace(s+.5,k),p=P(s+.5,0);const g=trk.elevation(s+.5);p.y=g+(h+.9)/2-.1;
   solid(p,1.56,h+.9+.2,1.02,heading(s+.5),0xcfc6b5,mats.granite);
   box(s+.5,0,h+.93,1.6,.05,1.02,0x9c968c,mats.granite);
  }
  // Spectators lining the stair-set
  for(let s=k.b-trk.STAIR-3;s<k.b+6;s+=.55)if(rnd()<.8)person(s,-(width(s)+.6+rnd()*1.4));
 }

 if(route===0)porto();else generic();

 // ---------- start, sections and finish gantries ----------
 function arch(s,m){
  for(const q of [-1,1]){box(s,q*(width(s)-.1),2.25,.39,4.5,.55,coal,mats.metal);box(s,q*(width(s)-.1),1,.42,.3,.57,acid)}
  const w=width(s)+.35;box(s,0,4.22,w*2,.99,.48,coal,mats.metal);
  quad(m,P(s-.3,-w,3.75),P(s-.3,w,3.75),P(s-.3,w,4.68),P(s-.3,-w,4.68))
 }
 for(const s of [2,...trk.sections,L])arch(s,s===L?mats.finish:mats.tape);
 for(let i=0;i<14;i++)box(L,(i-6.5)*width(L)/7,.03,width(L)/7,.05,.52,i%2?ivory:coal);
 for(const ob of trk.obstacles)for(let j=-1;j<=1;j++){box(ob.s,ob.x+j*.69,.27,.67,.55,.82,j?0xfa5021:ivory,mats.plain);box(ob.s,ob.x+j*.69,.5,.68,.1,.85,coal)}
 if(eventId===1)for(const g of trk.gates){
  for(const q of [-1,1]){box(g.s,g.x+q*1.24,1.6,.105,3.2,.105,0x32f5ee,mats.glow);box(g.s,g.x+q*1.24,2.7,.26,1,.16,0x2ed7dc,mats.glow)}
  box(g.s,g.x,3.25,2.65,.14,.14,0x32f5ee,mats.glow);box(g.s,g.x,.045,2.5,.055,.27,0x32f5ee,mats.glow)
 }
 flush();

 // ---------- instanced crowd ----------
 const keep=quality>=3?1:quality===2?.85:quality===1?.55:.3,list=crowd.filter(()=>rnd()<keep);
 if(list.length){
  const bodies=new T.InstancedMesh(personGeometry(),crowdMaterial(0xffffff),list.length),heads=new T.InstancedMesh(headGeometry(),crowdMaterial(0xffffff),list.length);
  const o=new T.Object3D(),c=new T.Color(),shirts=[0xdfff30,0xe63b2e,0x1f5fa8,0xf4f1e8,0x1a1f24,0xf28c28,0x2f8f5b,0x8a3fb5,0x6bc4e8],skins=[0xf1c9a5,0xd9a37e,0xb67a52,0x8d5a3b,0x5c3a24];
  list.forEach((pp,i)=>{o.position.copy(pp.p);o.rotation.set(0,PI/2-pp.a,0);const sc=.92+rnd()*.16;o.scale.set(sc,sc,sc);o.updateMatrix();bodies.setMatrixAt(i,o.matrix);heads.setMatrixAt(i,o.matrix);bodies.setColorAt(i,c.set(pick(shirts)));heads.setColorAt(i,c.set(pick(skins)))});
  for(const m of [bodies,heads]){m.castShadow=quality>=3;m.frustumCulled=false;group.add(m)}
 }
 return {crowd:list};

 // =====================================================================
 function generic(){
  for(let s=-8;s<L+35;s++){
   const e=s+1,w=width(s),v=width(e),y=ramp(s),z=ramp(e);
   for(const q of [-1,1]){
    const outer=q*w,far=q*v;
    quad(mats.plain,P(s,outer,-15),P(s,outer,.03),P(s,outer+q*16,.03),P(s,outer+q*16,-15),0xc5b59e);
    quad(woods?mats.road:mats.plain,P(s,outer,.01),P(e,far,.01),P(e,far+q*19,.01),P(s,outer+q*19,.01),snow?0xf2f8ff:woods?0x7d8c4a:night?0x191d39:0xbdb7ab,19/1.6,1/1.6,s/1.6);
    if(woods){
     if(s%2===0)for(let j=0;j<5;j++){
      const u=q*(w+.3+rnd()*1.6),d=s+rnd()*2;
      if(!snow)quad(mats.foliage,P(d,u),P(d,u+.16),P(d+.15,u,.43*rnd()),P(d+.1,u,.27*rnd()),pick([0x759340,0xa4b34a,0x527234]));
      else solid(P(d,u),.47,.32,.74,0,0xdef2ff,mats.plain,rock)
     }
     if(s%3===0){
      pine(s,q*(w+1.9+rnd()*3),5+rnd()*7);
      solid(P(s,q*(w+.85),.06),.9,.52,1.42,heading(s),snow?0xd5eafb:0x777465,mats.granite,rock);
      box(s,outer,.48,.1,1,.1,0x57412b,mats.wood);
      if(s%9===0)pine(s+2,q*(w+8),10+rnd()*6)
     }
     for(const b of [.44,.84])quad(mats.plain,P(s,outer,b),P(e,far,b),P(e,far,b+.09),P(s,outer,b+.09),snow?0xf94b29:0xffefb5);
     if(s%12===0&&q*(heading(s+7)-heading(s))<-.13){const board=mats.arrows[q>0?0:1];quad(board,P(s,outer,1),P(s+3,q*width(s+3),1),P(s+3,q*width(s+3),1.8),P(s,outer,1.8),0xffffff,q>0?1:-1)}
     if(s%20===0)solid(P(s,q*(w+17),-1),10,8+rnd()*12,12,heading(s),snow?0xe4f1ff:0x775432,snow?mats.road:mats.granite,rock);
     if(s%5===0&&rnd()<.35)person(s,q*(w+1.2+rnd()));
     continue
    }
    const zone=floor((s+30*q)/30),high=zone%4===0||zone%4===1,h=high?2.4:1.08;
    const pos=(k,t,extra=0)=>P(k,q*(width(k)+extra),t);
    quad(mats.wall,pos(s,-.25),pos(e,-.25),pos(e,h),pos(s,h),night?0x262542:high?0xf5b158:0xc6c4b9,.35,1,s);
    quad(mats.plain,pos(s,h),pos(e,h),pos(e,h,.42),pos(s,h,.42),ivory);
    if(high&&zone%2===0){if(s%2===0)box(s,outer,h+.52,.06,1.05,.06,slate,mats.metal);for(let j=1;j<=4;j++)quad(mats.metal,pos(s,h+j*.25),pos(e,h+j*.25),pos(e,h+j*.25+.027),pos(s,h+j*.25+.027),slate)}
    if(s%3===0){const turn=heading(s+7)-heading(s-3),warn=turn*q<-.2;quad(warn?mats.arrows[turn>0?1:0]:s%12===0?mats.tape:mats.white,pos(s,.04,-.1),pos(s+3,.04,-.1),pos(s+3,.98,-.1),pos(s,.98,-.1),0xffffff,q>0?1:-1)}
    if(night){
     if(s%7===0){
      const ht=8+rnd()*21;box(s,q*(w+4.6),ht*.5,5,ht+3,7,0x1a2039,mats.wall);
      for(let j=3;j<ht;j+=2.25)for(let k=-1;k<2;k++)if(rnd()>.32)box(s+k*1.7,q*(w+1.85),j,.18,1,1.3,pick([0x66dfff,0xff958d,0xffc55f]),mats.glow);
      box(s,q*(w+1.2),5,.35,5,.4,q>0?0xff378d:0x43efff,mats.glow)
     }
     quad(mats.glow,pos(s,.98,-.14),pos(e,.98,-.14),pos(e,1.08,-.14),pos(s,1.08,-.14),q>0?0xff378d:0x43efff);
     if(s%4===0&&rnd()<.5)person(s,q*(w+1))
    }
    if(s%4===0)quad(mats.plain,pos(s,y+.018,-.34),pos(s,y+.018,-.2),pos(e,z+.018,-.2),pos(e,z+.018,-.34),ivory)
   }
   if(s%44===10)bunting(s);
   if(s%72===0)flush()
  }
 }
 function pine(s,x,h){
  box(s,x,h*.38,.25,h*.85,.25,0x4b3426,mats.wood);
  for(let i=0;i<4;i++){
   const r=(2.1-i*.38)*(1+.2*sin(s*7)),b=h*(.18+i*.16),top=P(s,x,b+h*.4);
   for(let j=0;j<8;j++){const a=j*PI/4,c=a+PI/4,ptA=P(s+r*cos(a),x+r*sin(a),b),ptB=P(s+r*cos(c),x+r*sin(c),b);quad(mats.foliage,ptA,ptB,top,top,snow&&i%2?0xe9f4fe:pick([0x1a4734,0x315d3f,0x345735,0x2c5940]))}
  }
 }
 function bunting(s){
  for(let j=0;j<16;j++){
   const x=(j-8)*.65,h=5.9+.04*x*x;
   quad(mats.cloth,P(s,x+.3,h-.62),P(s,x+.31,h-.62),P(s,x+.6,h+.05*x),P(s,x,h),pick([acid,0xff5936,0xf8efde,0x209fae]));
   quad(mats.plain,P(s,x,h),P(s,x+.65,h+.052*x),P(s,x+.65,h+.052*x+.03),P(s,x,h+.03),coal)
  }
 }

 // =====================================================================
 // Porto Alto: Ribeira-style terraced houses, race barriers, crowds, cables and laundry.
 function porto(){
  const SIDEWALK=2.6,next={'-1':-20,'1':-14};
  const palette=[0xe0a440,0xd98c7a,0x8db6c9,0xd9b54a,0xefe9dc,0xc0643f,0x9fc5a8,0xe6c8a0,0xb7c9d6];
  for(let s=-12;s<L+40;s++){
   const e=s+1;
   for(const q of [-1,1]){
    const w=width(s),v=width(e),k=trk.near(s),lane=q<0&&k?trk.lane(s,-1):0,laneE=q<0&&trk.near(e)?trk.lane(e,-1):0;
    // kerb + sidewalk
    const kerb=(t,yy)=>P(t,q*(width(t)),yy);
    quad(mats.granite,kerb(s,lane),kerb(e,laneE),kerb(e,laneE+.14),kerb(s,lane+.14),0xd5d0c6,1,.12/1.2,0);
    quad(mats.granite,P(s,q*w,lane+.14),P(e,q*v,laneE+.14),P(e,q*(v+SIDEWALK),laneE+.14),P(s,q*(w+SIDEWALK),lane+.14),0xf1ede4,SIDEWALK/1.2,1/1.2,s/1.2);
    quad(mats.plain,P(s,q*(w+SIDEWALK),lane-6),P(e,q*(v+SIDEWALK),laneE-6),P(e,q*(v+SIDEWALK),laneE+.14),P(s,q*(w+SIDEWALK),lane+.14),0x7d776d);
    // Race barriers every 2.4 m with banners
    if(s%2===0){
     const t=s,ed=width(t)+.02,yy=q<0?trk.lane(t,-1):0;
     const ban=mats.banners[floor((s+q*3+1000)/12)%mats.banners.length];
     quad(ban,P(t,q*ed,yy+.12),P(t+2,q*width(t+2),yy+.12),P(t+2,q*width(t+2),yy+.98),P(t,q*ed,yy+.98),0xffffff,1,1,0);
     box(t,q*ed,yy+1.08,.05,.05,2.05,0xb9bec2,mats.metal);
     if(detail)box(t,q*ed,yy+.6,.06,1.1,.06,0xa8adb1,mats.metal);
    }
    // Spectators: denser near jumps, stairs, splits and the finish.
    const hot=trk.ramps.some(r=>abs(r-s)<12)||trk.sections.some(r=>abs(r-s)<8)||s>L-30||s<14||(k&&s>k.b-12);
    if(rnd()<(hot?.8:.16))for(let n=0;n<(hot?2:1);n++){const ss=s+rnd();person(ss,q*(width(ss)+.55+rnd()*(SIDEWALK-1.1)))}
    // Houses
    if(s>=next[q]){const wid=4.2+floor(rnd()*4)*.8;house(s,q,wid,pick(palette));next[q]=s+wid}
    // Distant city
    if(quality>=1&&s%9===0)for(let n=0;n<2;n++){const off=16+rnd()*55+n*30,hh=6+rnd()*14;const p=P(s,q*(w+off),-6-off*.1);p.y+=hh/2-3;solid(p,6+rnd()*4,hh,7+rnd()*5,heading(s)+rnd()*.3,pick(palette),mats.farFacade);const r=P(s,q*(w+off),hh-9-off*.1);solid(r,6.4,.6,7.4,heading(s),0xb8613d,mats.roof)}
   }
   // Overhead cables, laundry and bunting
   if(s%23===7)cable(s,6.2+rnd()*1.5,3);
   if(s%37===19&&detail)laundry(s);
   if(s%44===10)bunting(s);
   if(s%72===0)flush()
  }
  // The Douro and the far bank beyond the finish
  if(quality<1)return;
  const end=P(L+40,0,-9);const water=new T.Mesh(new T.PlaneGeometry(900,260),mats.water);water.rotation.x=-PI/2;water.position.set(end.x,end.y,end.z);
  water.position.add(V(sin(heading(L))*120,0,-cos(heading(L))*120));group.add(water);
  for(let i=-14;i<=14;i++){const p=P(L+40,i*9,-9);const f=V(sin(heading(L)),0,-cos(heading(L)));p.addScaledVector(f,200+rnd()*40);const hh=8+rnd()*22;p.y+=hh/2;solid(p,8,hh,10,heading(L),pick(palette),mats.farFacade);p.y+=hh/2+1;solid(p,8.6,2,10.6,heading(L),0xb8613d,mats.roof)}
  // Iron arch bridge across the river
  {const f=V(sin(heading(L)),0,-cos(heading(L))),r=V(cos(heading(L)),0,sin(heading(L))),c=P(L+40,0,-9).addScaledVector(f,110).addScaledVector(r,-60);
   for(let i=0;i<=40;i++){const u=i/40-.5,p=c.clone().addScaledVector(f,u*170),h=sqrt(max(0,1-4*u*u))*42;const pp=p.clone();pp.y+=h;solid(pp,2.2,2.2,4.6,heading(L),0x3c4247,mats.metal);if(i%4===0){const col=p.clone();col.y+=h/2+2;solid(col,.5,h+4,.5,heading(L),0x3c4247,mats.metal)}}
   const deck=c.clone();deck.y+=44;solid(deck,175,1.4,8,heading(L)+PI/2,0x3c4247,mats.metal)}
 }
 // A Porto terraced house facing the street.
 function house(s0,q,wid,color){
  const sm=s0+wid/2,a=heading(sm),edge=width(sm)+SIDEWALK_(),base=P(sm,q*edge),f=V(sin(a),0,-cos(a)),o=V(cos(a)*q,0,sin(a)*q);
  const lane=q<0?trk.lane(sm,-1):0;base.y+=lane+.14;
  const floors=3+floor(rnd()*3),fh=3.05,gh=3.5,H=gh+fh*(floors-1),depth=9;
  const loc=(u,y,n)=>base.clone().addScaledVector(f,u).addScaledVector(o,n).add(V(0,y,0));
  const part=(u,y,n,w,h,d,col,m)=>solid(loc(u,y,n),d,h,w,a,col,m);   // w runs along the facade, d away from it
  const tiled=rnd()<.28,wallM=tiled?mats.azulejo:mats.wall,wallC=tiled?pick([0xffffff,0xdfe9f5,0xf3efe2]):color;
  part(0,H/2-2.5,depth/2,wid+.02,H+5,depth,wallC,wallM);
  if(tiled)part(0,gh/2-1.5,.02,wid,gh+3,.1,color,mats.wall);               // plaster plinth under tiles
  part(0,H+.18,-.08,wid+.08,.36,.3,0xd8d1c2,mats.granite);                   // cornice
  for(const k of [-1,1])part(k*(wid/2-.12),H/2,-.04,.24,H,.12,0xd8d1c2,mats.granite);  // granite corner pilasters
  // Tiled roof (two pitches) with eave
  const ridge=2.2,ry=H+.36;
  quad(mats.roof,loc(-wid/2-.1,ry,-.45),loc(wid/2+.1,ry,-.45),loc(wid/2+.1,ry+ridge,depth/2),loc(-wid/2-.1,ry+ridge,depth/2),0xffffff,wid/2.2,4.8/2.2);
  quad(mats.roof,loc(-wid/2-.1,ry+ridge,depth/2),loc(wid/2+.1,ry+ridge,depth/2),loc(wid/2+.1,ry,depth+.3),loc(-wid/2-.1,ry,depth+.3),0xffffff,wid/2.2,4.8/2.2);
  if(rnd()<.6)part(wid*(rnd()-.5)*.6,ry+ridge+.3,depth/2+1,.6,1.6,.6,0xe8e1d3,mats.wall);
  // Upper floors: tall French windows, granite frames, shutters and iron balconies
  const cols=max(1,floor(wid/2.05)),step=wid/cols;
  for(let fl=1;fl<floors;fl++){
   const y=gh+(fl-1)*fh+1.35,balconyRow=fl===1||rnd()<.45;
   for(let c=0;c<cols;c++){
    const u=-wid/2+step*(c+.5),wh=fl===1?2.25:1.9,ww=.95;
    part(u,y,-.03,ww+.32,wh+.3,.1,0xddd6c8,mats.granite);                 // frame
    part(u,y,-.07,ww,wh,.04,0x1e2a30,mats.glass);                         // glass
    const shutter=pick([0x2e5e4e,0x324b5c,0x6b3a2a,0xf2efe8,0x3c3c3c]);
    if(quality>=1){part(u,y,-.09,.05,wh,.05,0xf2efe8,mats.wood);part(u,y+.3,-.09,ww,.04,.05,0xf2efe8,mats.wood);for(const k of [-1,1])part(u+k*(ww/2+.27),y,-.12,.42,wh,.05,shutter,mats.wood)}
    part(u,y-wh/2-.17,-.16,ww+.4,.1,.32,0xddd6c8,mats.granite);           // sill
    if(balconyRow&&(c%2===0||fl===1)){
     const bw=fl===1?wid-.5:ww+.7,bu=fl===1?0:u;
     if(fl===1&&c>0)continue;
     part(bu,y-wh/2-.1,-.38,bw,.12,.72,0xd0c9bb,mats.granite);              // slab
     part(bu,y-wh/2+.85,-.72,bw,.04,.04,0x1b1f22,mats.metal);               // hand rail
     quad(mats.rail,loc(bu-bw/2,y-wh/2+.04,-.72),loc(bu+bw/2,y-wh/2+.04,-.72),loc(bu+bw/2,y-wh/2+.84,-.72),loc(bu-bw/2,y-wh/2+.84,-.72),0xffffff,bw/.9,1);
     if(detail&&rnd()<.5)part(bu+bw/2-.3,y-wh/2+.22,-.45,.35,.32,.3,0x8a4b32,mats.plain),solid(loc(bu+bw/2-.3,y-wh/2+.5,-.45),.28,.25,.28,rnd()*3,pick([0x3f7a3a,0x5d8f3c,0xc2304a]),mats.foliage,rock);
     if(rnd()<.12)flag(loc(bu-bw/2+.1,y+.4,-.72),a,q)
    }
   }
  }
  // Ground floor: doors, shop fronts with awnings
  const doors=max(1,floor(wid/2.6));
  for(let d=0;d<doors;d++){
   const u=-wid/2+wid/doors*(d+.5),shop=rnd()<.4;
   if(shop){
    part(u,1.45,-.04,2.2,2.6,.1,0xd3ccbd,mats.granite);part(u,1.4,-.08,1.9,2.3,.04,0x2a3a40,mats.glass);
    const aw=pick([0x8b1e2d,0x1f4e5f,0x2f5d3a,0xc98a1b]);
    quad(mats.plain,loc(u-1.15,2.95,-.05),loc(u+1.15,2.95,-.05),loc(u+1.15,2.45,-1.2),loc(u-1.15,2.45,-1.2),aw);
    for(let i=0;i<6;i++)quad(mats.plain,loc(u-1.15+i*.46,2.45,-1.2),loc(u-1.15+i*.46+.46,2.45,-1.2),loc(u-1.15+i*.46+.38,2.25,-1.22),loc(u-1.15+i*.46+.08,2.25,-1.22),i%2?aw:0xf1ece1)
   }else{
    part(u,1.3,-.04,1.5,2.7,.12,0xd3ccbd,mats.granite);
    part(u,1.15,-.09,1.15,2.3,.06,pick([0x4a2a1c,0x234235,0x2c3e50,0x6e2c1f]),mats.wood);
    part(u,2.6,-.1,1.15,.2,.04,0x1e2a30,mats.glass);
    part(u+.38,1.1,-.14,.05,.05,.06,0xc9a227,mats.metal);
    part(u,.07,-.3,1.5,.14,.5,0xc9c2b4,mats.granite)                         // door step
   }
  }
  if(rnd()<.5){const u=(rnd()-.5)*(wid-1.5);part(u,3.9,-.35,.05,.05,.6,0x1b1f22,mats.metal);part(u,3.75,-.68,.22,.36,.22,0x24292d,mats.metal);part(u,3.73,-.68,.16,.24,.16,0xffe6a8,mats.glow)}
 }
 function SIDEWALK_(){return 2.6}
 function flag(p,a,q){
  const f=V(sin(a),0,-cos(a)),o=V(cos(a)*q,0,sin(a)*q),pole=p.clone(),tip=p.clone().addScaledVector(o,-1.4).add(V(0,.5,0));
  solid(pole.clone().lerp(tip,.5),.03,.03,1.5,a+q*PI/2,0x444444,mats.metal,base,-.33);
  const len=1.05,hgt=.7;quad(mats.ptFlag,tip,tip.clone().addScaledVector(f,len),tip.clone().addScaledVector(f,len).add(V(0,-hgt,0)),tip.clone().add(V(0,-hgt,0)),0xffffff,1,1,0)
 }
 function cable(s,h,n){
  for(let c=0;c<n;c++){const hh=h+c*.35;let prev=null;for(let i=0;i<=12;i++){const x=-(width(s)+2.6)+i/12*2*(width(s)+2.6),sag=.9*(1-(2*i/12-1)**2),p=P(s+c*.2,x,hh-sag);if(prev){const m=prev.clone().lerp(p,.5),d=p.clone().sub(prev),hz=Math.hypot(d.x,d.z);solid(m,.025,.025,d.length(),Math.atan2(-d.x,d.z),0x15181a,mats.metal,base,-Math.atan2(d.y,hz))}prev=p}}
 }
 function laundry(s){
  const h=7.2;cable(s,h,1);
  for(let i=0;i<9;i++){const x=-(width(s)+1.6)+i*(width(s)+1.6)*2/9+rnd()*.3,w=.4+rnd()*.35,hh=.5+rnd()*.5,top=P(s,x,h-.85*(1-(x/(width(s)+2.6))**2));
   quad(mats.cloth,top.clone().add(V(0,-hh,0)),P(s,x+w,0).setY(top.y-hh),P(s,x+w,0).setY(top.y),top,pick([0xffffff,0xe63b2e,0x1f5fa8,0xf2d24b,0xf28cb1,0x7fb3d5]),1,1,0)}
 }
}
