// The flight between a list icon and its chart marker is separate from material falling into the disk.
const flightTrailCount=14;
const flightDistance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
class SelectionArc {
 constructor(icon,star,selected,t){
  this.born=this.start=t;this.from=selected?0:1;this.to=1-this.from;this.selected=selected;
  this.duration=.620;this.history=null;this.escape=false;this.behind=false;
  this.setArc(icon,star,1);
 }
 setArc(first,last,scale){
  this.a=first;this.b=last;this.scale=scale;
  this.bend=[(first[0]+last[0])/2+90*scale,Math.min(first[1],last[1])-40*scale];
 }
 parameter(t){
  const q=clamp((t-this.start)/this.duration);
  return mix(this.from,this.to,q<.5?2*q*q:1-2*(1-q)*(1-q));
 }
 position(t){
  if(t<this.start&&this.history){
   const q=Math.min(flightTrailCount,(this.start-t)*60),i=Math.floor(q);
   return interpolate(this.history[i],this.history[Math.min(flightTrailCount,i+1)],q-i);
  }
  const q=this.parameter(t);
  return interpolate(interpolate(this.a,this.bend,q),interpolate(this.bend,this.b,q),q);
 }
 follow(target){
  if(this.escape||!target)return;
  if(this.to===1)this.setArc(this.a,target,this.scale);
  else this.setArc(target,this.b,this.scale);
 }
 turn(destination,selected,t){
  const history=Array.from({length:flightTrailCount+1},(_,i)=>this.position(t-i/60));
  const current=this.parameter(t);
  if(!this.escape&&flightDistance(destination,this.b)<.5){this.from=current;this.to=1}
  else if(!this.escape&&flightDistance(destination,this.a)<.5){this.from=current;this.to=0}
  else{
   this.setArc(history[0],destination,clamp(flightDistance(destination,history[0])/Math.max(1,flightDistance(this.a,this.b))));
   this.from=0;this.to=1;
  }
  this.start=t;this.selected=selected;this.history=history;this.escape=false;
  this.duration=Math.max(.065,.620*Math.sqrt(Math.abs(this.to-this.from)));
 }
 slingshot(direction){
  this.escape=true;this.duration=.810;
  const length=clamp(flightDistance(this.a,this.b)*.46,44,160);
  this.bend=[this.b[0]+direction[0]*length,this.b[1]+direction[1]*length];
 }
}

