// Procedural PBR texture sets (albedo + normal + roughness) generated at load time.
// Poly Haven was not reachable from the build environment, so every surface is synthesised here.
import * as T from 'three';
const {floor,sqrt,max,min,abs,sin,cos,PI}=Math;

function rng(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
// Tileable value noise on an integer lattice of size `cells`.
function makeNoise(cells,seed){
 const r=rng(seed),g=new Float32Array(cells*cells).map(()=>r());
 const at=(x,y)=>g[((y%cells+cells)%cells)*cells+((x%cells+cells)%cells)];
 return (u,v)=>{ // u,v in 0..1
  const x=u*cells,y=v*cells,xi=floor(x),yi=floor(y),fx=x-xi,fy=y-yi,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
  const a=at(xi,yi),b=at(xi+1,yi),c=at(xi,yi+1),d=at(xi+1,yi+1);
  return a+(b-a)*sx+(c-a)*sy+(a-b-c+d)*sx*sy
 }
}
function fbm(seed,base=4,oct=5){
 const layers=[...Array(oct)].map((_,i)=>makeNoise(base<<i,seed+i*977));
 return (u,v)=>{let s=0,a=.5,n=0;for(const f of layers){s+=f(u,v)*a;n+=a;a*=.5}return s/n}
}
// Voronoi cells for stones; returns {d1,d2,id}
function cellsField(count,seed,jitter=.85){
 const r=rng(seed),grid=count,pts=[];
 for(let j=0;j<grid;j++)for(let i=0;i<grid;i++)pts.push([(i+.5+(r()-.5)*jitter)/grid,(j+.5+(r()-.5)*jitter)/grid,r()]);
 return (u,v)=>{
  const ci=floor(u*grid),cj=floor(v*grid);let d1=9,d2=9,id=0;
  for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){
   const ii=(ci+di+grid)%grid,jj=(cj+dj+grid)%grid,p=pts[jj*grid+ii];
   let dx=p[0]+(ci+di-ii)/grid-u,dy=p[1]+(cj+dj-jj)/grid-v,d=sqrt(dx*dx+dy*dy)*grid;
   if(d<d1){d2=d1;d1=d;id=p[2]}else if(d<d2)d2=d
  }
  return {d1,d2,id}
 }
}

function canvasOf(size){const c=document.createElement('canvas');c.width=c.height=size;return c}
function toTexture(c,srgb,repeat){
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;
 if(srgb)t.colorSpace=T.SRGBColorSpace;if(repeat)t.repeat.set(...repeat);t.generateMipmaps=true;return t
}
// Builds the three maps from a per-pixel function returning [r,g,b, height, roughness].
function build(size,fn,strength=2.2){
 const albedo=new Uint8ClampedArray(size*size*4),height=new Float32Array(size*size),rough=new Uint8ClampedArray(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,o=fn(x/size,y/size);
  albedo[i*4]=o[0];albedo[i*4+1]=o[1];albedo[i*4+2]=o[2];albedo[i*4+3]=255;
  height[i]=o[3];const rv=o[4]*255;rough[i*4]=rv;rough[i*4+1]=rv;rough[i*4+2]=rv;rough[i*4+3]=255
 }
 const normal=new Uint8ClampedArray(size*size*4),h=(x,y)=>height[((y+size)%size)*size+((x+size)%size)];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dx=(h(x+1,y)-h(x-1,y))*strength*size/256,dy=(h(x,y+1)-h(x,y-1))*strength*size/256,l=sqrt(dx*dx+dy*dy+1),i=(y*size+x)*4;
  normal[i]=(-dx/l*.5+.5)*255;normal[i+1]=(dy/l*.5+.5)*255;normal[i+2]=(1/l*.5+.5)*255;normal[i+3]=255
 }
 const out={};
 for(const [k,data,srgb] of [['map',albedo,true],['normalMap',normal,false],['roughnessMap',rough,false]]){
  const c=canvasOf(size);c.getContext('2d').putImageData(new ImageData(data,size,size),0,0);out[k]=toTexture(c,srgb)
 }
 return out
}
const mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
const hex=c=>[(c>>16)&255,(c>>8)&255,c&255];

