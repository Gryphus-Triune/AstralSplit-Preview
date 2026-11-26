'use strict';
const $=id=>document.getElementById(id), TAU=Math.PI*2;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
function ease(x,a=.2,b=0,c=0,d=1){x=clamp(x);let lo=0,hi=1;for(let i=0;i<15;i++){const v=(lo+hi)/2,s=1-v;if(3*s*s*v*a+3*s*v*v*c+v*v*v<x)lo=v;else hi=v}const u=(lo+hi)/2;return 3*(1-u)*(1-u)*u*b+3*(1-u)*u*u*d+u*u*u}
function random(seed){return()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
function hash(s){let v=2166136261;for(const c of s.toLowerCase())v=Math.imul(v^c.charCodeAt(0),16777619);return v>>>0}
const time=()=>performance.now()*.001;
class Spring{
 constructor(x=0){this.snap(x)}
 snap(x){this.x=this.goal=x;this.v=0;this.t=time();this.w=23}
 pose(now){const dt=Math.max(0,now-this.t),d=this.x-this.goal,k=this.v+this.w*d,e=Math.exp(-this.w*dt);return [this.goal+(d+k*dt)*e,(this.v-this.w*k*dt)*e]}
 at(t=time()){return this.pose(t)[0]}
 to(x,w=23,t=time()){if(x===this.goal)return;[this.x,this.v]=this.pose(t);this.goal=x;this.t=t;this.w=w}
}
class Tween{
 constructor(x=0){this.a=this.b=x;this.t=0;this.d=0;this.curve=[.2,0,0,1]}
 at(t=time()){const p=this.d?clamp((t-this.t)/this.d):1;return p===1?this.b:p===0?this.a:mix(this.a,this.b,ease(p,...this.curve))}
 to(v,d,t=time(),curve=[.2,0,0,1]){this.a=this.at(t);this.b=v;this.t=t;this.d=d;this.curve=curve}
}
const sampleRows=[
 ['Microsoft Edge','msedge',14.46,19,'#3cc6ec','edge'],['Devin','Devin',7.51,11,'#dae2eb','devin'],['Codex','Codex',6.78,13,'#b6c9de','codex'],['Google Chrome','chrome',5.49,15,'#ffb657','chrome'],['QQ','QQ',4.12,7,'#93dfff','qq'],['Steam','steam',3.21,5,'#78b5df','steam'],['Visual Studio Code','Code',2.94,8,'#39b9ff','code'],['Discord','Discord',2.30,6,'#a3adff','discord'],['Spotify','Spotify',1.74,4,'#59e395','music'],['Windows 终端','WindowsTerminal',1.28,2,'#a5b8d4','terminal'],['OneDrive','OneDrive',.92,4,'#75c5ff','cloud'],['Telegram','Telegram',.73,3,'#73d2fb','send'],['照片','Photos',.58,2,'#93c7ef','photo'],['VLC','vlc',.42,1,'#ffb56b','play'],['备忘录','Notepad',.32,1,'#a6d2ef','note'],['日历','Calendar',.18,1,'#f99b9c','calendar']
];
const apps=sampleRows.map(([name,exe,mem,count,color,icon],i)=>({i,name,exe:exe+'.exe',path:'C:\\Demo\\'+exe+'\\'+exe+'.exe',mem,count,color,icon,hasWindow:![1,5,10,15].includes(i),selected:[2,6,8].includes(i),change:-99,link:new Tween(0),hover:new Spring(),selection:new Spring([2,6,8].includes(i)?1:0),bytes:0}));
const rewardNames=['双尾彗星','脉冲星','电离星云','超新星遗迹','钻石环日冕'],rewardLabels=['100 MB','500 MB','1 GB','5 GB','10 GB'],thresholds=[1e8,5e8,1e9,5e9,1e10];
const world={phase:'off',desired:false,phaseAt:0,phaseEnd:0,reveal:0,room:0,ring:0,star:1,starSize:1,mass:0,switchGesture:0,birth:-999,death:-999,fromMass:0,fromRing:0,fromStar:1,fromRoom:0,deathTerminal:1.05,changed:0,
 obs:new Tween(),chrome:new Tween(1),observing:false,zoomed:false,details:false,query:'',tab:'all',sort:'memory',vpn:'星云自动识别',hover:-1,selectedTint:0,preview:-1,previewAt:0,milestones:Array(5).fill(-1),total:0,up:0,down:0,network:'idle',dragSide:null,
 sky:new Float64Array([1,0,0,0,0]),skyFrom:[1,0,0,0,0],skyTarget:0,skyT:-50,
 px:new Spring(),py:new Spring(),clicks:[],flights:[],last:0,scroll:new Spring(),scrollActive:false,segment:new Spring(),visible:true,shell:null,hiddenKind:'',exited:false,refresh:0,shiftX:0,shiftY:0,manualFocus:-1};
function setSky(i,t){if(world.skyTarget===i)return;world.skyFrom=Array.from(world.sky);world.skyTarget=i;world.skyT=t}
function setPhase(phase,t){world.phase=phase;world.phaseAt=t;updateStatus()}
function startTransition(on,t=time()){
 if(on===world.desired)return;
 world.desired=on;world.changed=t;world.switchGesture=0;
 if(on){world.phaseEnd=t+(world.vpn==='演示重连线路'?1.85:.72);setPhase('preparing',t);setSky(world.vpn==='演示重连线路'?3:1,t)}
 else{beginEvaporation(t);setPhase('closing',t);world.phaseEnd=t+.50;setSky(4,t)}
 syncSwitches();
}
function beginFormation(t){world.fromMass=world.mass;world.fromRing=world.ring;world.fromRoom=world.room;world.fromStar=world.star;world.birth=t;world.death=-999;setPhase('live',t);setSky(2,t)}
function beginEvaporation(t){world.fromMass=world.mass;world.fromRing=world.ring;world.fromStar=world.star;world.fromRoom=world.room;world.death=t;world.birth=-999;world.deathTerminal=.120+.930*Math.max(.35,world.fromMass);for(const app of apps)app.link.to(0,.4,t)}
function advance(t,dt){
 if(world.phase==='preparing' && t>=world.phaseEnd)beginFormation(world.phaseEnd);
 if(world.phase==='closing' && t>=world.phaseEnd){setPhase('off',world.phaseEnd);setSky(0,t)}
 if(world.birth>0){const a=t-world.birth,p=mix(world.fromMass,1,ease(a/.56,.36,0,.23,1)),collapse=smooth(0,.40,p);
  world.mass=.045+.955*p;world.star=mix(world.fromStar,0,collapse);world.starSize=1-.955*collapse;world.reveal=smooth(0,.43,p);world.room=mix(world.fromRoom,1,smooth(.46,1,p));world.ring=mix(world.fromRing,1,smooth(.35,1.60,a));
  if(a>=.56 && world.ring>=.025)for(const app of apps)if(app.selected && app.link.b!==1)app.link.to(1,.78,t);
 }else if(world.death>0){
  const a=t-world.death,terminal=world.deathTerminal,frac=clamp((a-.12)/(terminal-.12)),remaining=Math.cbrt(1-frac);
  world.mass=world.fromMass*remaining;world.ring=world.fromRing*(1-smooth(0,.22,a));world.reveal=world.fromMass>0?remaining:0;world.room=world.fromRoom*remaining;
  const fire=a-(terminal+.35);world.star=mix(world.fromStar,1,smooth(0,.16,fire));world.starSize=world.fromStar+(1-world.fromStar)*(.2+.8*(1-Math.exp(-13*Math.max(0,fire))*Math.cos(14*Math.max(0,fire))));
 }
 const tint=ease((t-world.skyT)/.90);for(let i=0;i<world.sky.length;i++)world.sky[i]=mix(world.skyFrom[i],i===world.skyTarget?1:0,tint);
 const live=world.phase==='live';let load=0;for(const a of apps){a.rate=live&&a.selected?(.55+.45*Math.sin(t*.67+a.i))*(.6+.4*Math.cos(t*1.72+a.i*.97))*(1.6e6+(a.i%5)*1.13e6):0;load+=a.rate;a.bytes+=a.rate*dt}
 world.up=load*(.26+.11*Math.sin(t*.71));world.down=load-world.up;world.total+=load*dt;
 thresholds.forEach((v,i)=>{if(world.total>=v && world.milestones[i]<0)world.milestones[i]=t});
 world.clicks=world.clicks.filter(s=>t-s.t<1.02);world.flights=world.flights.filter(s=>t-s.t<s.duration);
}
function playReward(i,t=time()){world.preview=i;world.previewAt=t;updateRewards()}
function changeApp(a,on,t=time()){
 if(a.selected===on)return;a.selected=on;a.change=t;a.selection.to(on?1:0,23,t);
 const old=world.flights.find(f=>f.i===a.i),last=old&&old.head?old.head.slice():null;
 world.flights=world.flights.filter(f=>f.i!==a.i);
 if(world.phase==='live'){world.flights.push({i:a.i,t,on,duration:on?5.1:.82,from:last,head:last});a.link.to(on&&world.ring>.025?1:0,on?.78:.4,t)}
 appChanged(a);
}
function chartLayout(w,h,t){
 const dpi=Math.max(1,surface.density);
 // The original rounds measured WPF rows to physical pixels, including midpoint-to-even.
 const snap=x=>{const px=x*dpi,n=Math.floor(px);return (Math.abs(px-n-.5)<1e-7?n+(n%2):Math.round(px))/dpi};
 const statusH=snap(world.details?143:106.667),available=h-52-4-24-statusH;
 const resting=snap(Math.max(0,Math.floor(Math.min(available-210,Math.min(212,Math.max(108,110+(h-555)*.48))))));
 const cw=w-48,scale=2*Math.min(1.62,cw/456,(resting-(resting>72?16:0)-4)/84);
 const diameter=Math.ceil(104*scale)+4,expanded=Math.max(resting,Math.min(available-diameter>=230?diameter+18:diameter,Math.floor(available-158)));
 const o=world.obs.at(t),room=clamp(world.room),height=mix(resting,expanded,room);
 const x=mix(24,0,o),y=mix(56+statusH,0,o),width=mix(cw,w,o),ch=mix(height,h,o);
 const sc=mix(Math.max(.25,scale),Math.min(w/456,h/260,3.75),o);
 const rx=Math.min(.834*width,width-87*sc/2-2),ex=Math.min(.834*width,width-87*sc-2);
 const ry=Math.min(.405*ch,(ch-(ch>72?16:0))*.5),ey=(ch-Math.min(16,Math.max(0,ch-104*sc-2)))*.5;
 const gx=mix(x+mix(rx,ex,room),w*.50,o)+world.px.at(t)*5,gy=mix(y+mix(ry,ey,room),h*.49,o)+world.py.at(t)*5;
 return {x,y,w:width,h:ch,gx,gy,sc,resting,expanded,listTop:56+statusH+height,statusH,o,room,screenW:w,screenH:h};
}

// StellarObservatory.DrawDeepSky covers the window plus a 16 DIP overscan.
// The moving light is a second masked copy of the same plate.
function ionizedNebulaFrame(g,t) {
 const preview=world.preview===2,earned=world.milestones[2]>=0;
 if((!preview&&!earned)||switchContrast.matches)return null;
 const image=artImages['ionized-nebula'];
 const fit=Math.max((g.screenW+32)/image.width,(g.screenH+32)/image.height);
 const width=image.width*fit,height=image.height*fit;
 const age=preview?Math.max(0,t-world.previewAt):t;
 const wave=switchReduced.matches ? .5 : .5-.5*Math.cos(age*TAU/19);
 return {
   x:(g.screenW-width)/2+2.8*world.px.at(t),y:(g.screenH-height)/2+2.8*world.py.at(t),
   width,height,cx:.445+.31*wave,cy:.64-.29*wave,
   opacity:preview&&!earned&&!switchReduced.matches?clamp(age/.24):1
 };
}
