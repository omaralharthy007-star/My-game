import * as T from 'three';
const $=id=>document.getElementById(id), V=(...args)=>new T.Vector3(...args),{sin,cos,abs,PI,max,min,floor,exp}=Math,clamp=(x,a,b)=>max(a,min(b,x));
import {courses,bikes,events} from './courses.js';
import {drawing} from './garage.js';
const profile={owned:[0,1],equipped:0,credits:0,runs:0,records:{},map:0,event:0};
function save(){try{localStorage.fallLineV2=JSON.stringify(profile)}catch{}}
try{
 Object.assign(profile,JSON.parse(localStorage.fallLineV2||'{}'));
 if(!profile.records['0:0']&&+localStorage.altoPB)profile.records['0:0']={value:+localStorage.altoPB,splits:JSON.parse(localStorage.altoSplits||'[]')};
}catch{}
let route=profile.map,eventId=profile.event,bike=bikes[profile.equipped],view=profile.equipped,track=courses[route];
let woods,snow,night,L,ramps,sections,obstacles,gates,gateCount=0,combo=0,points=0,trick=0,flight=0,style=0,clean=0;
const world=new T.Group();
let seed=735;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const pick=a=>a[floor(rnd()*a.length)];
const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{antialias:true});
const renderer=gl?new T.WebGLRenderer({canvas,context:gl}):{domElement:canvas,shadowMap:{},setPixelRatio(){},setSize(w,h){canvas.width=w;canvas.height=h},render:paint};
document.body.prepend(renderer.domElement);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(82,1,.025,750);
scene.add(cam,world);scene.background=new T.Color(0xbce4fa);scene.fog=new T.FogExp2(0xc7e1ed,.009);
const sun=new T.DirectionalLight(0xffebce,2.15),sky=new T.HemisphereLight(0xdaf1ff,0xffdbcb,1.66);
scene.add(sun,sun.target,sky);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-28,right:28,top:28,bottom:-28,near:1,far:130});sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.025;sun.shadow.bias=-.00025;
function resize(){cam.aspect=innerWidth/innerHeight;cam.fov=cam.aspect<.85?96:78;cam.updateProjectionMatrix();renderer.setPixelRatio(min(1.65,devicePixelRatio,Math.sqrt(2200000/innerWidth/innerHeight)));renderer.setSize(innerWidth,innerHeight)}
resize();addEventListener('resize',resize);
function texture(w,h,paint){
 const el=document.createElement('canvas');el.width=w;el.height=h;const ctx=el.getContext('2d');paint(ctx,w,h);
 let t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t
}
function grit(ctx,w,h,n){for(let i=0;i<n;i++){ctx.fillStyle=rnd()>.45?'#24160d28':'#ffffff42';ctx.fillRect(rnd()*w,rnd()*h,1+rnd()*2,1+rnd()*2)}}
const asphalt=texture(1024,1024,(c,w,h)=>{
 c.fillStyle='#b8b2a6';c.fillRect(0,0,w,h);grit(c,w,h,220000);
 for(let i=0;i<8;i++){c.fillStyle='#52494066';c.fillRect(0,i*128,w,1);c.fillRect(180+i%2*180,i*128,2,128)}
 for(let i=0;i<2;i++){c.strokeStyle='#453e391c';c.lineWidth=10;c.beginPath();c.moveTo(400+90*i,0);c.bezierCurveTo(200+90*i,450,780+90*i,610,400+90*i,h);c.stroke()}
 let grad=c.createLinearGradient(0,0,w,0);['#1b100ba1','#40241308','#40241300','#40241308','#1b100ba1'].forEach((v,i)=>grad.addColorStop(i/4,v));c.fillStyle=grad;c.fillRect(0,0,w,h)
});
const plaster=texture(512,512,(c,w,h)=>{c.fillStyle='#f3eee5';c.fillRect(0,0,w,h);grit(c,w,h,61000);for(let i=0;i<280;i++){c.fillStyle='#4933210b';c.fillRect(rnd()*w,0,rnd()*14,rnd()*110)}});
const tiles=texture(256,256,(c,w,h)=>{c.fillStyle='#ab492b';c.fillRect(0,0,w,h);for(let i=0;i<w;i+=16)for(let j=0;j<h;j+=32){c.fillStyle=pick(['#d46742','#b75732','#c76039']);c.fillRect(i,j,15,30);c.fillStyle='#ffb37a77';c.fillRect(i,j,4,30)}});
const mat=(map=null,color=0xffffff)=>new T.MeshLambertMaterial({map,color,vertexColors:true,side:T.DoubleSide});
const plain=mat(),wall=mat(plaster),street=mat(asphalt),tile=mat(tiles);
function sign(text,bg='#121c24',fg='#edff37'){
 return mat(texture(768,128,(c,w,h)=>{c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=fg;c.textAlign='center';c.font='italic 1000 88px Arial';c.fillText(text,w/2,97,w-45)}))
}
const tape=sign('///   FALL LINE   ///'),white=sign('◆  ALTO  ◆','#f5f6ef','#20313c'),arrows=[sign('❮ ❮ ❮ ❮ ❮'),sign('❯ ❯ ❯ ❯ ❯')],finish=sign('F I N I S H','#e2ff22','#182632');
const step=.5,path=[];
function heading(s){
 if(route===1)return .46*sin(s*.078)+.23*sin(s*.128)+.23*cos(s*.041);
 if(route===2)return .87*sin(s*.038)+.22*sin(s*.087);
 if(route===3)return .56*Math.tanh(2.4*sin(s*.052))+.2*sin(s*.082);
 return .60*sin(s*.049)+.32*sin(s*.092)+.32*sin(s*.024)}
function elevation(s){return -track.slope*s+1.5*sin(s*.047)+.38*sin(s*.17)}
function pathInit(){path.length=0;let X=0,Z=0;
for(let i=-40;i<=1750;i++){let s=i*step,a=heading(s);path.push([X,Z]);X+=step*sin(a);Z-=step*cos(a)}}
function P(s,x=0,y=0){let j=s/step+40,i=floor(j),t=j-i,[u,v]=path[i],[r,k]=path[i+1],a=heading(s);return V(u+(r-u)*t+cos(a)*x,elevation(s)+y,v+(k-v)*t+sin(a)*x)}
const width=s=>[3.55,3.2,4.1,3.85][route]+.63*sin(s*.074)+.31*sin(s*.152);

