// Course geometry shared by the renderer, the physics and the Node tests.
// s = distance along the course (m, horizontal), x = lateral offset (m, + is rider's right).
import {Vector3} from 'three';
import {courses} from './courses.js';
const {sin,cos,floor,min,max,abs}=Math;

// Surface feel per course: grip multiplier, bump amplitude (m), bump frequency.
const SURFACES=[
 {type:'cobble',rough:.014,freq:9.5,dust:0xc8bba6},
 {type:'dirt',rough:.03,freq:4.2,dust:0x9a7350},
 {type:'snow',rough:.009,freq:3.1,dust:0xf4f9ff},
 {type:'wet',rough:.004,freq:6,dust:0x9fb4d8}
];

export function makeTrack(route,eventId){
 const course=courses[route],L=course.length,step=.5,path=[];
 const heading=[
  s=>.60*sin(s*.049)+.32*sin(s*.092)+.32*sin(s*.024),
  s=>.46*sin(s*.078)+.23*sin(s*.128)+.23*cos(s*.041),
  s=>.87*sin(s*.038)+.22*sin(s*.087),
  s=>.56*Math.tanh(2.4*sin(s*.052))+.2*sin(s*.082)
 ][route];
 const elevation=s=>-course.slope*s+1.5*sin(s*.047)+.38*sin(s*.17);
 const baseWidth=s=>[3.55,3.2,4.1,3.85][route]+.63*sin(s*.074)+.31*sin(s*.152);
 let X=0,Z=0;
 for(let i=-40;i<=1750;i++){let s=i*step,a=heading(s);path.push([X,Z]);X+=step*sin(a);Z-=step*cos(a)}
 const curvature=s=>(heading(s+.5)-heading(s-.5));

 // Porto Alto has two divided sections: a raised terrace ending in a staircase (left) and the street (right).
 const splits=route===0&&eventId!==1?[{a:176,b:214},{a:497,b:533}]:[];
 const near=(s,pad=0)=>splits.find(k=>s>=k.a-pad&&s<=k.b+pad);
 const flare=(s,k)=>min(1,(s-k.a)/6,(k.b-s)/6);
 const width=s=>{let k=near(s);return baseWidth(s)+(k?max(0,flare(s,k))*3.6:0)};
 const STAIR=5.2,RUN=.32;
 function terrace(s,k){ // height of the left lane above the street
  const top=k.b-STAIR,peak=course.slope*.52*(top-k.a);
  if(s<=k.a||s>=k.b)return 0;
  if(s<top)return course.slope*.52*(s-k.a);
  const done=floor((s-top)/RUN+1e-6)*RUN/STAIR;
  return max(0,peak*(1-done));
 }
 const dividerAt=s=>{let k=near(s);return k&&s>k.a+1&&s<k.b-.4?k:null};

 // Kickers: quadratic transition up to a lip, then the ground falls away.
 const ramps=[],obstacles=[],gates=[];
 if(eventId!==1)for(let i=0;i<18;i++){
  const z=route===0&&eventId===0?[42,105,169,237,288,365,449,520,594][i]:33+i*(eventId===2?43:60)+Math.round(5*sin(i*13+route));
  if(z&&z<L-14&&!near(z,8)&&![68,132,197,265,320,401,481,554,620,688].some(s=>s>=z-5&&s<=z+2))ramps.push(z)
 }
 const RAMP_LEN=5,RAMP_H=.95;
 function ramp(s){for(let i of ramps)if(s>=i-RAMP_LEN&&s<=i){let t=(s-i+RAMP_LEN)/RAMP_LEN;return t*t*RAMP_H}return 0}
 for(let k=32;k<L-16;k+=39)gates.push({s:k,x:(gates.length%2?1:-1)*min(baseWidth(k)-1.45,1.48)});
 if(eventId!==1)for(let s of [68,132,197,265,320,401,481,554,620,688].filter(j=>j<L-12&&!near(j,6))){
  let q=sin(s*21)>0?1:-1;obstacles.push({s,x:q*(baseWidth(s)-1.08)})
 }
 const sections=route?[1,2,3].map(i=>Math.round(L*i/4)):[160,310,468];
 const surface=SURFACES[route];
 const lane=(s,x)=>{let k=near(s);return k&&x<0?terrace(s,k):0};
 const bump=(s,x)=>surface.rough*(sin(s*surface.freq+x*3.1)*sin(s*surface.freq*.71-x*5.3)+.4*sin(s*surface.freq*2.3+x*1.7));
 // Smooth ground (no bumps): used for grade and for drawing.
 const base=(s,x=0)=>elevation(s)+ramp(s)+lane(s,x);
 const groundY=(s,x=0)=>base(s,x)+bump(s,x);

 function P(s,x=0,y=0,out=new Vector3()){
  let j=s/step+40,i=max(0,min(path.length-2,floor(j))),t=j-i,[u,v]=path[i],[r,k]=path[i+1],a=heading(s);
  return out.set(u+(r-u)*t+cos(a)*x,elevation(s)+y,v+(k-v)*t+sin(a)*x)
 }
 // Lateral limits and the centre divider in split sections.
 function wall(s,x){
  const edge=width(s)-.43;
  if(abs(x)>edge)return {side:Math.sign(x),limit:Math.sign(x)*edge};
  const k=dividerAt(s);
  if(k&&abs(x)<.78)return {side:-Math.sign(x||1),limit:Math.sign(x||1)*.78};
  return null
 }
 return {route,eventId,course,L,path,step,heading,elevation,width,baseWidth,curvature,ramps,ramp,RAMP_LEN,obstacles,gates,sections,
  splits,near,terrace,dividerAt,STAIR,RUN,surface,grip:course.grip,groundY,base,lane,P,wall,
  woods:route===1||route===2,snow:route===2,night:route===3}
}