function visibleAppIcon(a){
 const row=uiRows.get(a.i);
 if(!row?.isConnected||world.observing)return null;
 const r=row.querySelector('.icon').getBoundingClientRect(),bounds=list.getBoundingClientRect();
 const x=r.left+r.width/2,y=r.top+r.height/2;
 if(!r.width||!r.height||x<bounds.left||x>bounds.right||y<bounds.top||y>bounds.bottom)return null;
 return localPoint({clientX:x,clientY:y});
}
function fallAge(fall,t){
 if(fall.retractAt!=null)return fall.heldAge;
 if(fall.drainAt!=null)return fall.heldAge+(t-fall.drainAt)*Math.max(1,(1.68-fall.heldAge)/.4);
 return Math.max(0,t-fall.start);
}
function fallPoint(fall,path,age,t){
 const p=path.pose(Math.max(0,age),.42,1.1,.16,1.75);
 if(fall.correction){
  const fade=1-smooth(0,.18,t-fall.resumeAt);
  p[0]+=fade*fall.correction[0];p[1]+=fade*fall.correction[1];
 }
 return p;
}
function signalSelectionFlight(a,selected,t){
 const index=world.flights.findIndex(f=>f.i===a.i);
 const old=index<0?null:world.flights[index];
 const icon=visibleAppIcon(a),star=geometry.stars[a.i];
 if(!icon||!star||switchReduced.matches||switchContrast.matches){
  if(old)world.flights.splice(index,1);
  return;
 }
 let f=old;
 if(!f){f={i:a.i,arc:null,fall:null,landing:null,waiting:false,wake:null};world.flights.push(f)}
 const path=geometry.pathFor(a),live=world.phase==='live';
 if(selected&&live&&f.fall?.retractAt!=null&&t-f.fall.retractAt<.18&&f.arc){
  const fall=f.fall,here=f.arc.position(t),raw=path.pose(fall.heldAge,.42,1.1,.16,1.75);
  fall.start=t-fall.heldAge;fall.retractAt=null;fall.resumeAt=t;fall.correction=[here[0]-raw[0],here[1]-raw[1]];
  f.arc=null;f.waiting=false;return;
 }
 f.waiting=selected&&live;f.landing=null;f.wake=null;
 if(f.arc&&t>=f.arc.start+f.arc.duration)f.arc=null;
 if(f.arc){f.arc.turn(selected?star:icon,selected,t);f.fall=null;return}
 if(!selected&&f.fall&&fallAge(f.fall,t)<1.68){
  const fall=f.fall,age=fallAge(fall,t),p=fallPoint(fall,path,age,t);
  f.arc=new SelectionArc(icon,p,false,t);f.arc.behind=!p[2]&&age>=.42;
  fall.heldAge=age;fall.retractAt=t;return;
 }
 f.fall=null;
 if(!selected&&live&&a.link.at(t)>.05){
  // A running process remains on the chart as a direct star after its TUN route is removed.
  f.arc=new SelectionArc(a.count>0?star:icon,path.entry,false,t);
  f.arc.slingshot(unit(path.entry,path.hotSpot(.015/TAU)));f.arc.behind=!path.entry[2];
 }else f.arc=new SelectionArc(icon,star,selected,t);
}
function advanceSelectionFlights(t,points){
 if(switchReduced.matches||switchContrast.matches){world.flights.length=0;return}
 for(const f of world.flights){
  const a=apps[f.i],arc=f.arc,live=world.phase==='live';
  if(!live){
   f.waiting=false;f.wake=null;
   if(f.fall&&f.fall.drainAt==null&&f.fall.retractAt==null){
    f.fall.heldAge=fallAge(f.fall,t);f.fall.drainAt=t;
   }
  }
  if(arc){
   if(!arc.escape)arc.follow(arc.selected?points[f.i]:visibleAppIcon(a));
   if(t>=arc.start+arc.duration){
    if(arc.selected&&a.selected)f.landing=arc.start+arc.duration;
    f.arc=null;
   }
  }
  if(f.landing!=null&&t>=f.landing+.335)f.landing=null;
  if(f.waiting&&!f.arc&&a.selected&&live&&displayedRiver(a,t)>=1-1e-6){
   f.fall={start:t};f.waiting=false;
  }
  if(f.fall){
   if(f.fall.retractAt!=null){if(t>=f.fall.retractAt+.18)f.fall=null}
   else if(fallAge(f.fall,t)>=1.68){
    if(live&&f.fall.drainAt==null)f.wake=f.fall.start+1.68;
    f.fall=null;
   }
  }
  if(f.wake!=null&&t>=f.wake+3.42)f.wake=null;
 }
 world.flights=world.flights.filter(f=>f.arc||f.fall||f.waiting||f.landing!=null||f.wake!=null);
}
function flightLights(arc,t,draw){
 for(let i=0;i<=flightTrailCount;i++){
  const sample=t-Math.max(0,flightTrailCount-1-i)/60;
  if(sample<arc.born)continue;
  draw(arc.position(sample),i);
 }
}
function drawSelectionFlights(pathFor,points,g,t){
 const {front,rear,diskRear}=geometry;
 for(const f of world.flights){
  const a=apps[f.i],arc=f.arc,center=[g.gx,g.gy];
  if(arc?.behind){
   let behind=false;
   flightLights(arc,t,p=>{if(flightDistance(p,center)<56*g.sc)behind=true});
   arc.behind=behind&&world.phase==='live';
   if(arc.behind)flightLights(arc,t,(p,i)=>{
    if(i===flightTrailCount){diskRear.dot(p,blendColor(a.rgb,palette.white,.4),1,11);diskRear.dot(p,palette.white,1,1.2,1.2,3)}
    else diskRear.dot(p,a.rgb,.07*i,2+i*.45);
   });
  }
  if(f.landing!=null){
   const progress=clamp((t-f.landing)/.335);
   front.ring(points[f.i],a.rgb,.92*.9*(1-progress),mix(2,34,progress),1.4);
  }
  if(!f.fall&&f.wake==null)continue;
  const path=pathFor(a);
  if(f.fall){
   const fall=f.fall,age=fallAge(fall,t),therm=age<=1.52?.9*clamp((age-.42)/1.1):.9+.1*clamp((age-1.52)/.16);
   const shrink=fall.retractAt==null?0:clamp((t-fall.retractAt)/.18),growth=clamp((t-(fall.resumeAt??-Infinity))/.145);
   const stamp=fall.retractAt??t,head=fallPoint(fall,path,age,stamp);
   const back=fall.retractAt!=null&&f.arc?f.arc.position(t):head;
   let previous;
   for(let j=0;j<14;j++){
    const part=Math.max(0,age-(13-j)*.010*(1-shrink)*growth*(1+2.4*therm*therm));
    const p=fallPoint(fall,path,part,stamp);
    p[0]+=back[0]-head[0];p[1]+=back[1]-head[1];
    const layer=p[2]?front:part<.42?rear:diskRear;
    const color=part<.42?blendColor(a.rgb,palette.orange,part/.42):diskInk(therm,p[3]);
    const opacity=(1-clamp((age-1.52)/.16))*(1-shrink);
    if(previous)layer.line(previous,p,color,(.22+.63*j/13)*opacity,(.6+4.2*j/13)*(1-.36*therm)*(1-shrink));
    if(j===13&&!shrink)layer.oval(p,color,.8*opacity,4*(1+2.4*therm*therm),3.2*(1-.36*therm),Math.atan2(p[1]-previous[1],p[0]-previous[0]),10);
    previous=p;
   }
  }else{
   const age=t-f.wake;
   if(age<.6){const c=path.hotSpot(age/.60);(c[2]?front:diskRear).dot(c,palette.white,1-age/.60,10*g.sc,3*g.sc)}
   let old=path.wake(0,age);
   for(let j=1;j<=42;j++){
    const tail=j/42,c=path.wake(tail,age);
    (c[2]?front:diskRear).line(old,c,blendColor(a.rgb,palette.pearl,clamp(age/3.42)),.38*(1-.85*tail)*clamp(1-age/3.42),1.8*(1-.6*tail));old=c;
   }
  }
 }
}