function ramp(s){for(let i of ramps)if(s>=i-5&&s<=i)return (s-i+5)*.155;return 0}
const base=new T.BoxGeometry(),rock=new T.DodecahedronGeometry(1,0);
let batches=new Map();
function batch(m){if(!batches.has(m))batches.set(m,{p:[],uv:[],c:[],idx:[]});return batches.get(m)}
function flush(){
 for(let [m,b] of batches){
 let geo=new T.BufferGeometry();
 for(let [k,arr,n] of [['position',b.p,3],['uv',b.uv,2],['color',b.c,3]])geo.setAttribute(k,new T.Float32BufferAttribute(arr,n));
 geo.setIndex(b.idx);geo.computeVertexNormals();let mesh=new T.Mesh(geo,m);mesh.castShadow=m!==street;mesh.receiveShadow=true;world.add(mesh)
 }batches.clear()
}
function quad(m,a,b,c,d,col=0xffffff,u=1,v=1,off=0){
 let B=batch(m),i=B.p.length/3,color=new T.Color(col);
 for(let p of [a,b,c,d]){B.p.push(...p);B.c.push(...color)}
 B.uv.push(0,off,u,off,u,v+off,0,v+off);B.idx.push(i,i+1,i+2,i,i+2,i+3)
}
function solid(p,w,h,d,a,color,m=plain,geo=base){
 let B=batch(m),start=B.p.length/3,col=new T.Color(color),attr=geo.attributes,pt=V(),ca=cos(a),sa=sin(a);
 for(let i=0;i<attr.position.count;i++){
 pt.fromBufferAttribute(attr.position,i);
 B.p.push(p.x+pt.x*w*ca-pt.z*d*sa,p.y+pt.y*h,p.z+pt.z*d*ca+pt.x*w*sa);B.c.push(...col);B.uv.push(attr.uv.getX(i),attr.uv.getY(i))
 }
 if(geo.index)for(let i of geo.index.array)B.idx.push(i+start);else for(let i=0;i<attr.position.count;i++)B.idx.push(start+i)
}
const box=(s,x,y,w,h,d,col,m)=>solid(P(s,x,y),w,h,d,heading(s),col,m);
const ivory=0xfff4d9,slate=0x263b41,coal=0x162128,acid=0xe0ff22;
function tree(s,x,h){
 box(s,x,h*.45,.31,h*.9,.31,0x624635);
 for(let i=0;i<15;i++){let r=1+rnd()*1.25;solid(P(s+rnd()*3-1.5,x+rnd()*3-1.5,h+rnd()*2),r,r*.85,r,rnd()*4,pick([0x376346,0x517638,0x749538,0x294936]),plain,rock)}
}
function building(s,side,dist){
 let a=heading(s),p=P(s,side*dist),h=pick([5,8,8,11]),col=pick([0xffd087,0xeddaba,0xf2b290,0xf6e9d0,0x99bcbe,0xf2c074]),shutter=pick([0x326a6c,0x354956,0x605545,0x37634a]);
 function loc(x,y,z){return V(p.x+side*x*cos(a)-z*sin(a),p.y+y,p.z+z*cos(a)+side*x*sin(a))}
 function part(x,y,z,w,b,d,k,m){solid(loc(x,y,z),w,b,d,a,k,m)}
 part(3,h/2-1,0,6,h+2,8,col,wall);part(3,h,0,6.5,.28,8.5,ivory);
 for(let q of [-1,1])quad(tile,loc(3+q*3.4,h+.1,-4.3),loc(3+q*3.4,h+.1,4.3),loc(3,h+1.95,4.3),loc(3,h+1.95,-4.3),0xffffff,3,1);
 part(4,h+1,2,.54,3,.55,col);part(4,h+2.54,2,.68,.2,.65,0x904328);
 for(let y=2;y<h-1;y+=3)for(let z of [-2.55,0,2.55]){
 part(-.045,y,z,.16,1.88,1.32,ivory);part(-.15,y,z,.12,1.64,1.13,slate);part(-.22,y,z,.08,1.65,.055,ivory);part(-.23,y+.23,z,.08,.06,1.12,ivory);
 for(let q of [-1,1])part(-.12,y,z+q*.86,.14,1.68,.46,shutter);
 part(-.23,y-.94,z,.48,.14,1.53,ivory);
 if(z===0&&y>2){part(-.52,y-1,0,1.08,.15,2.6,ivory);for(let j=-5;j<=5;j++)part(-1,y-.53,j*.24,.04,.92,.04,coal);part(-1,y-.08,0,.08,.08,2.56,coal)}
 }
}
function arch(s,m){
 for(let q of [-1,1]){box(s,q*(width(s)-.1),2.25,.39,4.5,.55,coal);box(s,q*(width(s)-.1),1,.42,.3,.57,acid)}
 let w=width(s)+.35;
 box(s,0,4.22,w*2,.99,.48,coal);
 quad(m,P(s-.3,-w,3.75),P(s-.3,w,3.75),P(s-.3,w,4.68),P(s-.3,-w,4.68))
}
const glow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
function pine(s,x,h){
 box(s,x,h*.38,.25,h*.85,.25,0x4b3426);
 for(let i=0;i<4;i++){
 let r=(2.1-i*.38)*(1+.2*sin(s*7)),base=h*(.18+i*.16);
 for(let j=0;j<8;j++){
 let a=j*PI/4,b=a+PI/4;
 const pt=t=>P(s+r*cos(t),x+r*sin(t),base);
 let top=P(s,x,base+h*.4);
 quad(plain,pt(a),pt(b),top,top,snow&&i%2?0xe9f4fe:pick([0x1a4734,0x315d3f,0x345735,0x2c5940]))
 }
 }
}
function buildCourse(){
 for(let child of world.children)child.geometry.dispose();
 world.clear();seed=1321+route;
 track=courses[route];L=track.length;woods=route===1||route===2;snow=route===2;night=route===3;
 scene.fog.color.set(night?0x40386a:snow?0xcddff2:woods?0xd9d5ab:0xc7e1ed);
 sun.color.set(night?0x959aff:snow?0xf1faff:0xffebce);sky.intensity=night?1.16:1.66;sun.intensity=night?1.3:2.15;
 obstacles=[];gates=[];ramps=[];pathInit();
 sections=route?[1,2,3].map(i=>Math.round(L*i/4)):[160,310,468];
 if(eventId!==1)for(let i=0;i<18;i++){
 const z=route===0&&eventId===0?[42,105,169,237,288,365,449,520,594][i]:33+i*(eventId===2?43:60)+Math.round(5*sin(i*13+route));
 if(z&&z<L-14&&![68,132,197,265,320,401,481,554,620,688].some(s=>s>=z-5&&s<=z+2))ramps.push(z)
 }
 for(let k=32;k<L-16;k+=39)gates.push({s:k,x:(gates.length%2?1:-1)*min(width(k)-1.45,1.48)});

if(gl)for(let s=-8;s<L+35;s++){
 let e=s+1,w=width(s),v=width(e),y=ramp(s),z=ramp(e);
 if(y>z)y=0;
 quad(street,P(s,-w,y),P(s,w,y),P(e,v,z),P(e,-v,z),y||z?0x696a70:track.road,1,1/7,s/7);
 if(z>.72)box(e,0,z+.02,w*1.95,.04,.17,acid);
 if(s%36===0&&s>0)flush();
 for(let q of [-1,1]){
 let outer=q*w,far=q*v;
 quad(plain,P(s,outer,-15),P(s,outer,.03),P(s,outer+q*16,.03),P(s,outer+q*16,-15),0xc5b59e);
 quad(plain,P(s,outer,.01),P(e,far,.01),P(e,far+q*19,.01),P(s,outer+q*19,.01),snow?0xe7f4ff:woods?0x61713b:night?0x191d39:0xbdb7ab);
 if(woods){
 if(s%2===0){
 for(let j=0;j<5;j++){
 let u=q*(w+.3+rnd()*1.6),d=s+rnd()*2;
 if(!snow)quad(plain,P(d,u),P(d,u+.16),P(d+.15,u,.43*rnd()),P(d+.1,u,.27*rnd()),pick([0x759340,0xa4b34a,0x527234]));
 else solid(P(d,u),.47,.32,.74,0,0xdef2ff,plain,rock)
 }}
 const color=snow?0xe4f1ff:0x775432;
 if(s%3===0){
 let d=q*(w+1.9+rnd()*3);
 pine(s,d,5+rnd()*7);
 solid(P(s,q*(w+.85),.06),.9,.52,1.42,heading(s),snow?0xd5eafb:0x777465,plain,rock);
 box(s,outer,.48,.1,1,.1,0x57412b);
 if(s%9===0)pine(s+2,q*(w+8),10+rnd()*6)
 }
 for(let b of [.44,.84])quad(plain,P(s,outer,b),P(e,far,b),P(e,far,b+.09),P(s,outer,b+.09),snow?0xf94b29:0xffefb5);
 if(s%12===0&&q*(heading(s+7)-heading(s))<-.13){
 let board=arrows[q>0?0:1];quad(board,P(s,outer,1),P(s+3,q*width(s+3),1),P(s+3,q*width(s+3),1.8),P(s,outer,1.8),0xffffff,q>0?1:-1)
 }
 if(s%20===0)solid(P(s,q*(w+17),-1),10,8+rnd()*12,12,heading(s),color,plain,rock);
 continue
 }
 let zone=floor((s+30*q)/30),high=(zone%4===0||zone%4===1),h=high?2.4:1.08;
 const pos=(k,t,extra=0)=>P(k,q*(width(k)+extra),t);
 quad(wall,pos(s,-.25),pos(e,-.25),pos(e,h),pos(s,h),night?0x262542:high?0xf5b158:0xc6c4b9,.35,1,s);
 quad(plain,pos(s,h),pos(e,h),pos(e,h,.42),pos(s,h,.42),ivory);
 if(high&&zone%2===0){
 if(s%2===0)box(s,outer,h+.52,.06,1.05,.06,slate);
 for(let j=1;j<=4;j++)quad(plain,pos(s,h+j*.25),pos(e,h+j*.25),pos(e,h+j*.25+.027),pos(s,h+j*.25+.027),slate)
 }
 if(s%3===0){
 let turn=heading(s+7)-heading(s-3),warn=turn*q<-.2;
 quad(warn?arrows[turn>0?1:0]:s%12===0?tape:white,pos(s,.04,-.1),pos(s+3,.04,-.1),pos(s+3,.98,-.1),pos(s,.98,-.1),0xffffff,q>0?1:-1)
 }
 if(night){
 if(s%7===0){
 const ht=8+rnd()*21;
 box(s,q*(w+4.6),ht*.5,5,ht+3,7,0x1a2039);
 for(let j=3;j<ht;j+=2.25)for(let k=-1;k<2;k++)if(rnd()>.32)box(s+k*1.7,q*(w+1.85),j,.18,1,1.3,pick([0x66dfff,0xff958d,0xffc55f]),glow);
 box(s,q*(w+1.2),5,.35,5,.4,q>0?0xff378d:0x43efff,glow);
 }
 quad(glow,pos(s,.98,-.14),pos(e,.98,-.14),pos(e,1.08,-.14),pos(s,1.08,-.14),q>0?0xff378d:0x43efff);
 }else if(s%9===0){if(rnd()<.66)building(s,q,w+2+rnd()*2);else tree(s,q*(w+2.8),4+rnd()*3)}
 if(!night&&s%18===0)tree(s+3,q*(w+6),6+rnd()*3);
 if(s%4===0)quad(plain,pos(s,y+.018,-.34),pos(s,y+.018,-.2),pos(e,z+.018,-.2),pos(e,z+.018,-.34),ivory)
 }
 if(s%44===10){
 for(let j=0;j<16;j++){
 let x=(j-8)*.65,h=5.9+.04*x*x;
 quad(plain,P(s,x,h),P(s,x+.6,h+.05*x),P(s,x+.31,h-.62),P(s,x+.29,h-.62),pick([acid,0xff5936,0xf8efde,0x209fae]));
 quad(plain,P(s,x,h),P(s,x+.65,h+.052*x),P(s,x+.65,h+.052*x+.03),P(s,x,h+.03),coal)
 }}
}
for(let s of eventId===1?[]:[68,132,197,265,320,401,481,554,620,688].filter(j=>j<L-12)){
 let q=sin(s*21)>.0?1:-1,x=q*(width(s)-1.08);obstacles.push({s,x});
 for(let j=-1;j<=1;j++){box(s,x+j*.69,.55,.67,1.1,.82,j?0xfa5021:ivory);box(s,x+j*.69,.76,.68,.18,.85,coal)}
}
if(eventId===1)for(let g of gates){
 for(let q of [-1,1]){
 box(g.s,g.x+q*1.24,1.6,.105,3.2,.105,0x32f5ee,glow);
 box(g.s,g.x+q*1.24,2.7,.26,1,.16,0x2ed7dc,glow)
 }
 box(g.s,g.x,3.25,2.65,.14,.14,0x32f5ee,glow);
 box(g.s,g.x,.045,2.5,.055,.27,0x32f5ee,glow)
}
for(let s of [2,...sections,L])arch(s,s===L?finish:tape);
for(let i=0;i<14;i++)box(L,(i-6.5)*width(L)/7,.03,width(L)/7,.05,.52,i%2?ivory:coal);
flush();
scene.background?.dispose?.();scene.background=texture(16,512,(c,w,h)=>{let a=c.createLinearGradient(0,0,0,h);a.addColorStop(0,track.sky[0]);a.addColorStop(.46,track.sky[1]);a.addColorStop(1,track.sky[2]);c.fillStyle=a;c.fillRect(0,0,w,h)});
}
buildCourse();
// Cockpit moves independently of camera lean.
const cockpit=new T.Group(),wheel=new T.Group(),fork=new T.Group();cam.add(cockpit);cockpit.add(fork);fork.add(wheel);
const colors=new Map();
function material(color){if(!colors.has(color))colors.set(color,new T.MeshStandardMaterial({color,roughness:.58,metalness:.23}));return colors.get(color)}
function mesh(parent,geo,col,p){let obj=new T.Mesh(geo,material(col));obj.position.copy(p);parent.add(obj);return obj}
function rod(parent,a,b,r,col,r2=r){
 let dir=b.clone().sub(a),obj=mesh(parent,new T.CylinderGeometry(r2,r,dir.length(),12),col,a.clone().lerp(b,.5));obj.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());return obj
}
const rubber=0x16191b,silver=0xa1a9ad,gold=0xc28c42;
wheel.position.set(0,-.91,-.96);
for(let [r,t,col] of [[.354,.039,rubber],[.309,.018,coal],[.324,.004,0xe4dbbd],[.098,.008,silver]]){
 let o=mesh(wheel,new T.TorusGeometry(r,t,9,56),col,V());o.rotation.y=PI/2
}
for(let i=0;i<40;i++){
 let a=i*PI/20;rod(wheel,V(i%2?.047:-.047,0,0),V(0,.31*cos(a),.31*sin(a)),.0016,slate);
 let o=mesh(wheel,new T.BoxGeometry(.061,.014,.031),0x292c2a,V(0,.392*cos(a),.392*sin(a)));o.rotation.x=a
}
for(let q of [-1,1]){
 rod(fork,V(q*.078,-.91,-.96),V(q*.078,-.58,-.772),.032,coal);
 rod(fork,V(q*.078,-.58,-.772),V(q*.078,-.37,-.65),.023,gold);
 rod(fork,V(q*.078,-.62,-.8),V(q*.078,-.58,-.772),.036,acid);
 rod(cockpit,V(0,-.36,-.59),V(q*.37,-.302,-.524),.022,coal,.013);
 rod(cockpit,V(q*.237,-.323,-.55),V(q*.4,-.298,-.52),.024,rubber);
 rod(cockpit,V(q*.2,-.33,-.55),V(q*.32,-.319,-.63),.009,silver);
 rod(cockpit,V(q*.32,-.29,-.55),V(q*.45,-.45,-.23),.047,0x19262e,.073);
 let glove=mesh(cockpit,new T.SphereGeometry(.065,16,10),0x22282b,V(q*.324,-.29,-.535));glove.scale.set(1,.8,1.13);
 for(let j=0;j<4;j++)rod(cockpit,V(q*(.27+j*.029),-.265,-.57),V(q*(.27+j*.029),-.303,-.597),.015,0x333c41);
 rod(cockpit,V(q*.35,-.311,-.487),V(q*.36,-.325,-.458),.058,acid);
 let curve=new T.CatmullRomCurve3([V(q*.22,-.32,-.55),V(q*.175,-.29,-.79),V(-q*.08,-.38,-.89),V(-q*.075,-.66,-.83)]);
 mesh(cockpit,new T.TubeGeometry(curve,24,.004,6),rubber,V())
}
rod(cockpit,V(-.108,-.37,-.65),V(.108,-.37,-.65),.034,coal);
rod(cockpit,V(0,-.37,-.69),V(0,-.36,-.52),.038,slate);
rod(cockpit,V(0,-.42,-.62),V(0,-.65,-.25),.054,0x00958e);
rod(cockpit,V(0,-.38,-.59),V(0,-.317,-.59),.027,silver);
mesh(cockpit,new T.BoxGeometry(.092,.029,.047),rubber,V(0,-.336,-.555));
mesh(cockpit,new T.BoxGeometry(.07,.009,.003),acid,V(0,-.332,-.53));
let keys={},mode='menu',s=0,x=0,v=0,vx=0,steer=0,alt=0,vy=0,ground=true,elapsed=0,penalty=0,impact=0,bounce=0,last=0,msgTime=0,immune=0,sector=0,best=0,airtime=0;
let splits=[],pbSplits=[];
const key=()=>route+':'+eventId;
const fmt=t=>{let cs=Math.round(t*100);return floor(cs/6000)+':'+((cs%6000)/100).toFixed(2).padStart(5,'0')};
const touch=navigator.maxTouchPoints>0;
const recordText=(i,j)=>{let rec=profile.records[i+':'+j];return !rec?'—':j===2?rec.value+' pts':fmt(rec.value)};
function show(id){
 for(let name of ['play','garage','records','result'])$(name).hidden=id!==name;
 ['home','shop','log'].forEach((name,i)=>{$(name).classList.toggle('selected',['play','garage','records'][i]===id)});
 $('cash').innerHTML='<em>CR</em>'+profile.credits;
 $('rank').textContent='Level '+(1+floor(profile.runs/3))+'  /  '+profile.runs+' finishes';
 $('controls').textContent=touch?'Hold arrows to steer  /  Tap jump in the air to trick':'← → Steer  /  ↓ Brake  /  Space Jump  /  Space again Trick';
 document.querySelector('nav').hidden=id==='result';
}
function menu(){
 mode='menu';clear();s=x=v=vx=alt=vy=steer=trick=impact=bounce=style=0;
 $('hud').hidden=true;$('screen').hidden=$('audio').hidden=false;
 show('play');bike=bikes[profile.equipped];view=profile.equipped;
 material(acid).color.set(bike.color);
 let record=profile.records[key()];best=record?.value||0;pbSplits=record?.splits||[];
 $('badge').textContent='Downhill series  /  0'+(route+1);
 $('options').innerHTML=[[track.name,track.locale+' · '+L+' m · '+track.surface],[events[eventId],'Event 0'+(eventId+1)+' / 03']].map(([name,label],i)=>'<div class="picker"><button aria-label="Previous '+(i?'event':'course')+'" data-swap="'+i+'" data-dir="-1">‹</button><div><small>'+label+'</small><strong>'+name+'</strong></div><button aria-label="Next '+(i?'event':'course')+'" data-swap="'+i+'" data-dir="1">›</button></div>').join('');
 $('brief').innerHTML=[ 'Beat '+track.gold+'s for gold. Avoid the striped barriers.', 'Ride through '+gates.length+' blue gates. Miss one and add 3s.', 'Jump, then tap jump again to trick. Land cleanly to score.'][eventId]+'<br><span class="gold">Best &nbsp; '+recordText(route,eventId)+'</span>';
 $('bike').textContent=bike.name+'  /  Garage';
}
$('options').onclick=e=>{
 let b=e.target.closest('button');if(!b)return;
 let dir=+b.dataset.dir;
 if(b.dataset.swap==='0')profile.map=route=(route+4+dir)%4;
 else profile.event=eventId=(eventId+3+dir)%3;
 save();buildCourse();menu()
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
 $('records').innerHTML='<h2>Race <em>log</em></h2><small>Time trial &nbsp; / &nbsp; Slalom &nbsp; / &nbsp; Freestyle</small>'+courses.map((c,i)=>'<div class="row"><div>'+c.name+'<small>'+c.locale+'</small></div><span>'+[0,1,2].map(j=>recordText(i,j)).join(' · ')+'</span></div>').join('')+'<button class="primary" id="done">Back to ride</button>';
 $('done').onclick=menu
};
$('home').onclick=$('back').onclick=$('quit').onclick=menu;
$('start').onclick=()=>ride();
menu();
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
function notice(text,t=1){$('msg').textContent=text;msgTime=t}
function clear(){keys={};document.querySelectorAll('.on').forEach(b=>b.classList.remove('on'))}
function ride(reset=true){
 audio();clear();
 if(reset){splits=[];points=trick=clean=combo=flight=style=gateCount=0;s=x=vx=steer=alt=vy=elapsed=penalty=impact=immune=bounce=sector=airtime=0;v=7;ground=true;notice('GO',.62);hit(760,.18)}
 mode='race';$('screen').hidden=$('audio').hidden=true;$('hud').hidden=false
}
function overlay(end){
 mode=end?'end':'paused';clear();$('screen').hidden=$('audio').hidden=false;$('hud').hidden=true;
 let total=elapsed+penalty,score=eventId===2?points:total,record=!profile.records[key()]||(eventId===2?score>best:score<best);
 let goal=track.gold+(eventId===1?6:0);
 let medal=eventId===2?(score>=3000?2:score>=1500?1:0):total<goal?2:total<goal+10?1:0;
 let payment=100+medal*65+(!penalty?50:0)+(record?40:0);
 if(end){
 if(record){best=score;pbSplits=splits.slice();profile.records[key()]={value:best,splits:pbSplits}}
 profile.runs++;profile.credits+=payment;save();hit(1140,.6)
 }
 show('result');
 $('course').textContent=track.name+' / '+events[eventId]+(end&&record?' / New best':'');
 $('heading').innerHTML=end?'<em>'+['BRONZE','SILVER','GOLD'][medal]+'</em>':'PAUSED';
 $('desc').innerHTML=(eventId===2?points+' pts · '+clean+' tricks':fmt(total)+' · +'+penalty+'s penalties')+' · '+floor(s)+' m<br>'+(eventId===1?gateCount+'/'+gates.length+' gates · ':'')+'Air time '+airtime.toFixed(1)+'s · Best '+recordText(route,eventId)+(end?'<br><b class="gold">+'+payment+' CR</b>':'');
 $('go').textContent=end?'Race again ↻':'Resume ▶';$('again').hidden=end
}
$('go').onclick=()=>ride(mode!=='paused');$('again').onclick=$('reset').onclick=()=>ride();$('pause').onclick=()=>overlay(false);
function jump(){if(mode==='race'&&ground){ground=false;vy=bike.lift;hit(240,.09)}else if(mode==='race'&&!ground&&!style&&alt>.14){style=keys.left?-1:1;trick=.52;hit(500,.14)}}
for(let b of document.querySelectorAll('[data-key]')){
 let k=b.dataset.key;
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys[k]=true;b.classList.add('on');if(k==='jump')jump()};
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>{keys[k]=false;b.classList.remove('on')}
}
const mapping={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowDown:'brake',KeyS:'brake'};
addEventListener('keydown',e=>{
 if(e.repeat)return;if(mode==='menu'&&(!$('play').hidden?e.target?.tagName==='BUTTON':true))return;
 let k=e.code;if(k==='Space'||k==='Enter')e.preventDefault();
 if(k==='Escape'||k==='KeyP'){if(mode==='race')overlay(false);else if(mode==='paused')ride(false);return}
 if(k==='KeyR')ride();else if(mode!=='race'&&(k==='Enter'||k==='Space'))ride(mode!=='paused');
 else if(k==='Space')jump();else if(mapping[k])keys[mapping[k]]=true
});
addEventListener('keyup',e=>keys[mapping[e.code]]=false);addEventListener('blur',()=>{if(mode==='race')overlay(false)});
function crash(){
 if(immune>0)return;immune=.86;impact=1;combo=0;penalty+=2;v*=.56;hit(90,.25);notice(eventId===2?'COMBO LOST':'+2s   CONTACT')
}
function physics(dt){
 trick=max(0,trick-dt);elapsed+=dt;immune-=dt;impact*=exp(-dt*5);bounce*=exp(-dt*10);msgTime-=dt;
 let input=+!!keys.right- +!!keys.left,curve=(heading(s+2)-heading(s-2))/4;
 steer+=(input-steer)*(1-exp(-dt*10));
 v=clamp(v+(3.9-.0067*(26/bike.speed)**2*v*v-abs(steer)*1.4-(keys.brake&&ground?bike.brakes*track.grip:0)-4*(elevation(s+1)-elevation(s)))*dt,4,bike.speed);
 vx+=((steer*min(v*.57,10)-vx)*(ground?6*track.grip*bike.grip:1.8)-curve*v*v*.85)*dt;
 x+=vx*dt;
 let old=s;s+=v*dt;
 if(s>=L){s=L;overlay(true);return}
 let edge=width(s)-.43;
 if(abs(x)>edge){let q=Math.sign(x);x=q*(edge-.09);vx=-q*3.6;crash()}
 if(ground&&ramp(old)>ramp(s)+.3){ground=false;vy=v*.17+1.6;hit(200,.08)}
 if(!ground){
 flight+=dt;airtime+=dt;vy-=12*dt;alt+=vy*dt;
 if(alt<=ramp(s)){if(style){
 if(trick>.085){crash();notice('LATE TRICK',.8)}
 else{clean++;combo=min(combo+1,5);let gain=(150+floor(flight*10)*10)*combo;points+=gain;notice('WHIP  ×'+combo+'   +'+gain,.8)}
 }
 if(eventId===2)points+=floor(flight*25);
 flight=style=trick=0;
 ground=true;bounce=clamp(-vy*.022,0,.2);alt=ramp(s);hit(80,.09)}
 }else alt=ramp(s);
 for(let ob of obstacles)if(old<ob.s&&s>=ob.s&&abs(x-ob.x)<1.24){
 if(alt<1.05)crash();else notice('CLEAN HOP',.65)
 }
 if(eventId===1)for(let g of gates)if(old<g.s&&s>=g.s){
 if(abs(x-g.x)<1.24){gateCount++;hit(940,.18);notice('GATE  '+gateCount,.6)}
 else {penalty+=3;notice('MISSED   +3s',.72);hit(110,.2)}
 }
 if(s>=sections[sector]&&eventId!==2){let total=elapsed+penalty,diff=total-pbSplits[sector];splits.push(total);sector++;notice('SPLIT '+sector+'   '+(Number.isFinite(diff)?(diff>0?'+':'')+diff.toFixed(2)+'s':fmt(total)),1.5);hit(840,.15)}
}
function render(t){
 let dt=min((t-last)/1000,.18);last=t;
 if(mode==='race'){
 while(dt>0&&mode==='race'){let step=min(dt,1/100);physics(step);dt-=step}
 $('objective').textContent=eventId===2?points+' PTS · ×'+max(1,combo):eventId===1?gateCount+' / '+gates.length+' GATES':'SPLIT '+min(sector+1,4)+' / 4';
 $('jump').textContent=ground?'JUMP':style?'WHIP':'TRICK';
 $('clock').innerHTML=fmt(elapsed+penalty)+'<small>'+Math.ceil(L-s)+' M LEFT</small>';
 $('speed').innerHTML=Math.round(v*3.6)+'<small>KM/H</small>';
 $('bar').style.width=s/L*100+'%';
 if(msgTime<=0){
 let next=obstacles.find(o=>o.s>s&&o.s-s<max(10,v*1.25));
 let aimGate=eventId===1&&gates.find(g=>g.s>s&&g.s-s<max(14,v*1.13));
 $('msg').textContent=aimGate&&abs(aimGate.x-x)>1.18?(aimGate.x>x?'GATE  ❯':'❮  GATE'):next?(next.x>0?'❮ KEEP LEFT':'KEEP RIGHT ❯'):'';
 }
 }
 if(gain){gain.gain.value=mode==='race'&&!muted?.021+v*.004:0;filter.frequency.value=250+v*32+(keys.brake?900:0)}
 let idle=mode==='menu',a=heading(s),bend=heading(s+8)-a,shake=mode==='race'?sin(s*5)*.009+impact*.04*sin(s*9):0;
 cam.position.copy(P(s,x,1.55+alt-bounce+shake));
 cam.rotation.order='YXZ';cam.rotation.y=-a-bend*.34-steer*.068-(idle?.065*sin(t*.00055):0);
 const whip=style*sin(trick/.52*PI);cam.rotation.x=-.255+(keys.brake&&ground?-.045:0)+clamp(vy*.017,-.13,.14)+ramp(s)*.11+shake;
 cam.rotation.z=clamp(-steer*.19-bend*.31,-.39,.39)+shake*.45;
 cockpit.position.set(-steer*.025,-.115+shake+bounce*.28,-.055);
 cockpit.rotation.y=-steer*.18+whip*.38;cockpit.rotation.z=steer*.11+whip*.46;wheel.rotation.x=-s/.392;fork.position.y=bounce*.5;
 let aim=P(s+15);sun.target.position.copy(aim);sun.position.copy(aim).add(V(29,47,-19));
 renderer.render(scene,cam);weather(t);requestAnimationFrame(render)
}
requestAnimationFrame(render)
function paint(){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,F=h*.5/Math.tan(cam.fov*PI/360),a=-cam.rotation.y,ca=cos(a),sa=sin(a);
 const bg=ctx.createLinearGradient(0,0,0,h*.6);bg.addColorStop(0,track.sky[0]);bg.addColorStop(1,track.sky[1]);ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 ctx.save();ctx.translate(w/2,h/2);ctx.rotate(cam.rotation.z);ctx.translate(0,F*cam.rotation.x);
 if(woods){
 for(let layer=0;layer<3;layer++){
 const offset=-a*(40+layer*27);
 const crest=i=>-h*(.18-.11*layer+.105*sin(i*.23+layer*3)+.04*cos(i*.61)+.012*sin(i*18));
 for(let i=-60;i<60;i++){
 const xx=i*w/38+offset,ww=w/38+1;
 let top=crest(i),bottom=crest(i+1);
 poly((snow?['#a4bfd1','#789bb3','#58778b']:['#c6c5a2','#879b88','#517169'])[layer],[xx,top],[xx+ww,bottom],[xx+ww,h],[xx,h]);
 poly('#15274729',[xx,top],[xx+ww,bottom],[xx+ww*2,top+h*.42]);
 if(snow&&layer<2)poly('#f3faff',[xx,top],[xx+ww,bottom],[xx+ww,bottom+h*.035],[xx+ww*.38,top+h*(.055+.03*sin(i*151))],[xx,top+h*.035])
 }
 }
}
function project(k,u,y){
 let p=P(k,u,y).sub(cam.position),z=max(.22,p.x*sa-p.z*ca),scale=F/z;
 return [(p.x*ca+p.z*sa)*scale,-p.y*scale,scale]
 }
 function poly(color,...points){ctx.fillStyle=color;ctx.beginPath();for(let p of points)ctx.lineTo(p[0],p[1]);ctx.closePath();ctx.fill()}
 function line(col,r,...pts){ctx.lineWidth=r;ctx.strokeStyle=col;ctx.beginPath();for(let p of pts)ctx.lineTo(p[0],p[1]);ctx.stroke()}
 for(let k=floor(s)+65;k>=floor(s);k--){
 let e=k+1,l=width(k),r=width(e),y=ramp(k),z=ramp(e);if(y>z)y=0;
 const A=(q,b=0,d=0)=>project(k,q*(l+d),b),B=(q,b=0,d=0)=>project(e,q*(r+d),b);
 
 for(let q of [-1,1]){
 if(woods){
 let p=A(q,0,3.6+1.3*sin(k*32)),scale=p[2],tx=p[0],ty=p[1];
 poly(snow?'#d3e1ee':'#527148',A(q,0,0),B(q,0,0),B(q,0,24),A(q,0,24));
 if(k%2===0){
 let top=A(q,0,1.16),size=top[2]*(.55+.24*cos(k*51));
 poly(snow?'#f3faff':'#716046',[top[0]-size,top[1]],[top[0]-.6*size,top[1]-.8*size],[top[0]+size*.2,top[1]-size],[top[0]+size,top[1]]);
 poly(snow?'#b0c7d5':'#443e31',[top[0]-size,top[1]],[top[0]+size*.2,top[1]-size],[top[0]+size*.5,top[1]])
}
if((k+q)%3===0){
 line('#422e27',scale*.24,p,[tx,ty-scale*6]);
 for(let j=0;j<8;j++){
 let r=(1.85-j*.19)*scale*(1+.24*sin(k*67)),yy=ty-(j*(.85+.27*sin(k*51))+1)*scale;
let peak=[tx,yy-2.6*scale];
 let tips=[];
for(let b=0;b<=12;b++)tips.push([tx+r*(b/6-1),yy+scale*(.21*sin(b*62+j*21)+.12*cos(b*j))]);
poly(j%2?'#1f5142':'#163d33',...tips,peak);
poly('#061b2759',...tips.slice(6),peak);
if(snow)poly(j%2?'#deedf5':'#f3fcff',...tips.map(([a,b])=>[a*.88+tx*.12,b-.24*scale]),peak)
 }
 }
 }else if((k+q*2)%7===0){
 let hh=(night?14:6)+abs(sin(k))*6;
 const windowPoint=(u,b)=>project(k+u,q*(l+2),b);
 poly(night?'#1b1b37':['#dfab79','#e5c59f','#fae2c7','#9fbab5'][abs(k)%4],windowPoint(-4,-1),windowPoint(-4,hh),windowPoint(4,hh),windowPoint(4,-1));
 poly('#bb5434',windowPoint(-4,hh),windowPoint(4,hh),windowPoint(4,hh+1),windowPoint(-4,hh+1));
 for(let j=-3;j<4;j+=2.6)for(let b=2;b<hh-1;b+=3){
 poly(night?(sin(j+b+k)>.2?'#74ebff':'#94529f'):'#284451',windowPoint(j,b),windowPoint(j+1.3,b),windowPoint(j+1.3,b+1.8),windowPoint(j,b+1.8));
 line(night?'#383858':'#ebd9b6',1,windowPoint(j+.65,b),windowPoint(j+.65,b+1.8))
 }
 }
 if(!night&&!woods&&(k+q*3)%11===0){
 let p=A(q,4,1.4);line('#604537',p[2]*.3,A(q,0,1.4),p);
 for(let i=0;i<16;i++){ctx.fillStyle=['#315b38','#49743d','#659047','#84a749'][i%4];ctx.beginPath();ctx.arc(p[0]+sin(i*11)*p[2]*1.4,p[1]+cos(i*5)*p[2]*1.2,p[2]*(1+.34*sin(i)),0,2*PI);ctx.fill()}
 }
 }
 let a1=A(-1,y),a2=A(1,y),b1=B(-1,z),b2=B(1,z);
 poly(y||z?'#48535b':night?'#30334b':snow?'#c2d6e5':woods?'#a4754e':k%2?'#c6bfb1':'#c3bcae',a1,a2,b2,b1);
 line(woods?'#47392230':night?'#b5b8f735':'#a39b8c',1,a1,a2);
 if(k>s&&k<s+28){
 for(let j=0;j<18;j++){
 let f=Math.sin(k*41+j*885)*l*.94,d=project(k+.5+.46*cos(k*42+j*31),f,y);
 ctx.fillStyle=j%3?'#17232729':'#fff9ed61';
 ctx.fillRect(d[0],d[1],max(.7,.038*d[2]),max(.65,.007*d[2]))
 }
 if(woods){
 for(let j of [-1,1]){
 let off=t=>j*.67+.32*sin(t*.15);
 poly(snow?'#8da6bb4f':'#40240f3b',project(k,off(k),y),project(k,off(k)+.21,y),project(e,off(e)+.21,z),project(e,off(e),z));
 }
 if(k%6===0)poly('#132f3e25',a1,project(k+.1,l*.7,y),project(e,l*.35,z),b1)
 }
}
poly('#38302225',a1,A(-1,y,-1.3),B(-1,z,-1.3),b1);
 for(let q of [-1,1]){
 if(woods){
 if(k%3===0)line('#40291b',a1[2]*.085,A(q),A(q,.96));
 for(let lev of [.42,.82])line(snow?'#ed4123':'#fdefb8',b1[2]*.082,A(q,lev),B(q,lev));
 continue
 }
 let high=floor((k+30*q)/30)%4,ht=high===0||high===1?2.4:1.08;
 poly(night?'#26223a':q===1?'#ecad59':'#b07944',A(q),A(q,ht),B(q,ht),B(q));
 line(night?(q===1?'#ff3bc4':'#34fffe'):'#fff1d0',max(1,b1[2]*.052),A(q,ht),B(q,ht));
 poly(!night&&floor(k/3)%4?'#f3f1e8':'#172733',A(q),A(q,.98),B(q,.98),B(q));
 let turn=heading(k+7)-heading(k-3);
 if(turn*q<-.2){
 poly('#212d32',A(q),A(q,1),B(q,1),B(q));
 line('#edff38',max(1,b1[2]*.13),A(q,.9),project(k+.72,q*width(k+.72),.5),A(q,.1))
 }else line('#2b535e',max(1,b1[2]*.07),A(q,.35),B(q,.76));
 if(k%4===0)poly('#fffce9',A(q,y,-.32),B(q,z,-.32),B(q,z,-.16),A(q,y,-.16));
 }
 if(z>.72)line('#e9fb33',b1[2]*.12,b1,b2);
 if(k%44===10){
 line('#29251c',1,A(-1,5),A(1,5));
 for(let j=-5;j<5;j++)poly(['#ff5636','#eeff33','#fff9ee'][abs(j)%3],project(k,j*.68,5),project(k,j*.68+.61,5),project(k,j*.68+.3,4.35))
 }
 for(let ob of obstacles)if(k===ob.s&&k>s){
 for(let j=-1;j<=1;j++){let f=ob.x+j*.7;poly(j?'#fc5318':'#fff',project(k,f-.35,0),project(k,f+.35,0),project(k,f+.35,1.1),project(k,f-.35,1.1));line('#232930',a1[2]*.18,project(k,f-.35,.76),project(k,f+.35,.76))}
 }
 if(eventId===1&&k>s)for(let gate of gates)if(k===gate.s){
 let l=gate.x-1.24,r=gate.x+1.24;
 line('#18f6f7',max(2,a1[2]*.14),project(k,l,0),project(k,l,3.2),project(k,r,3.2),project(k,r,0));
 poly('#18f6f724',project(k,l,0),project(k,l,3.2),project(k,r,3.2),project(k,r,0))
 }
 if([2,...sections,L].includes(k)&&k>s){
 for(let q of [-1,1])line('#1c242b',a1[2]*.32,A(q),A(q,4.7));
 line('#1c242b',a1[2],A(-1,4.2),A(1,4.2));
 let p=project(k,0,4.2);ctx.fillStyle='#ecff33';ctx.textAlign='center';ctx.font='italic 1000 '+p[2]*.73+'px Arial';ctx.fillText(k===L?'FINISH':'/// FALL LINE ///',p[0],p[1]+p[2]*.26);
 }
 if(k>s+39)poly(night?'#23203b33':'#c5dfeb33',A(-1,-.1,15),A(-1,14,15),A(1,14,15),A(1,-.1,15));
 }
 ctx.restore();ctx.save();ctx.translate(w/2,h*.89+bounce*h*.26);ctx.scale(min(w,h*1.16)/950,min(w,h*1.16)/950);ctx.rotate(.1*steer+.55*style*sin(PI*trick/.52));
 ctx.lineCap='round';ctx.save();ctx.rotate(steer*.23);
 ctx.fillStyle='#141a1d';ctx.beginPath();ctx.ellipse(0,-40,34,180,0,0,PI*2);ctx.fill();
 for(let i=0;i<24;i++){let y=-211+(i*12+s*150%12);line('#313637',6,[-18,y],[0,y+6],[18,y])}ctx.restore();
 for(let q of [-1,1]){
 line('#172029',38,[q*62,90],[q*50,-54]);line('#d79844',22,[q*54,10],[q*50,-48]);
 line('#111a20',6,[q*232,14],[q*160,-81],[-q*56,-96],[-q*66,55]);
 line('#1e262b',34,[0,34],[q*320,-10]);line('#657279',4,[0,24],[q*290,-16]);
 line('#171d22',100,[q*480,167],[q*320,-6]);line(bike.color,96,[q*352,32],[q*351,30]);line('#20262a',99,[q*310,-6],[q*338,5]);
 for(let j=0;j<4;j++)line('#343e46',17,[q*(278+j*21),-28],[q*(285+j*21),-50])
 }
 line('#243039',50,[0,32],[0,147]);line(bike.color,8,[-32,31],[32,31]);ctx.restore()
}
function weather(t){
 const ctx=$('fx').getContext('2d'),w=innerWidth,h=innerHeight;
 if(ctx.canvas.width!==w||ctx.canvas.height!==h){ctx.canvas.width=w;ctx.canvas.height=h}
 ctx.clearRect(0,0,w,h);
 if(mode==='paused')return;
 if(snow||night){
 ctx.fillStyle=snow?'#fff9':'#bddfff6b';
 for(let i=0;i<(night?150:100);i++){
 let y=((t*(night?.8:.09)*(1+i%4*.22)+i*97)%h);
 let x=(w*3+sin(13*i)*w+sin(t*.0008+i)*13-y*(night?.16:.07))%w;
 ctx.fillRect(x,y,snow?1+i%3:1,snow?1+i%3:12)
 }}
 if(impact>.1){ctx.fillStyle='rgba(245,68,26,'+impact*.22+')';ctx.fillRect(0,0,w,h)}
 if(mode==='race'&&v>18){
 ctx.lineWidth=1.2;ctx.strokeStyle='rgba(255,255,255,'+min(.27,(v-18)*.022)+')';
 for(let i=0;i<32;i++){
 let a=i*2.4,r=.38+((i+t*.006)%3)*.12;
 ctx.beginPath();ctx.moveTo(w*(.5+r*cos(a)),h*(.5+r*sin(a)));ctx.lineTo(w*(.5+(r+.09)*cos(a)),h*(.5+(r+.09)*sin(a)));ctx.stroke()
 }}
}
