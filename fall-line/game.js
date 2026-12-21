import * as T from 'three';
const $=id=>document.getElementById(id), V=(...args)=>new T.Vector3(...args),{sin,cos,abs,PI,max,min,floor,exp}=Math,clamp=(x,a,b)=>max(a,min(b,x));
let seed=735;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const pick=a=>a[floor(rnd()*a.length)];
const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{antialias:true});
const renderer=gl?new T.WebGLRenderer({canvas,context:gl}):{domElement:canvas,shadowMap:{},setPixelRatio(){},setSize(w,h){canvas.width=w;canvas.height=h},render:paint};
document.body.prepend(renderer.domElement);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(82,1,.025,750);
scene.add(cam);scene.background=new T.Color(0xbce4fa);scene.fog=new T.FogExp2(0xc7e1ed,.009);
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
const L=640,step=.5,path=[];
function heading(s){return .60*sin(s*.049)+.32*sin(s*.092)+.32*sin(s*.024)}
function elevation(s){return -.161*s+1.5*sin(s*.047)+.38*sin(s*.17)}
let X=0,Z=0;
for(let i=-40;i<=1500;i++){let s=i*step,a=heading(s);path.push([X,Z]);X+=step*sin(a);Z-=step*cos(a)}
function P(s,x=0,y=0){let j=s/step+40,i=floor(j),t=j-i,[u,v]=path[i],[r,k]=path[i+1],a=heading(s);return V(u+(r-u)*t+cos(a)*x,elevation(s)+y,v+(k-v)*t+sin(a)*x)}
const width=s=>3.55+.63*sin(s*.074)+.31*sin(s*.152);
const ramps=[42,105,169,237,288,365,449,520,594];
function ramp(s){for(let i of ramps)if(s>=i-5&&s<=i)return (s-i+5)*.155;return 0}
const base=new T.BoxGeometry(),rock=new T.DodecahedronGeometry(1,0);
let batches=new Map();
function batch(m){if(!batches.has(m))batches.set(m,{p:[],uv:[],c:[],idx:[]});return batches.get(m)}
function flush(){
 for(let [m,b] of batches){
 let geo=new T.BufferGeometry();
 for(let [k,arr,n] of [['position',b.p,3],['uv',b.uv,2],['color',b.c,3]])geo.setAttribute(k,new T.Float32BufferAttribute(arr,n));
 geo.setIndex(b.idx);geo.computeVertexNormals();let mesh=new T.Mesh(geo,m);mesh.castShadow=m!==street;mesh.receiveShadow=true;scene.add(mesh)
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
const obstacles=[];
if(gl)for(let s=-8;s<680;s++){
 let e=s+1,w=width(s),v=width(e),y=ramp(s),z=ramp(e);
 if(y>z)y=0;
 quad(street,P(s,-w,y),P(s,w,y),P(e,v,z),P(e,-v,z),y||z?0x696a70:0xffffff,1,1/7,s/7);
 if(z>.72)box(e,0,z+.02,w*1.95,.04,.17,acid);
 if(s%36===0&&s>0)flush();
 for(let q of [-1,1]){
 let outer=q*w,far=q*v;
 quad(plain,P(s,outer,-15),P(s,outer,.03),P(s,outer+q*16,.03),P(s,outer+q*16,-15),0xc5b59e);
 quad(plain,P(s,outer,.01),P(e,far,.01),P(e,far+q*19,.01),P(s,outer+q*19,.01),0xbdb7ab);
 let zone=floor((s+30*q)/30),high=(zone%4===0||zone%4===1),h=high?2.4:1.08;
 const pos=(k,t,extra=0)=>P(k,q*(width(k)+extra),t);
 quad(wall,pos(s,-.25),pos(e,-.25),pos(e,h),pos(s,h),high?0xf5b158:0xc6c4b9,.35,1,s);
 quad(plain,pos(s,h),pos(e,h),pos(e,h,.42),pos(s,h,.42),ivory);
 if(high&&zone%2===0){
 if(s%2===0)box(s,outer,h+.52,.06,1.05,.06,slate);
 for(let j=1;j<=4;j++)quad(plain,pos(s,h+j*.25),pos(e,h+j*.25),pos(e,h+j*.25+.027),pos(s,h+j*.25+.027),slate)
 }
 if(s%3===0){
 let turn=heading(s+7)-heading(s-3),warn=turn*q<-.2;
 quad(warn?arrows[turn>0?1:0]:s%12===0?tape:white,pos(s,.04,-.1),pos(s+3,.04,-.1),pos(s+3,.98,-.1),pos(s,.98,-.1),0xffffff,q>0?1:-1)
 }
 if(s%9===0){if(rnd()<.66)building(s,q,w+2+rnd()*2);else tree(s,q*(w+2.8),4+rnd()*3)}
 if(s%18===0)tree(s+3,q*(w+6),6+rnd()*3);
 if(s%4===0)quad(plain,pos(s,y+.018,-.34),pos(s,y+.018,-.2),pos(e,z+.018,-.2),pos(e,z+.018,-.34),ivory)
 }
 if(s%44===10){
 for(let j=0;j<16;j++){
 let x=(j-8)*.65,h=5.9+.04*x*x;
 quad(plain,P(s,x,h),P(s,x+.6,h+.05*x),P(s,x+.31,h-.62),P(s,x+.29,h-.62),pick([acid,0xff5936,0xf8efde,0x209fae]));
 quad(plain,P(s,x,h),P(s,x+.65,h+.052*x),P(s,x+.65,h+.052*x+.03),P(s,x,h+.03),coal)
 }}
}
for(let s of [68,132,197,265,320,401,481,554,620]){
 let q=sin(s*21)>.0?1:-1,x=q*(width(s)-1.08);obstacles.push({s,x});
 for(let j=-1;j<=1;j++){box(s,x+j*.69,.55,.67,1.1,.82,j?0xfa5021:ivory);box(s,x+j*.69,.76,.68,.18,.85,coal)}
}
for(let s of [2,160,320-10,480-12,L])arch(s,s===L?finish:tape);
for(let i=0;i<14;i++)box(L,(i-6.5)*width(L)/7,.03,width(L)/7,.05,.52,i%2?ivory:coal);
flush();
scene.background=texture(16,512,(c,w,h)=>{let a=c.createLinearGradient(0,0,0,h);a.addColorStop(0,'#469cdc');a.addColorStop(.46,'#e3f3ff');a.addColorStop(1,'#76b3c6');c.fillStyle=a;c.fillRect(0,0,w,h)});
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
try{best=+localStorage.altoPB||0;pbSplits=JSON.parse(localStorage.altoSplits||'[]')}catch{}
const fmt=t=>Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0');
const touch=navigator.maxTouchPoints>0;
if(touch)$('controls').textContent='Hold ❮ or ❯ to steer. Brake before bends. Jump striped barriers.';
function brief(){return '640 m &nbsp; / &nbsp; 104 m descent &nbsp; / &nbsp; Time trial<br>'+(best?'Personal best &nbsp; '+fmt(best):'Gold under 36s &nbsp; · &nbsp; Silver under 45s')}
$('desc').innerHTML=brief();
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
 if(reset){splits=[];s=x=vx=steer=alt=vy=elapsed=penalty=impact=immune=bounce=sector=airtime=0;v=7;ground=true;notice('GO',.62);hit(760,.18)}
 mode='race';$('screen').hidden=$('audio').hidden=true;$('hud').hidden=false
}
function overlay(end){
 mode=end?'end':'paused';clear();$('screen').hidden=$('audio').hidden=false;$('hud').hidden=true;
 let total=elapsed+penalty,record=!best||total<best;
 if(end){if(record){best=total;pbSplits=splits.slice();try{localStorage.altoPB=best;localStorage.altoSplits=JSON.stringify(pbSplits)}catch{}}hit(1140,.6)}
 $('course').textContent=end?(total<36?'GOLD':total<45?'SILVER':'BRONZE')+'  /  '+(record?'NEW BEST':'PORTO ALTO'):'PORTO ALTO';
 $('heading').innerHTML=end?'FIN<em>ISH</em>':'PAU<em>SE</em>';
 $('desc').innerHTML=fmt(total)+' &nbsp; / &nbsp; '+floor(s)+' m &nbsp; / &nbsp; +'+penalty+'s penalties<br>'+ (end?'Best '+fmt(best)+' &nbsp; · &nbsp; Air time '+airtime.toFixed(1)+'s':'Ride the ramps. Jump or steer around barriers.');
 $('go').textContent=end?'RACE AGAIN ↻':'RESUME ▶';$('again').hidden=end
}
$('go').onclick=()=>ride(mode!=='paused');$('again').onclick=$('reset').onclick=()=>ride();$('pause').onclick=()=>overlay(false);
function jump(){if(mode==='race'&&ground){ground=false;vy=5.7;hit(240,.09)}}
for(let b of document.querySelectorAll('[data-key]')){
 let k=b.dataset.key;
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys[k]=true;b.classList.add('on');if(k==='jump')jump()};
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>{keys[k]=false;b.classList.remove('on')}
}
const mapping={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowDown:'brake',KeyS:'brake'};
addEventListener('keydown',e=>{
 if(e.repeat)return;
 let k=e.code;if(k==='Space')e.preventDefault();
 if(k==='Escape'||k==='KeyP'){if(mode==='race')overlay(false);else if(mode==='paused')ride(false);return}
 if(k==='KeyR')ride();else if(mode!=='race'&&(k==='Enter'||k==='Space'))ride(mode!=='paused');
 else if(k==='Space')jump();else if(mapping[k])keys[mapping[k]]=true
});
addEventListener('keyup',e=>keys[mapping[e.code]]=false);addEventListener('blur',()=>{if(mode==='race')overlay(false)});
function crash(){
 if(immune>0)return;immune=.86;impact=1;penalty+=2;v*=.56;hit(90,.25);notice('+2s   CONTACT')
}
function physics(dt){
 elapsed+=dt;immune-=dt;impact*=exp(-dt*5);bounce*=exp(-dt*10);msgTime-=dt;
 let input=+!!keys.right- +!!keys.left,curve=(heading(s+2)-heading(s-2))/4;
 steer+=(input-steer)*(1-exp(-dt*10));
 v=clamp(v+(3.9-.0067*v*v-abs(steer)*1.4-(keys.brake?14:0)-4*(elevation(s+1)-elevation(s)))*dt,4,26);
 vx+=((steer*min(v*.57,10)-vx)*(ground?6:2)-curve*v*v*.85)*dt;
 x+=vx*dt;
 let old=s;s+=v*dt;
 if(s>=L){s=L;overlay(true);return}
 let edge=width(s)-.43;
 if(abs(x)>edge){let q=Math.sign(x);x=q*(edge-.09);vx=-q*3.6;crash()}
 if(ground&&ramp(old)>ramp(s)+.3){ground=false;vy=v*.17+1.6;hit(200,.08)}
 if(!ground){
 airtime+=dt;vy-=12*dt;alt+=vy*dt;
 if(alt<=ramp(s)){ground=true;bounce=clamp(-vy*.022,0,.2);alt=ramp(s);hit(80,.09)}
 }else alt=ramp(s);
 for(let ob of obstacles)if(old<ob.s&&s>=ob.s&&abs(x-ob.x)<1.24){
 if(alt<1.05)crash();else notice('CLEAN HOP',.65)
 }
 if(s>=[160,310,468][sector]){let total=elapsed+penalty,diff=total-pbSplits[sector];splits.push(total);sector++;notice('SPLIT '+sector+'   '+(Number.isFinite(diff)?(diff>0?'+':'')+diff.toFixed(2)+'s':fmt(total)),1.5);hit(840,.15)}
}
function render(t){
 let dt=min((t-last)/1000,.18);last=t;
 if(mode==='race'){
 while(dt>0&&mode==='race'){let step=min(dt,1/100);physics(step);dt-=step}
 $('clock').innerHTML=fmt(elapsed+penalty)+'<small>'+Math.ceil(L-s)+' M LEFT</small>';
 $('speed').innerHTML=Math.round(v*3.6)+'<small>KM/H</small>';
 $('bar').style.width=s/L*100+'%';
 if(msgTime<=0){
 let next=obstacles.find(o=>o.s>s&&o.s-s<max(10,v*1.25));
 $('msg').textContent=next?(next.x>0?'❮ KEEP LEFT':'KEEP RIGHT ❯'):'';
 }
 }
 if(gain){gain.gain.value=mode==='race'&&!muted?.021+v*.004:0;filter.frequency.value=250+v*32+(keys.brake?900:0)}
 let idle=mode==='menu',a=heading(s),bend=heading(s+8)-a,shake=mode==='race'?sin(s*5)*.009+impact*.04*sin(s*9):0;
 cam.position.copy(P(s,x,1.55+alt-bounce+shake));
 cam.rotation.order='YXZ';cam.rotation.y=-a-bend*.34-steer*.068-(idle?.065*sin(t*.00055):0);
 cam.rotation.x=-.255+clamp(vy*.017,-.13,.14)+ramp(s)*.11+shake;
 cam.rotation.z=clamp(-steer*.19-bend*.31,-.39,.39)+shake*.45;
 cockpit.position.set(-steer*.025,-.115+shake+bounce*.28,-.055);
 cockpit.rotation.y=-steer*.18;cockpit.rotation.z=steer*.11;wheel.rotation.x=-s/.392;fork.position.y=bounce*.5;
 let aim=P(s+15);sun.target.position.copy(aim);sun.position.copy(aim).add(V(29,47,-19));
 renderer.render(scene,cam);requestAnimationFrame(render)
}
requestAnimationFrame(render)
function paint(){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,F=h*.5/Math.tan(cam.fov*PI/360),a=-cam.rotation.y,ca=cos(a),sa=sin(a);
 const bg=ctx.createLinearGradient(0,0,0,h*.6);bg.addColorStop(0,'#56b7e6');bg.addColorStop(1,'#fff3d6');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 ctx.save();ctx.translate(w/2,h/2);ctx.rotate(cam.rotation.z);ctx.translate(0,F*cam.rotation.x);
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
 if((k+q*2)%7===0){
 let hh=6+abs(sin(k))*6;
 const windowPoint=(u,b)=>project(k+u,q*(l+2),b);
 poly(['#dfab79','#e5c59f','#fae2c7','#9fbab5'][abs(k)%4],windowPoint(-4,-1),windowPoint(-4,hh),windowPoint(4,hh),windowPoint(4,-1));
 poly('#bb5434',windowPoint(-4,hh),windowPoint(4,hh),windowPoint(4,hh+1),windowPoint(-4,hh+1));
 for(let j=-3;j<4;j+=2.6)for(let b=2;b<hh-1;b+=3){
 poly('#284451',windowPoint(j,b),windowPoint(j+1.3,b),windowPoint(j+1.3,b+1.8),windowPoint(j,b+1.8));
 line('#ebd9b6',1,windowPoint(j+.65,b),windowPoint(j+.65,b+1.8))
 }
 }
 if((k+q*3)%11===0){
 let p=A(q,4,1.4);line('#604537',p[2]*.3,A(q,0,1.4),p);
 for(let i=0;i<16;i++){ctx.fillStyle=['#315b38','#49743d','#659047','#84a749'][i%4];ctx.beginPath();ctx.arc(p[0]+sin(i*11)*p[2]*1.4,p[1]+cos(i*5)*p[2]*1.2,p[2]*(1+.34*sin(i)),0,2*PI);ctx.fill()}
 }
 }
 let a1=A(-1,y),a2=A(1,y),b1=B(-1,z),b2=B(1,z);
 poly(y||z?'#48535b':k%2?'#c6bfb1':'#c3bcae',a1,a2,b2,b1);
 line('#a39b8c',1,a1,a2);
 poly('#38302225',a1,A(-1,y,-1.3),B(-1,z,-1.3),b1);
 for(let q of [-1,1]){
 let high=floor((k+30*q)/30)%4,ht=high===0||high===1?2.4:1.08;
 poly(q===1?'#ecad59':'#b07944',A(q),A(q,ht),B(q,ht),B(q));
 line('#fff1d0',max(1,b1[2]*.052),A(q,ht),B(q,ht));
 poly(floor(k/3)%4?'#f3f1e8':'#172733',A(q),A(q,.98),B(q,.98),B(q));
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
 if([2,160,310,468,L].includes(k)&&k>s){
 for(let q of [-1,1])line('#1c242b',a1[2]*.32,A(q),A(q,4.7));
 line('#1c242b',a1[2],A(-1,4.2),A(1,4.2));
 let p=project(k,0,4.2);ctx.fillStyle='#ecff33';ctx.textAlign='center';ctx.font='italic 1000 '+p[2]*.73+'px Arial';ctx.fillText(k===L?'FINISH':'/// FALL LINE ///',p[0],p[1]+p[2]*.26);
 }
 if(k>s+28)poly('#c5dfeb33',A(-1,-.1,15),A(-1,14,15),A(1,14,15),A(1,-.1,15));
 }
 ctx.restore();ctx.save();ctx.translate(w/2,h*.89+bounce*h*.26);ctx.scale(min(w,h*1.16)/950,min(w,h*1.16)/950);ctx.rotate(.1*steer);
 ctx.lineCap='round';ctx.save();ctx.rotate(steer*.23);
 ctx.fillStyle='#141a1d';ctx.beginPath();ctx.ellipse(0,-40,34,180,0,0,PI*2);ctx.fill();
 for(let i=0;i<24;i++){let y=-211+(i*12+s*150%12);line('#313637',6,[-18,y],[0,y+6],[18,y])}ctx.restore();
 for(let q of [-1,1]){
 line('#172029',38,[q*62,90],[q*50,-54]);line('#d79844',22,[q*54,10],[q*50,-48]);
 line('#111a20',6,[q*232,14],[q*160,-81],[-q*56,-96],[-q*66,55]);
 line('#1e262b',34,[0,34],[q*320,-10]);line('#657279',4,[0,24],[q*290,-16]);
 line('#171d22',100,[q*480,167],[q*320,-6]);line('#e7ff28',96,[q*352,32],[q*351,30]);line('#20262a',99,[q*310,-6],[q*338,5]);
 for(let j=0;j<4;j++)line('#343e46',17,[q*(278+j*21),-28],[q*(285+j*21),-50])
 }
 line('#243039',50,[0,32],[0,147]);line('#e5ff22',8,[-32,31],[32,31]);ctx.restore()
}