// These few composited lights cross the DOM list and both sky renderers. Rear-side
// returns use the scene batch above until their tails have cleared the black hole.
const flightNodes=new Map();
function settleSelectionFlights(){
 world.flights.length=0;
 for(const group of flightNodes.values())group.remove();
 flightNodes.clear();
}
function paintFlightOverlay(t){
 for(const [arc,group] of flightNodes){
  if(!world.flights.some(f=>f.arc===arc&&!arc.behind)){group.remove();flightNodes.delete(arc)}
 }
 for(const f of world.flights){
  const arc=f.arc;if(!arc||arc.behind)continue;
  let group=flightNodes.get(arc);
  if(!group){
   group=document.createElement('div');
   const color=apps[f.i].rgb.map(v=>Math.round(v*255)),hot=color.map(v=>Math.floor(.6*v+102));
   for(let i=0;i<=flightTrailCount;i++){
    const head=i===flightTrailCount,r=head?11:2+i*.45,n=document.createElement('i');
    n.style.cssText='position:absolute;left:-'+r+'px;top:-'+r+'px;width:'+2*r+'px;height:'+2*r+'px;border-radius:50%;display:none';
    const ink=head?hot:color,alpha=head?1:.07*i;
    const glow='radial-gradient(circle closest-side,rgba('+ink+','+alpha+') 0%,rgba('+ink+','+.32*alpha+') 25%,rgba('+ink+',0) 100%)';
    n.style.background=(head?'radial-gradient(circle,#fff 0 1px,transparent 1.4px),':'')+glow;
    group.append(n);
   }
   $('selection-flights').append(group);flightNodes.set(arc,group);
  }
  flightLights(arc,t,(p,i)=>{const n=group.children[i];n.style.display='block';n.style.transform='translate('+p[0]+'px,'+p[1]+'px)'});
 }
}
