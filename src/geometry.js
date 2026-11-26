const anchors=[[.114,.56],[.324,.82],[.519,.46],[.550,.79],[.271,.43],[.044,.76],[.668,.55],[.395,.62],[.174,.91],[.606,.70],[.078,.42],[.708,.47],[.467,.87],[.236,.63],[.372,.94],[.680,.89]];
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const palette={ice:rgb('#cfe1ff'),gold:rgb('#ffcd91'),white:[1,1,1],red:rgb('#ff5a32'),orange:rgb('#ffb469'),pearl:rgb('#ffe9c4'),blue:rgb('#dce8ff'),stellar:rgb('#79dffa')};
const beacons=[[0,0,1.35,rgb('#b2d8ff')],[-11,-7.5,1.12,rgb('#dde5ff')],[12,10,1.32,rgb('#ffca96')],[-20,16,1.02,rgb('#96cbfe')]];
const spectra=['#ffb07a','#fff1d6','#cfe0ff'].map(rgb);
function resetHeat(a){a.band=0;a.pendingBand=-1;a.heatAt=-10;a.heatFrom=spectra[0];a.tide=new Tween(0)}
apps.forEach(a=>{a.rgb=rgb(a.color);a.seed=hash(a.path);resetHeat(a)});
function starTemperature(a,normalized,t){
 const band=normalized<1/3?0:normalized<2/3?1:2;
 const prior=blendColor(a.heatFrom,spectra[a.band],clamp((t-a.heatAt)/1.2));
 if(band===a.band)a.pendingBand=-1;
 else if(band!==a.pendingBand){a.pendingBand=band;a.pendingAt=t}
 else if(t-a.pendingAt>=3){a.heatFrom=prior;a.heatAt=t;a.band=band;a.pendingBand=-1}
 return prior;
}
const sequence=random(0x21109),fixedField=Array.from({length:630},()=>({x:sequence(),y:sequence(),z:sequence(),p:sequence()*TAU,c:sequence()}));
const dustSeeds=Array.from({length:560},()=>({a:sequence()*TAU,r:sequence(),p:sequence(),s:sequence(),tw:.7+sequence()*2.4}));
class Batch{
 constructor(){this.data=new Float32Array(12*4096);this.count=0}
 put(x,y,ex,ey,c,a,r,h,kind,inner=0){if(a<.003||r<=.001)return;let n=12*this.count++;if(n+12>this.data.length){const expanded=new Float32Array(this.data.length*2);expanded.set(this.data);this.data=expanded}
 const b=this.data;b[n]=x;b[n+1]=y;b[n+2]=ex;b[n+3]=ey;b[n+4]=c[0];b[n+5]=c[1];b[n+6]=c[2];b[n+7]=a;b[n+8]=r;b[n+9]=h;b[n+10]=kind;b[n+11]=inner}
 line(p,q,c,a,width=1){this.put(p[0],p[1],q[0],q[1],c,a,width*.5+.42,0,0)}
 ribbon(p,q,c,alpha,width,startShear,endShear){this.put(p[0],p[1],q[0],q[1],c,alpha,width*.5+.42,startShear,-1,endShear)}
 dot(p,c,a,r,h=r,kind=1){this.put(p[0],p[1],0,0,c,a,r,h,kind)}
 oval(p,c,a,r,h,angle,kind){this.put(p[0],p[1],Math.cos(angle),Math.sin(angle),c,a,r,h,kind)}
 ring(p,c,a,r,thickness=1){if(r>0)this.put(p[0],p[1],0,0,c,a,r,r,4,1-Math.min(.98,thickness/r))}
}
const geometry={natural:new Batch(),rear:new Batch(),diskRear:new Batch(),front:new Batch(),stars:[],starStart:new Uint32Array(apps.length),starEnd:new Uint32Array(apps.length),chart:null};
const cTilt=.981627183447664,sTilt=.190808995376545,outer=77*.90,inner=22;
const riverContact=.55,streamOrbit=.99,streamPlunge=.11,streamDiskTime=streamOrbit+streamPlunge;
// AccretionCamera projects the disk, optical image and jet from different depth planes.
function makeCamera(lookX,lookY,slope,affine=false){
 const roll=lookX*Math.PI*8/180,pitch=-lookY*Math.PI*8/180,cr=Math.cos(roll),sr=Math.sin(roll),cp=Math.cos(pitch),sp=Math.sin(pitch);
 function rotate(x,y,z){const x1=cr*x+sr*z,z1=-sr*x+cr*z,y2=cp*y-sp*z1;return [cr*x1-sr*y2,sr*x1+cr*y2,sp*y+cp*z1]}
 const kx=sTilt*slope,ky=cTilt*slope,a=rotate(1,0,kx),b=rotate(0,1,ky),az=affine?0:(kx-a[2])/235,bz=affine?0:(ky-b[2])/235,det=a[0]*b[1]-a[1]*b[0];
 return {inverse:new Float32Array([b[1]/det,-a[1]/det,(bz*a[1]-az*b[1])/det,-b[0]/det,a[0]/det,(az*b[0]-bz*a[0])/det,0,0,1]),
 derivative(x,y,dx,dy){const z=1+az*x+bz*y,k=(az*dx+bz*dy)/z;
  return [(a[0]*dx+b[0]*dy-(a[0]*x+b[0]*y)*k)/z,(a[1]*dx+b[1]*dy-(a[1]*x+b[1]*y)*k)/z]},
 project(x,y){const z=1+az*x+bz*y;return [(a[0]*x+b[0]*y)/z,(a[1]*x+b[1]*y)/z]},depth:(x,y)=>a[2]*x+b[2]*y};
}
function blendColor(a,b,v){return [mix(a[0],b[0],v),mix(a[1],b[1],v),mix(a[2],b[2],v)]}
function interpolate(a,b,t){return [mix(a[0],b[0],t),mix(a[1],b[1],t)]}
function cubic(a,b,c,d,t){let s=1-t;return [s*s*s*a[0]+3*s*s*t*b[0]+3*s*t*t*c[0]+t*t*t*d[0],s*s*s*a[1]+3*s*s*t*b[1]+3*s*t*t*c[1]+t*t*t*d[1]]}
function unit(a,b){const x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y)||1;return [x/l,y/l]}
function diskScale(g){return g.sc*Math.max(.045,world.mass)*(1-.34*Math.abs(world.switchGesture)*world.reveal)}
// The seed, its prominence and its milestone corona share the body's transform.
function stellarBodyPose(t){
 const still=switchReduced.matches||switchContrast.matches;
 const relit=world.death>=0, ignition=relit?t-world.death-world.deathTerminal-.35:0;
 const resting=world.phase==='off'&&(!relit||ignition>=.30);
 const phase=resting&&!still?(Math.max(0,relit?ignition-.30:t-world.phaseAt)%6)/6:0;
 const breath=.5-.5*Math.cos(phase*TAU);
 let scale=1,opacity=1;
 if(resting&&!still){
  scale=(.95+.12*breath)*(1-.32*Math.abs(world.switchGesture));opacity=.82+.18*breath;
 }else if(relit&&world.phase==='off'&&!still){
  const fade=smooth(0,.30,ignition);scale-=.05*fade;opacity-=.18*fade;
 }
 return {scale:world.starSize*scale,bodyScale:scale,opacity:world.star*opacity,phase,
         prominence:resting&&!still?(relit?1-(1-clamp((ignition-.30)/.08))**3:1):0};
}
function diskAxes(x,y){return [cTilt*x+sTilt*y,-sTilt*x+cTilt*y]}
function orbitalPhase(a,t){return TAU*(a.seed%1000)/1000+t*(.024+(a.i%4)*.008)}
function accretionPath(star,g,angle,r,orbitBlend,windowAngle=angle){
 const G=[g.gx,g.gy],sc=diskScale(g),camera=geometry.camera.disk;
 function disk(rad,a){const blend=clamp((outer-rad)/(outer-48)),mid=mix(3.9,4.9,blend),flat=mix(.127,.15,blend);
 const laneX=rad*Math.cos(a),laneY=mid+flat*rad*Math.sin(a),[x,y]=camera.project(...diskAxes(laneX,laneY));
 const nodeMid=mix(3.9,4.9,clamp((outer-Math.abs(laneX))/(outer-48)));
 return [G[0]+sc*x,G[1]+sc*y,camera.depth(...diskAxes(laneX,laneY-nodeMid))>=0,clamp(-laneX/35,-1,1)]}
 const E=disk(outer,angle),direction=unit(star,G),start=[star[0]+2.2*r*direction[0],star[1]+2.2*r*direction[1]];
 const rim=diskAxes(outer*Math.cos(angle),3.9+.127*outer*Math.sin(angle));
 const tangent=diskAxes(-outer*Math.sin(angle),.127*outer*Math.cos(angle));
 const projected=camera.derivative(...rim,...tangent);
 const chord=[G[0]+sc*rim[0]-start[0],G[1]+sc*rim[1]-start[1]],distance=Math.hypot(...chord);
 const startX=((start[0]-G[0])*cTilt-(start[1]-G[1])*sTilt)/sc;
 const margin=Math.min(23,.32*Math.max(0,-outer-startX));
 // Window lanes land beyond the left limb. An orbiting source lands on its own side.
 const windowLead=orbitBlend===1?0:(outer*Math.cos(windowAngle)+outer+margin)/Math.max(.001,-outer*Math.sin(windowAngle));
 const orbitLead=clamp(.27*distance/Math.max(1,sc*Math.hypot(...tangent)),.38,2.1);
 const lead=mix(windowLead,orbitLead,orbitBlend);
 const towardX=direction[0]*cTilt-direction[1]*sTilt;
 const windowTravel=clamp(sc*(-outer-margin-startX)/Math.max(.01,towardX),0,distance);
 const travel=.40*mix(windowTravel,distance,orbitBlend);
 // Map the native cubic's first handle with the same chord/tangent basis as the disk.
 // The star stays fixed and the last handle follows the exact projected rim derivative.
 const dx=E[0]-start[0],dy=E[1]-start[1],det=chord[0]*tangent[1]-chord[1]*tangent[0];
 let fx=direction[0]*travel,fy=direction[1]*travel;
 let correctionX=0,correctionY=0,joinStart=1;
 if(Math.abs(det)>.08*distance*Math.hypot(...tangent)){
  const along=(fx*tangent[1]-fy*tangent[0])/det,across=(chord[0]*fy-chord[1]*fx)/det;
  fx=along*dx+across*projected[0];fy=along*dy+across*projected[1];
 }else if(distance>.001){
  const along=(fx*chord[0]+fy*chord[1])/(distance*distance);
  fx+=along*(dx-chord[0]);fy+=along*(dy-chord[1]);
  // The native near-collinear fallback transports the entire cubic by its chord.
  // Preserve that silhouette and match the rim velocity only in the final subcurve.
  const alongTangent=(tangent[0]*chord[0]+tangent[1]*chord[1])/(distance*distance);
  correctionX=sc*lead*(tangent[0]+alongTangent*(dx-chord[0])-projected[0]);
  correctionY=sc*lead*(tangent[1]+alongTangent*(dy-chord[1])-projected[1]);
  const difference=Math.hypot(correctionX,correctionY);
  if(difference>.002)joinStart=1-Math.min(1,1.8/difference);
  else correctionX=correctionY=0;
 }
 const c1=[start[0]+fx,start[1]+fy],c2=[E[0]-sc*lead*projected[0]-correctionX,E[1]-sc*lead*projected[1]-correctionY];
 function approachAt(u){
  const p=cubic(start,c1,c2,E,u);
  if(u>joinStart){const v=(u-joinStart)/(1-joinStart),weight=3*(1-u)*v*v;p[0]+=weight*correctionX;p[1]+=weight*correctionY}
  return [p[0],p[1],orbitBlend>0&&E[2],0];
 }
 function arrivalFraction(q,approach,orbit,turns){const v=TAU*turns*Math.sqrt(inner/outer)*approach/(3*orbit*lead);
  return v>3?Math.pow(q,v):q*q*(3-v+(v-2)*q)}
 return {approach:approachAt,joinStart,disk:(age,orbit=streamOrbit,plunge=streamPlunge,turns=1)=>{
 let u=age/orbit,rad,sweep;if(u<1){rad=mix(outer,inner,u*u);sweep=TAU*turns*u*Math.sqrt(inner/rad)}else{const end=clamp((age-orbit)/plunge);rad=inner-6*end;sweep=TAU*turns+1.1*end}return disk(rad,angle+sweep)},
 arrivalFraction,
 pose(age,approach,orbit=streamOrbit,plunge=streamPlunge,turns=1){if(age>=approach)return this.disk(age-approach,orbit,plunge,turns);
  return this.approach(arrivalFraction(clamp(age/approach),approach,orbit,turns))},
 hotSpot:u=>disk(outer,angle+TAU*u),wake:(tail,age)=>{const rad=mix(outer,inner+6,.55*tail+.22*clamp(age/3.42));return disk(rad,angle+TAU*(age*.62* Math.pow(outer/rad,1.5)-.68*tail))},entry:E};
}
function windowStarPosition(a,g){
 const [ax,ay]=anchors[a.i],sc=g.sc,wide=g.w+ (Math.min(g.w,(g.gx-g.x-77*sc-12)/.75)-g.w)*g.room,dy=g.gy-g.y;
 const x=g.x+ax*wide,y=g.y+(ay>.405?dy+(ay-.405)/.595*(g.h-dy):ay/.405*dy);
 return [x,y];
}
function appPosition(a,g,t,windowPoint,angle){
 const ring=.23+.055*(a.i%4);
 return [mix(windowPoint[0],g.screenW*.50+Math.cos(angle)*g.w*ring,g.o)+world.px.at(t)*4,mix(windowPoint[1],g.screenH*.49+Math.sin(angle)*g.h*ring*.68,g.o)+world.py.at(t)*3];
}
const dopplerBlue=rgb('#c2e2ff'),dopplerRed=rgb('#ff8966');
function diskInk(u,side){
 const heat=u<.45?blendColor(palette.orange,palette.pearl,u/.45):u<.9?blendColor(palette.pearl,palette.blue,(u-.45)/.45):blendColor(palette.blue,palette.red,(u-.9)/.1);
 return blendColor(heat,side>=0?dopplerBlue:dopplerRed,.16*Math.abs(side)*clamp(5*u));
}
function riverShear(a,b){
 return clamp((a[0]*b[1]-a[1]*b[0])/Math.max(.001,1+a[0]*b[0]+a[1]*b[1]),-3,3);
}
function drawRiver(path,hue,reveal){
 const nodes=[{point:path.approach(0),u:0}],approachEnd=clamp(reveal/riverContact);
 function add(point,u,front,onDisk){nodes.push({point,u,front,onDisk})}
 function sampleApproach(from,to,count){
  const end=Math.min(to,approachEnd);if(end<=from)return;
  const step=(to-from)/count;
  for(let i=1;i<=count;i++){const u=Math.min(end,from+i*step),p=path.approach(u);add(p,u,p[2],false);if(u>=end)break;}
 }
 sampleApproach(0,path.joinStart,Math.ceil(28*path.joinStart));
 sampleApproach(path.joinStart,1,Math.max(8,Math.ceil(28*(1-path.joinStart))));
 const diskEnd=clamp((reveal-riverContact)/(1-riverContact));
 const at=u=>path.disk(u*streamDiskTime);
 let former=0,side=path.entry[2];
 for(let i=1;i<=Math.ceil(120*diskEnd);i++){
  const u=Math.min(i/120,diskEnd),p=at(u);
  if(p[2]!==side){
   // Place a shared vertex exactly where the orbit crosses behind the disk.
   let lo=former,hi=u;for(let k=0;k<14;k++){const mid=(lo+hi)*.5;if(at(mid)[2]===side)lo=mid;else hi=mid}
   const cross=(lo+hi)*.5;if(cross-former>1e-8)add(at(cross),cross,side,true);
  }
  add(p,u,p[2],true);former=u;side=p[2];
 }
 let direction=nodes.length>1?unit(nodes[0].point,nodes[1].point):[0,0],startShear=0;
 for(let i=1;i<nodes.length;i++){
  const prior=nodes[i-1],next=nodes[i],u=((next.onDisk&&!prior.onDisk?0:prior.u)+next.u)*.5;
  const after=i+1<nodes.length?unit(next.point,nodes[i+1].point):direction;
  const turn=riverShear(direction,after),side=(prior.point[3]+next.point[3])*.5;
  const plunge=next.onDisk?clamp((u*streamDiskTime-streamOrbit)/streamPlunge):0;
  const width=next.onDisk?(.8+.26*Math.sin(Math.PI*u))*(1-plunge):mix(2.2,.8,u);
  const alpha=next.onDisk?.55*(1+.3*(side>=0?.25:.30)*side*clamp(5*u))*(1-plunge):mix(.30,.55,u);
  const color=next.onDisk?diskInk(u,side):blendColor(hue,palette.orange,u);
  const batch=next.front?geometry.front:next.onDisk?geometry.diskRear:geometry.rear;
  batch.ribbon(prior.point,next.point,color,alpha,width,startShear,-turn);
  startShear=turn;direction=after;
 }
}
function drawFlow(a,path,t,reveal,channelCount){
 let emitter=a.emitter;
 if(!emitter||t<emitter.last){
  emitter=a.emitter={motes:[],next:t,last:t,random:random(a.seed^0x3ab7)};
 }
 emitter.last=t;
 if(world.phase==='live'&&a.selected&&a.rate>0){
  const rate=Math.min(200/Math.max(1,channelCount),7+clamp(a.rate/5e6)*18);
  emitter.next=Math.max(t-.035,emitter.next);
  while(emitter.next<=t){
   emitter.motes.push({birth:emitter.next,approach:.9+.5*emitter.random(),radius:.8+.85*emitter.random()});
   emitter.next+=1/rate;
  }
 }else emitter.next=t;
 let kept=0;
 for(const mote of emitter.motes){
  // A traffic change affects future emissions. Airborne grains retain their own clock.
  const age=t-mote.birth,approach=mote.approach;if(age>=approach+streamDiskTime)continue;
  emitter.motes[kept++]=mote;
  const transit=age<approach,u=clamp((age-approach)/streamDiskTime);
  const progress=transit?riverContact*path.arrivalFraction(age/approach,approach,streamOrbit,1):riverContact+(1-riverContact)*u;
  if(progress>reveal)continue;
  const c=path.pose(age,approach),tip=path.pose(age+.0001,approach),angle=Math.atan2(tip[1]-c[1],tip[0]-c[0]);
  const color=transit?blendColor(a.rgb,palette.orange,age/approach):diskInk(u,c[3]);
  const size=2.7*mote.radius,alpha=.77*(1+(c[3]>=0?.25:.30)*c[3])*clamp(age/.1)*(1-clamp((u-.9)/.1));
  (c[2]?geometry.front:transit?geometry.rear:geometry.diskRear).oval(c,color,alpha,size*(1+2.4*u*u),size*(1-.36*u),angle,10);
 }
 emitter.motes.length=kept;
}
function matchName(a){const q=world.query.trim().toLowerCase();return !q||(a.name+' '+a.path).toLowerCase().includes(q)}
function makeGeometry(g,t){
 const {natural,rear,diskRear,front}=geometry;natural.count=rear.count=diskRear.count=front.count=0;geometry.chart=g;
 const ax=world.px.at(t),ay=world.py.at(t),G=[g.gx,g.gy],sw=g.screenW,sh=g.screenH;
 const tx=world.tiltX.at(t),ty=world.tiltY.at(t),affine=!renderer?.gl;
 if(!geometry.camera||tx!==geometry.camera.x||ty!==geometry.camera.y||affine!==geometry.camera.affine)geometry.camera={x:tx,y:ty,affine,disk:makeCamera(tx,ty,4.25,affine),photon:makeCamera(tx,ty,.42,affine),jet:makeCamera(tx,ty,-1/4.25,affine)};
 const limit=Math.min(fixedField.length,Math.round(220+sw*sh/4200));
 for(let i=0;i<limit;i++){const k=fixedField[i],r=.35+k.z*k.z*(k.z>.975?2.3:.9),brightness=(.20+.47*k.z)*(.86+.14*Math.cos(t*(.7+k.c)+k.p));
 const depth=k.z>.96?64:k.z>.75?32:14,p=[k.x*(sw+144)-72+ax*depth,k.y*(sh+144)-72+ay*depth];
 const C=k.c>.89?palette.gold:k.c>.60?palette.ice:palette.white;
 if(k.z>.963)natural.dot(p,C,.12+brightness*.15,r*4);
 natural.dot(p,C,brightness,r*1.2,r*1.2,3);}
 for(const k of world.clicks){const a=1-clamp((t-k.t)/1),pulse=smooth(0,.075,1-a);const p=[k.x*sw,k.y*sh];
 natural.dot(p,palette.ice,.75*a*pulse,17+8*(1-a));natural.dot(p,palette.white,a*pulse,8,10,2)}
 const ss=g.sc*(.5+.5*g.room);
 for(const [x,y,rad,color] of beacons){const b=[G[0]+ss*(x+7*ax)+2.8*world.star*g.sc,G[1]+ss*(y+5*ay)-2.1*world.star*g.sc];natural.dot(b,color,.68,rad*ss*3.8);natural.dot(b,color,.90,rad*ss,rad*ss,3)}
 const windowPoints=apps.map(a=>windowStarPosition(a,g)),phases=apps.map(a=>orbitalPhase(a,t));
 const points=apps.map((a,i)=>appPosition(a,g,t,windowPoints[i],phases[i]));geometry.stars=points;
 const bearings=windowPoints.map(p=>(p[1]-G[1])/Math.max(1,G[0]-p[0]));
 const sorted=apps.filter(a=>a.selected||a.link.at(t)>.004).sort((a,b)=>bearings[a.i]-bearings[b.i]||a.i-b.i);
 const paths=[];
 function pathFor(a){
  const i=a.i;if(paths[i])return paths[i];
  const slope=clamp(bearings[i]/.65),rank=Math.max(0,sorted.indexOf(a));
  const lower=sorted.length<2?slope:.70*rank/(sorted.length-1)+.30*slope;
  const windowAngle=3.75-.32*lower,orbitalAngle=phases[i]+.48;
  // Select one unwrapped arc for this camera transition, including passages through 2π.
  const turns=Math.round((orbitalPhase(a,world.obs.t)+.48-windowAngle)/TAU);
  const angle=g.o===0?windowAngle:g.o===1?orbitalAngle:mix(windowAngle+turns*TAU,orbitalAngle,g.o);
  return paths[i]=accretionPath(points[i],g,angle,mix(a.selected?2.3:1.1,2.05,g.o),g.o,windowAngle);
 }
 for(const a of apps){
 const p=points[a.i],sel=a.selection.at(t),tw=.86+.14*Math.cos(t*TAU/(2.6+(a.seed%221)/100)+(a.seed%100)/17),light=world.query&&!matchName(a)?.21:1;
 const heat=clamp(Math.log10(1+(a.rate||0))/6.4),size=(1.0+1.5*sel+.3*heat)*(1+.23*a.hover.at(t)),c=starTemperature(a,heat,t),alpha=light*(.40+.58*sel);
 const flowing=Number(a.selected&&world.phase==='live'&&a.rate>0);if(flowing!==a.tide.b)a.tide.to(flowing,.4,t);
 geometry.starStart[a.i]=front.count;
 const tide=a.tide.at(t),dir=Math.atan2(G[1]-p[1],G[0]-p[0]),rx=1+.18*tide,ry=1-.06*tide,breath=1+.06*(1-tw)/.28;
 if(sel>.005){front.oval(p,a.rgb,alpha*.50*sel,9*size*rx,9*size*ry,dir,8);
  for(let j=0;j<3;j++){const angle=t*TAU/(40+a.seed%31)+((a.seed>>>(j*8))%180)*Math.PI/180;front.oval(p,a.rgb,.10*sel*alpha,6*size,1.1*size,angle,8)}}
 front.oval(p,c,.86*alpha*tw,3.6*size*rx*breath,3.6*size*ry*breath,dir,8);
 const rays=Math.max(sel,a.hover.at(t));if(rays>.008){const len=size*(1+.35*heat)*breath;
  for(let j=0;j<4;j++){const minor=j>=2,angle=j===0?0:j===1?Math.PI/2:j===2?Math.PI/4:-Math.PI/4;front.oval(p,blendColor(palette.white,c,.19),alpha*tw*rays*(minor?.35:.90),len*(minor?2.2:j===0?5.2:4.2),size*(minor?.20:.32),angle,9)}}
 if(tide>.001){const tip=[p[0]+.80*size*Math.cos(dir),p[1]+.80*size*Math.sin(dir)];front.oval(tip,c,tide*alpha,1.4*size,.82*size,dir,9)}
 front.oval(p,c,alpha,1.15*size*rx,1.15*size*ry,dir,7);
 geometry.starEnd[a.i]=front.count;
 const reveal=clamp(a.link.at(t));
 if(reveal>.002 && (world.reveal||world.death>0)){
  const path=pathFor(a);
  drawRiver(path,a.rgb,reveal);
  drawFlow(a,path,t,reveal,sorted.length);
  if(reveal>riverContact){const tip=path.disk(.0001),p=path.entry,angle=Math.atan2(tip[1]-p[1],tip[0]-p[0]);
   (p[2]?front:diskRear).oval(p,palette.orange,(.32+.14*Math.sin(t*TAU*(7+a.i%5)))*clamp(a.rate/3e6),7*diskScale(g),2.6*diskScale(g),angle,10);}
 }else a.emitter=null;
 if(a.hover.at(t)>.008){const u=clamp(a.hover.at(t)),s=[clamp(p[0]+32,g.x+25,g.x+g.w-20),g.y+g.h],m1=[s[0]-13,s[1]-34],m2=[p[0]+28,p[1]+19];
  let old=s;for(let j=1;j<=24;j++){const loc=cubic(s,m1,m2,p,j/24*u);front.line(old,loc,a.rgb,u*.72,.85);old=loc}
  front.ring(p,a.rgb,u*.7,8+3*u,1.4);
 }
 }
 if(world.query){const matched=apps.filter(matchName);for(let i=1;i<matched.length;i++){const A=points[matched[i-1].i],B=points[matched[i].i];drawLink(front,A,B,palette.ice,world.searchInk.at(t),.54)}}
 for(const a of apps)if(a.oldSearchTo!=null){const q=a.oldSearch.at(t);if(q>.003)drawLink(front,points[a.i],points[a.oldSearchTo],palette.ice,q,.52);else a.oldSearchTo=null}
 for(const f of world.flights){const a=apps[f.i],path=pathFor(a),u=t-f.t,p=points[f.i];
  if(f.on && u<=1.68){const track=age=>{const v=path.pose(Math.max(0,age),.42,1.1,.16,1.75);if(f.from&&age<.42){const start=path.approach(0),k=1-smooth(0,.42,age);v[0]+=(f.from[0]-start[0])*k;v[1]+=(f.from[1]-start[1])*k}return v};
   let prev=track(u-.17);for(let j=1;j<=14;j++){let age=u-(1-j/14)*.17,c=track(age),color=blendColor(a.rgb,u>1.50?palette.red:palette.pearl,clamp(u/1.6));(c[2]?front:age<.42?rear:diskRear).line(prev,c,color,.22+.63*j/14,.6+4.2*j/14);prev=c}f.head=prev;
  }else if(f.on){const age=u-1.68;if(age<.6){const c=path.hotSpot(age/.60);(c[2]?front:diskRear).dot(c,palette.white,1-age/.60,10*g.sc,3*g.sc)}
    let old=path.wake(0,age);for(let j=1;j<=42;j++){const tail=j/42,c=path.wake(tail,age);(c[2]?front:diskRear).line(old,c,blendColor(a.rgb,palette.pearl,clamp(age/3.42)),.38*(1-.85*tail)*clamp(1-age/3.42),1.8*(1-.6*tail));old=c}
  }else{const q=clamp(u/.82),s=f.from||path.entry,b=[g.gx-g.sc*100,g.gy-g.sc*40],end=cubic(s,b,[p[0]+50,p[1]-22],p,q);f.head=end;front.dot(end,a.rgb,1-q,8);front.line(cubic(s,b,[p[0]+50,p[1]-22],p,Math.max(0,q-.075)),end,a.rgb,.85*(1-q),2.5)}
 }
 if(world.star>.001){const pose=stellarBodyPose(t),r=g.sc*.375*pose.scale,a=pose.opacity,tint=blendColor(palette.stellar,palette.gold,world.sky[1]+world.sky[2]);
 front.dot(G,tint,.30*a,39*r,33*r,6);front.dot(G,tint,.68*a,31.5*r,31.5*r,6);front.dot(G,tint,.83*a,14.7*r,14.7*r,6);
 front.line([G[0]-12.18*r,G[1]],[G[0]+12.18*r,G[1]],tint,.61*a,.62*r);front.line([G[0],G[1]-9.66*r],[G[0],G[1]+9.66*r],tint,.61*a,.62*r);
 front.dot(G,tint,a,4.2*r,4.2*r,3);front.dot(G,palette.white,.92*a,1.93*r,1.93*r,3);front.dot(G,palette.white,.93*a,16*r,13*r,5);}
 const birth=t-world.birth;
 if(birth>=0&&birth<1.7){const u=clamp((birth-.075)/1.32),reach=1.26*Math.hypot(Math.max(G[0],sw-G[0]),Math.max(G[1],sh-G[1]))+20;
  const R=1+(reach-1)*(1-Math.pow(1-u,1.32));front.ring(G,palette.gold,smooth(0,.065,u)*(1-smooth(.72,1,u))*.75,R,7);front.dot(G,palette.pearl,.85*smooth(0,.08,birth)*(1-smooth(.12,.55,birth)),85*g.sc);
  for(const k of dustSeeds){const s=clamp((birth-k.r*.54)/(.74+.30*k.p));if(s<=0||s>=1)continue;const reach=(1-s)*(1-s)*(Math.hypot(sw,sh)*(.65+.52*k.r)),r=(outer-10*k.r)*g.sc;
   const a=k.a+TAU*k.tw*(1-(1-s)**2),rx=reach+r,ry=reach+r*.13;const p=[G[0]+Math.cos(a)*rx,G[1]+Math.sin(a)*ry-Math.cos(a)*rx*.19];(Math.sin(a)>0?front:rear).line([p[0]+Math.sin(a)*4,p[1]-Math.cos(a)*2],p,k.p>.3?palette.gold:palette.ice,.82*Math.sin(Math.PI*s),.8+1.3*k.r);}
 }
 const death=t-world.death,term=world.deathTerminal;
 if(death>=0&&death<term+.73&&world.fromMass>.018){const remain=world.mass,heat=clamp(.12/Math.max(.002,remain*remain));const c=blendColor(palette.orange,palette.ice,1-remain);
  if(death<term){front.ring(G,c,heat*.70,Math.max(1,22.4*g.sc*remain),2.8*g.sc);
   for(let i=0;i<100;i++){const k=dustSeeds[i],age=(death*(1.4+1.6*k.s)+k.a)%1;if(k.r>heat+.12)continue;const r=g.sc*(22.4*remain+age*(16+60*k.s));front.dot([G[0]+Math.cos(k.a)*r,G[1]+Math.sin(k.a)*r],c,(1-age)*heat,2.4*g.sc);}
  }else{const e=death-term;front.dot(G,palette.blue,(1-smooth(.03,.095,e))*.92,90*g.sc);front.ring(G,palette.ice,(1-clamp(e/.42))*.8,140*g.sc*ease(e/.42),3*g.sc);
   if(e>.05&&e<.5)for(let i=0;i<24;i++){const k=dustSeeds[i],u=clamp((e-.05)/.42),r=g.sc*(46+24*k.r)*(1-u*u);front.dot([G[0]+r*Math.cos(k.a+u*3),G[1]+r*Math.sin(k.a+u*3)],palette.gold,Math.sin(Math.PI*u),2*g.sc);}}
 }
}
function drawLink(batch,A,B,c,u,alpha){if(u<.005)return;let prev=A;const d=B[0]-A[0],a=[A[0]+d*.32,A[1]-16],b=[B[0]-d*.24,B[1]+12];for(let j=1;j<=22;j++){const pt=cubic(A,a,b,B,j/22*clamp(u));batch.line(prev,pt,c,alpha,.8);prev=pt}}
world.searchInk=new Spring(0);
world.tiltX=new Spring();world.tiltY=new Spring();