export function makeLibrary(quality=2){
 const S=quality>=3?512:quality>=1?256:128,lib={};
 // Granite setts (Porto streets): staggered rows of rounded stones with sandy joints.
 {const n=fbm(11,8,4),grain=fbm(12,64,2),rows=8,cols=6;
 lib.cobble=build(S,(u,v)=>{
  const row=floor(v*rows),off=row%2?.5/cols:0,cu=((u+off)*cols)%1,cv=(v*rows)%1;
  const id=(floor((u+off)*cols)*31+row*17)%13/13;
  const ex=min(cu,1-cu)*2,ey=min(cv,1-cv)*2,edge=min(ex*1.2,ey);
  const dome=sm(0,.35,edge)*(.75+.25*n(u,v)),g=grain(u,v);
  const tone=mix(.5,.85,id)*(.82+.32*g),warm=(id*7%1);
  const joint=edge<.12;
  const base=joint?[86,76,62]:[(176+warm*30)*tone,(166+warm*14)*tone,(150-warm*12)*tone];
  return [base[0],base[1],base[2],dome*.9+g*.06,joint?.95:mix(.78,.6,dome)]
 },2.6)}
 // Lime plaster with water stains and patches.
 {const n=fbm(21,4,5),stain=fbm(22,3,3),fine=fbm(23,64,2);
 lib.plaster=build(S,(u,v)=>{
  const s=sm(.45,.8,stain(u,v))*sm(.2,1,v),f=fine(u,v),k=.88+.12*n(u,v)-s*.28;
  return [235*k,229*k,216*k,n(u,v)*.25+f*.12,.9-f*.08]
 },1.4)}
 // Azulejo tiles: blue-on-white glazed squares with grout.
 {const n=fbm(31,16,2);
 lib.azulejo=build(S,(u,v)=>{
  const g=8,cu=(u*g)%1,cv=(v*g)%1,grout=min(cu,1-cu,cv,1-cv)<.035;
  const px=cu-.5,py=cv-.5,r=sqrt(px*px+py*py),pat=abs(sin(r*22))>.55&&r<.48||abs(px)<.04||abs(py)<.04||abs(abs(px)-abs(py))<.03&&r<.4;
  const glaze=n(u,v)*.06;
  if(grout)return [196,190,178,.0,.9];
  return pat?[30+glaze*200,70+glaze*200,150+glaze*300,.12,.22]:[236,236,228,.12,.18]
 },2)}
 // Terracotta roof tiles (canal tiles).
 {const n=fbm(41,8,3);
 lib.roof=build(S,(u,v)=>{
  const g=10,cu=(u*g)%1,row=floor(v*6),cv=(v*6)%1,arch=sin(cu*PI),lap=sm(.75,1,cv);
  const id=(floor(u*g)*7+row*13)%9/9,k=.75+.25*id+.1*n(u,v)-lap*.25;
  return [182*k,84*k,52*k,arch*.6-lap*.3,.75]
 },2.4)}
 // Granite for window frames, kerbs and steps.
 {const n=fbm(51,32,3);
 lib.granite=build(S,(u,v)=>{const g=n(u,v),k=.75+.35*g;return [196*k,192*k,184*k,g*.3,.7]},1.2)}
 // Asphalt for the non-Porto roads.
 {const n=fbm(61,64,3),big=fbm(62,4,3),crack=cellsField(6,63);
 lib.asphalt=build(S,(u,v)=>{const g=n(u,v),b=big(u,v),c=crack(u,v),cr=(c.d2-c.d1)<.03?.6:1,k=(.5+.25*g+.15*b)*cr;return [96*k,96*k,100*k,g*.35-(cr<1?.3:0),.85-.2*b]},1.5)}
 // Packed dirt with pebbles.
 {const n=fbm(71,8,5),peb=cellsField(20,72,1);
 lib.dirt=build(S,(u,v)=>{const g=n(u,v),p=peb(u,v),stone=p.d1<.22,k=.7+.4*g;return stone?[150+60*p.id,140+50*p.id,120+40*p.id,.5-p.d1,.6]:[128*k,92*k,62*k,g*.4,.95]},2)}
 // Wind-packed snow.
 {const n=fbm(81,6,5);
 lib.snow=build(S,(u,v)=>{const g=n(u,v);return [236+12*g,242+10*g,250,g*.5,.55+.2*g]},1.3)}
 // Wooden planks (doors, shutters, bridges).
 {const n=fbm(91,4,3),grain=makeNoise(48,92);
 lib.wood=build(S,(u,v)=>{const plank=floor(u*5),cu=(u*5)%1,edge=min(cu,1-cu)<.04,g=grain(u*.2+plank*.3,v*6),k=.65+.25*g+.1*n(u,v)+(plank%2)*.06;return edge?[40,26,16,0,.9]:[128*k,84*k,52*k,.3+g*.2,.75]},1.6)}
 // Painted steel for barriers and railings.
 {const n=fbm(101,16,3);
 lib.metal=build(S,(u,v)=>{const g=n(u,v);return [200+30*g,200+30*g,200+30*g,g*.1,.45+.2*g]},.6)}
 return lib
}

// Standard material with the full set of maps; vertex colours tint the albedo.
export function pbr(set,opt={}){
 const m=new T.MeshStandardMaterial({map:set?.map??null,normalMap:set?.normalMap??null,roughnessMap:set?.roughnessMap??null,
  roughness:opt.roughness??1,metalness:opt.metalness??0,vertexColors:opt.vertexColors??true,side:opt.side??T.DoubleSide,
  envMapIntensity:opt.env??1,emissive:opt.emissive??0x000000,transparent:!!opt.transparent});
 if(set?.normalMap)m.normalScale.set(opt.normal??1,opt.normal??1);
 m.userData.tile=opt.tile??0;
 return m
}
