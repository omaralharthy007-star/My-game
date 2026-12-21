import * as T from 'three';
import {sin,cos,abs,PI,TAU,max,min,hypot,atan2,clamp} from './physics.js';
const $=id=>document.getElementById(id),canvas=$('world'),fx=$('fx'),g=fx.getContext('2d');
const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
const gl=context?new T.WebGLRenderer({canvas,context,alpha:true,antialias:true}):null;
const ctx=!gl&&canvas.getContext('2d'),scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.08,360);
let w,h,f,c,faces=[],geo,buf,colors,seed,ca,sa,cy,sy,eye,heading=0,look=0;
const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const shade=(col,val)=>'#'+[1,3,5].map(i=>clamp(Math.round(parseInt(col.slice(i,i+2),16)*val),0,255).toString(16).padStart(2,'0')).join('');
function resize(){
 let d=min(devicePixelRatio,1.6);w=Math.round(innerWidth*d);h=Math.round(innerHeight*d);
 canvas.width=fx.width=w;canvas.height=fx.height=h;
 if(gl)gl.setSize(w,h,false);
 camera.aspect=w/h;camera.fov=w<h?76:63;camera.updateProjectionMatrix();f=h/(2*Math.tan(camera.fov*PI/360))
}
resize();addEventListener('resize',resize);
function poly(col,...vs){
 if(gl){
 let rgb=new T.Color(col);
 for(let i=1;i<vs.length-1;i++)for(let v of [vs[0],vs[i],vs[i+1]]){buf.push(v[0],v[1],-v[2]);colors.push(rgb.r,rgb.g,rgb.b)}
 }else{
 let x=0,z=0;for(let v of vs){x+=v[0];z+=v[2]}
 faces.push({col,vs,x:x/vs.length,z:z/vs.length})
 }
}
function box(x,y,z,a,b,d,col){
 let i=x-a/2,j=x+a/2,k=z-d/2,l=z+d/2,t=y+b;
 poly(col,[i,y,k],[i,y,l],[i,t,l],[i,t,k]);poly(shade(col,.71),[j,y,k],[j,y,l],[j,t,l],[j,t,k]);
 for(let r of [k,l])poly(shade(col,.87),[i,y,r],[j,y,r],[j,t,r],[i,t,r]);
 poly(shade(col,1.16),[i,t,k],[j,t,k],[j,t,l],[i,t,l])
}
function stripe(a,b,width,col,up=.04){
 let dx=b[0]-a[0],dz=b[1]-a[1],s=width/2/hypot(dx,dz);
 let point=([x,z],q)=>[x+q*dz*s,c.height(x,z)+up,z-q*dx*s];
 poly(col,point(a,-1),point(a,1),point(b,1),point(b,-1))
}
function tree(x,z){
 let tall=4+random()*6;box(x,0,z,.33,tall,.33,'#725044');
 if(c.id===0){
 for(let j=0;j<10;j++){
 let a=j*TAU/10,d=2.5+random()*2;
 let l=[x,tall,z],tip=[x+d*cos(a),tall-1,z+d*sin(a)],m=[x+.5*d*cos(a),tall+1,z+.5*d*sin(a)];
 for(let q of [-1,1]){let b=[m[0]+q*sin(a)*.7,tall+.4,m[2]-q*cos(a)*.7];poly(q===1?'#30785f':'#479052',l,b,m);poly(q===1?'#519745':'#286350',m,b,tip)}
 }
 }else for(let k=0;k<3;k++)for(let j=0;j<6;j++){
 let p=a=>[x+(2.8-.65*k)*cos(a*PI/3),tall*(.25+.25*k),z+(2.8-.65*k)*sin(a*PI/3)];
 poly(shade(c.id===2&&k===2?'#edfaff':'#245946',.76+random()*.6),p(j),p(j+1),[x,tall*(.9+.21*k),z])
 }
}
export function buildWorld(course){
 c=course;faces=[];buf=[];colors=[];seed=912+c.id;
 let [top,bottom,road,terrain,accent]=c.meta.theme,night=c.id===3;
 document.body.style.background='linear-gradient('+top+','+bottom+' 52%,'+terrain+' 54%)';
 let base=c.free?52:76;
 for(let j=0;j<70;j++){
 let a=TAU*j/70,r=base+35+random()*29,x=r*sin(a),z=r*cos(a),height=9+random()*31;
 if(c.id===0||night){
 let col=night?'#292343':['#ecd5bb','#e9b893','#b7c9cc','#ebd5c6'][j%4];
 box(x,-6,z,11,height+6,10,col);box(x,height,z,11.4,.65,10.4,night?'#ea4aa8':'#f2f3e5');
 let front=abs(z)>abs(x);
 for(let k=3;k<height-1;k+=3.7){
 let tint=night?(k%2<1?'#66e7fb':'#ef809a'):'#628191';
 let p=(u,y)=>front?[x+u,y,z-Math.sign(z)*5.12]:[x-Math.sign(x)*5.6,y,z+u];
 poly(tint,p(-4,k),p(4,k),p(4,k+1.35),p(-4,k+1.35))
 }
 }else{
 let p=[x,height*1.6,z];
 for(let i=0;i<5;i++){
 let v=j=>[x+32*cos(j*TAU/5),-3,z+32*sin(j*TAU/5)],m=j=>v(j).map((u,k)=>u*.32+p[k]*.68);
 poly(i%2?'#658397':'#83a4af',v(i),v(i+1),p);poly('#eafaff',m(i),m(i+1),p)
 }
 }
 }
 for(let j=0;j<50;j++){
 let a=j*TAU/50,r=(base+5+random()*7)/(c.free?max(abs(sin(a)),abs(cos(a))):1);
 if(night){box(r*cos(a),0,r*sin(a),.3,9,.3,'#36e2f5')}else tree(r*cos(a),r*sin(a))
 }
 if(c.free){
 let H=(x,z)=>[x,c.height(x,z),z];
 for(let x=-52;x<52;x+=2)for(let z=-52;z<52;z+=2){
 let a=H(x,z),b=H(x+2,z),d=H(x,z+2),e=H(x+2,z+2);
 let raised=max(abs(a[1]),abs(b[1]),abs(d[1]),abs(e[1]))>.01;
 let col=raised?(min(a[1],e[1])<0?'#518ca4':night?'#784373':'#e9ab69'):road;
 let intensity=clamp(1+(a[1]-b[1])*.18+(d[1]-a[1])*.13,.6,1.3);
 poly(shade(col,intensity*(.97+random()*.06)),a,b,e,d);
 }
 for(let i=-44;i<=44;i+=4)for(let q=-44;q<44;q+=2){
 if(!c.height(i,q)&&!c.height(i,q+2))stripe([i,q],[i,q+2],.04,shade(road,.84),.012);
 if(!c.height(q,i)&&!c.height(q+2,i))stripe([q,i],[q+2,i],.04,shade(road,.84),.012)
 }
 for(let [x,z,width,length,y,dir,type] of c.features){
 if(type===2){
 let p=a=>[x+width*cos(a),z+length*sin(a)];
 for(let j=0;j<60;j++)stripe(p(j*TAU/60),p((j+1)*TAU/60),.4,accent,.12);
 continue
 }
 const point=(u,v)=>dir?[x+v,z+u]:[x+u,z+v];
 for(let q of [-1,1]){
 for(let i=-length;i<length;i++)stripe(point(q*width*.62,i),point(q*width*.62,i+1),.2,accent,.22);
 for(let v of [1.5,3,4.5])for(let k of [-1,1])stripe(point(k*1.5,-q*v),point(0,-q*(v-1)),.32,'#fff8d8',.28)
 }
 }
 for(let i=-52;i<52;i+=4)for(let q of [-1,1]){
 let col=i%8?accent:'#182835';box(i+2,3,q*52,4,1.3,.34,col);box(q*52,3,i+2,.34,1.3,4,col)
 }
 }else{
 let N=320;
 for(let i=0;i<N;i++){
 let a=TAU*i/N,b=TAU*(i+1)/N;
 let pt=(t,u)=>{let [x,z]=c.path(t,u);return [x,c.height(x,z),z]};
 poly(shade(road,.94+random()*.07),pt(a,-6),pt(a,6),pt(b,6),pt(b,-6));
 for(let q of [-1,1]){
 poly(terrain,pt(a,q*6),pt(b,q*6),pt(b,q*19),pt(a,q*19));
 stripe(c.path(a,q*5.75),c.path(b,q*5.75),.5,i%8<4?accent:'#ffffff',.055);
 if(i%8===0)stripe(c.path(a,q*3),c.path(b,q*3),.095,'#ffffff',.06);
 if(i%20===0){let [x,z]=c.path(a,q*6.2);box(x,0,z,.4,4,.4,'#233444');box(x,3.7,z,.54,1,.54,accent)}
 if(i%12===0&&!night){let [x,z]=c.path(a,q*13);tree(x,z)}
 }
 }
 if(gl)for(let j=0;j<30;j++){
 let a=j*TAU/30,b=(j+1)*TAU/30;
 poly(terrain,[0,-.15,0],[100*sin(a),-.15,100*cos(a)],[100*sin(b),-.15,100*cos(b)])
 }
 }
 if(gl){
 if(geo){scene.remove(geo);geo.geometry.dispose();geo.material.dispose()}
 let data=new T.BufferGeometry();data.setAttribute('position',new T.Float32BufferAttribute(buf,3));data.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geo=new T.Mesh(data,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));scene.add(geo);scene.fog=new T.Fog(bottom,42,165);
 }
}
function project([x,y,z]){
 let u=x-eye[0],v=y-eye[1],l=z-eye[2],d=u*sa+l*ca,depth=cy*d-sy*v;
 return [w*.5+(u*ca-l*sa)*f/depth,h*.5-(v*cy+d*sy)*f/depth,depth]
}
function fallback(){
 ctx.clearRect(0,0,w,h);ctx.fillStyle=c.meta.theme[3];ctx.fillRect(0,h*.5-f*sy/cy,w,h);
 let visible=[];
 for(let face of faces){
 let u=face.x-eye[0],v=face.z-eye[2],d=u*sa+v*ca;
 if(d< -7||abs(u*ca-v*sa)>max(0,d)*w/f*.57+20)continue;
 let ps=face.vs.map(project);if(ps.some(p=>p[2]<.09)||ps.every(p=>p[1]>h)||ps.every(p=>p[0]<0)||ps.every(p=>p[0]>w))continue;
 visible.push([d,ps,face.col])
 }
 visible.sort((a,b)=>b[0]-a[0]);ctx.lineWidth=.9;
 for(let [d,ps,color] of visible){
 ctx.beginPath();for(let p of ps)ctx.lineTo(p[0],p[1]);ctx.closePath();ctx.fillStyle=ctx.strokeStyle=color;ctx.fill();ctx.stroke()
 }
}
function line(a,b,color,width){
 if(a[2]<=0||b[2]<=0)return;
 g.lineCap='round';g.strokeStyle=color;g.lineWidth=max(.65,width*f/a[2]);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke()
}
function rider(p,b,t,menu){
 const a=p.a+p.yaw,roll=p.roll+p.lean,pitch=p.pitch+p.groundAngle;
 let foot=p.spin*.32,bob=.035*sin(foot*2),q=p.body,back=max(0,-q),tuck=max(0,q);
 function R(x,y,z){
 let u=x*cos(roll)-y*sin(roll),v=y*cos(roll)+x*sin(roll);
 let Y=v*cos(pitch)+z*sin(pitch),Z=z*cos(pitch)-v*sin(pitch);
 return project([p.x+u*cos(a)+Z*sin(a),p.y+.74+Y+(p.air?0:abs(sin(p.pitch))*.58),p.z+Z*cos(a)-u*sin(a)])
 }
 const dark='#12202b',light='#e8edf1',color=b.color;
 const pipe=(a,b,c,r)=>line(R(...a),R(...b),c,r);
 let shadow=project([p.x,c.height(p.x,p.z),p.z]);
 g.fillStyle='#10212d55';g.beginPath();g.ellipse(shadow[0],shadow[1],f*.65/shadow[2],f*.24/shadow[2],0,0,TAU);g.fill();
 for(let z of [.68,-.68]){
 let a=z>0?p.bar-p.lean*.7:0;
 function W(i,r){let k=i*TAU/36;return R(sin(a)*sin(k)*r,-.38+cos(k)*r,z+cos(a)*sin(k)*r)}
 for(let i=0;i<36;i++){
 line(W(i,.327),W(i+1,.327),'#101820',.088);
 line(W(i,.283),W(i+1,.283),i%8===0?color:'#829398',.016);
 if(i%3===0)line(W(i+p.spin*36/TAU,.277),R(0,-.38,z),'#52626a',.006)
 }
 }
 let crank=[0,-.39,-.14],seat=[0,.05,-.32],fork=[0,.18,.38],rear=[0,-.38,-.68];
 for(let [a,b] of [[rear,crank],[seat,rear],[seat,crank],[seat,fork],[fork,crank]])pipe(a,b,color,.065);
 pipe([0,.06,-.45],[0,.06,-.24],dark,.09);
 for(let q of [-1,1]){
 pipe([q*.07,-.38,.68],[q*.07,.14,.4],'#2b3741',.065);
 pipe([q*.07,-.05,.51],[q*.07,.17,.39],'#ffbd55',.036)
 }
 pipe(fork,[0,.33,.36],dark,.065);const handle=q=>[q*.4*cos(p.bar),.33,.36-q*.4*sin(p.bar)];
 pipe(handle(-1),handle(1),dark,.045);
 pipe(handle(.73),handle(1),color,.061);pipe(handle(-.73),handle(-1),color,.061);
 const hip=[0,.23+bob+.14*back-.12*tuck,-.29-.17*back],neck=[0,.77-.22*tuck-.25*back,.04+.13*tuck];
 for(let side of [-1,1]){
 let ankle=[side*.17,-.30+.17*sin(foot)*side+.63*back,-.12+.16*cos(foot)*side-.94*back];
 let knee=[side*(.19+.11*tuck),.06+bob+.16*side*sin(foot)+.23*back,.1-.83*back];
 if(!back)pipe(crank,ankle,'#48515b',.035);
 pipe(hip,knee,'#1e2e45',.19);pipe(knee,ankle,'#172333',.133);pipe(ankle,[ankle[0],ankle[1],ankle[2]+.16],light,.105);
 let elbow=[side*.41,.48+bob-.16*tuck,.035],hand=handle(side*.86);
 pipe([side*.17,neck[1]-.07,neck[2]],elbow,'#ff5637',.16);pipe(elbow,hand,dark,.11);pipe(hand,handle(side*.98),color,.085)
 }
 pipe(hip,neck,'#ec4934',.39);pipe([0,hip[1]+.1,hip[2]-.16],[0,neck[1]-.07,neck[2]-.19],'#25313e',.28);
 pipe([0,neck[1]-.08,neck[2]-.275],[0,neck[1]-.21,neck[2]-.28],color,.05);
 pipe(neck,[0,neck[1]+.16,neck[2]+.06],dark,.15);
 let head=[0,neck[1]+.20,neck[2]+.075];
 pipe(head,[0,head[1]+.045,head[2]],'#172532',.39);
 pipe([0,head[1]+.12,head[2]-.04],[0,head[1]+.10,head[2]+.15],light,.27);
 pipe([0,head[1]+.06,head[2]-.173],[0,head[1]+.23,head[2]],color,.062);
 pipe([-.15,head[1]+.02,head[2]+.14],[.15,head[1]+.02,head[2]+.14],'#57d7e9',.085)
}
export function draw(p,b,t,menu,dt,reset){
 let target=p.a+(menu?1.14+.14*sin(t*.0004):.17+.26*min(1,abs(p.pitch)+abs(p.roll)));
 heading+=atan2(sin(target-heading),cos(target-heading))*(reset?1:1-Math.exp(-dt*10));
 let distance=menu?(w<h?5:4.4):6.25;
 sa=sin(heading);ca=cos(heading);
 let offset=menu&&w>h?-1.27:0;
 eye=[p.x-sa*distance+offset*ca,p.y+(menu?1.65:3.35)+max(0,p.y-c.height(p.x,p.z))*.05,p.z-ca*distance-offset*sa];
 eye[1]=max(eye[1],c.height(eye[0],eye[2])+1);
 look=menu?(w<h?.52:.15):.30+max(0,eye[1]-p.y-3.35)*.11;
 cy=cos(look);sy=sin(look);
 camera.position.set(eye[0],eye[1],-eye[2]);camera.rotation.set(-look,-heading,0,'YXZ');
 if(gl)gl.render(scene,camera);else fallback();
 g.clearRect(0,0,w,h);
 if(!c.free&&!menu){
 let [x,z]=c.gates[p.next],a=project([x,c.height(x,z)+5,z]),delta=atan2(x-p.x,z-p.z)-p.a;
 if(a[2]>2&&a[0]>0&&a[0]<w){let k=min(w,h)*.026;g.fillStyle='#dfff30';g.beginPath();g.moveTo(a[0]-k,a[1]);g.lineTo(a[0]+k,a[1]);g.lineTo(a[0],a[1]+k);g.fill()}
 $('turn').textContent=cos(delta)<.76?(sin(delta)>0?'TURN RIGHT  ↱':'↰  TURN LEFT'):''
 }else $('turn').textContent='';
 rider(p,b,t,menu)
}
