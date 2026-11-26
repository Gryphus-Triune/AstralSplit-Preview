// Desktop StellarDust uses one angular chart for the accretion plane and another for the optical rim.
const sectorCount=40;
const neighborSector=(index,step)=>index-index%sectorCount+(index%sectorCount+step+sectorCount)%sectorCount;
function addDustWeight(table,grain,weight){
 table[grain.sector]+=weight*(1-grain.fraction);
 table[neighborSector(grain.sector,1)]+=weight*grain.fraction;
}
function sectorMass(table,i){
 return table[i]+.52*(table[neighborSector(i,-1)]+table[neighborSector(i,1)])
                +.15*(table[neighborSector(i,-2)]+table[neighborSector(i,2)]);
}
function createFormationDust(){
 const samples=desktopRandom(0x51c08),weights=new Float64Array(80),normalization=new Float64Array(80),grains=[];
 let duration=0;
 for(let i=0;i<896;i++){
  const spread=samples()+samples()-1,angle=TAU*((i%6+.34+.64*spread)/6);
  const edge=(1.035+.13*samples())/Math.max(Math.abs(Math.cos(angle)),Math.abs(Math.sin(angle)));
  const sweep=4.85+2.85*samples()+.46*spread,optical=Math.floor(samples()*5)===0,material=samples();
  const radius=optical?24+7*material:27+49*material,flatten=optical?.88+.10*samples():.12+.035*samples();
  const mid=optical?-.6:4.25,start=25+440*samples(),end=angle+sweep;
  const flight=1300+385*samples()+685*(.5+.5*Math.cos(end-.4))+(optical?65:0);
  const glint=samples()**2.2,size=.30+.74*glint;
  const color=glint>.79?(i%5===0?4:3):glint>.34?2:Math.floor(samples()*4)===0?1:0;
  const dock=(end+1.52*sweep*92/flight)/TAU,bin=(dock-Math.floor(dock))*sectorCount;
  const sector=(optical?sectorCount:0)+Math.floor(bin),fraction=bin%1,weight=.55+glint;
  const grain={angle,edge,sweep,optical,radius,flatten,mid,start,flight,size,color,weight,sector,fraction};
  grains.push(grain);addDustWeight(weights,grain,weight);duration=Math.max(duration,start+flight+320);
 }
 for(let i=0;i<80;i++){const sum=sectorMass(weights,i);normalization[i]=sum>0?1/sum:0}
 return {grains,normalization,duration:duration/1000,levels:new Float32Array(80),arrived:new Float64Array(80)};
}
const formingDust=createFormationDust();
function depositAt(ms,updateSectors=true){
 const {grains,arrived,levels,normalization}=formingDust;
 if(updateSectors)arrived.fill(0);
 let total=0;
 for(const grain of grains){
  const dockAge=ms-grain.start-grain.flight;if(dockAge<=-65)continue;
  const deposit=smooth(-65,320,dockAge);total+=deposit;
  if(updateSectors)addDustWeight(arrived,grain,grain.weight*deposit);
 }
 const mean=total/grains.length;
 if(updateSectors)for(let i=0;i<levels.length;i++){
  const mass=normalization[i]?clamp(sectorMass(arrived,i)*normalization[i]):mean;
  levels[i]=mass*(1.52-.52*mass);
 }
 return mean;
}
// The same seeded landing times drive both the visible material and the first trace.
// Resolve the crossing once so a backgrounded tab can catch up without replaying it late.
function riverStartAge(){
 let lo=0,hi=formingDust.duration;
 for(let i=0;i<24;i++){const mid=(lo+hi)/2;if(depositAt(mid*1000,false)<.025)lo=mid;else hi=mid}
 return Math.max(.56,hi);
}
const firstRiver=riverStartAge();
const orbitPeriods=[7.8,3.65,5.15,22],orbitInitial=[18,139,72,-24].map(d=>d*Math.PI/180);
const coreMotion={birth:-999,death:-999,dustAt:-999,abortAt:-999,riverAt:-999,river:1,
 diskClock:0,spinAt:0,spinRate:0,gain:0,draining:false,mask:false,ringSize:1,lensHole:null,
 lensMass:null,starLight:null,flashAt:-999};
function resetCoreMotion(){
 Object.assign(coreMotion,{birth:-999,death:-999,dustAt:-999,abortAt:-999,riverAt:-999,river:1,
  diskClock:0,spinAt:0,spinRate:0,gain:0,draining:false,mask:false,ringSize:1,lensHole:null,lensMass:null,starLight:null,
  flashAt:-999,origin:null,originAt:-999,quanta:null,afterimage:null});
}
function orbitTime(t){
 const delta=Math.max(0,t-coreMotion.spinAt);
 return coreMotion.diskClock+coreMotion.spinRate*(coreMotion.spinRate===2?Math.min(delta,.22):delta);
}
function turnOrbits(t,rate){
 coreMotion.diskClock=orbitTime(t);coreMotion.spinAt=t;coreMotion.spinRate=rate;
}
function orbitAngles(t){
 const elapsed=orbitTime(t);return orbitPeriods.map((period,i)=>orbitInitial[i]+TAU*(elapsed%period)/period);
}
function riverProgress(age){
 if(age<=0)return 0;if(age>=2.25)return 1;
 if(Math.abs(age-1.25)<1e-10)return .55;
 return age<=1.25?.55*ease(age/1.25,.35,0,.75,.825):.55+.45*ease(age-1.25,.22,.15,.4,1);
}
function riversReady(){return world.phase==='live'&&world.ring>=.025&&world.mass>=1-1e-8}
function displayedRiver(app,t){
 const amount=app.link.at(t);
 return world.birth>=0&&world.birth===coreMotion.birth?Math.min(amount,coreMotion.river):amount;
}
function beginFormation(t){
 const resume=world.death>=0,shadow=world.reveal;
 coreMotion.afterimage=resume?{t,elapsed:t-world.death,terminal:world.deathTerminal,mass:world.mass}:null;
 Object.assign(world,{fromMass:world.mass,fromRing:world.ring,fromRoom:world.room,fromStar:world.star,
  fromStarSize:world.starSize,fromShadow:shadow,birth:t,death:-999});
 Object.assign(coreMotion,{birth:t,death:-999,dustAt:t,abortAt:-999,riverAt:-999,river:0,draining:false,
  gain:1,mask:true,ringSize:1,resume,lensFrom:coreMotion.lensMass??.0625,lensHoleFrom:coreMotion.lensHole??0,
  starLightFrom:coreMotion.starLight??1});
 formingDust.levels.fill(0);turnOrbits(t,1);setPhase('live',t);setSky(2,t);
}
function beginEvaporation(t){
 // A canceled handshake can leave an older evaporation still in progress.
 if(world.birth<0&&(world.death>=0||world.reveal===0))return;
 advanceCore(t);
 for(const app of apps){const visible=displayedRiver(app,t);app.link.to(0,.4,t);app.link.a=visible}
 Object.assign(world,{fromMass:world.mass,fromRing:world.ring,fromStar:world.star,fromStarSize:world.starSize,
  fromRoom:world.room,fromShadow:world.reveal,death:t,birth:-999});
 const draining=coreMotion.mask,thermal=draining?.15:.12;
 Object.assign(coreMotion,{death:t,birth:-999,draining,thermal,abortAt:draining?t:-999,
  startGain:coreMotion.gain,lensFrom:coreMotion.lensMass??world.mass,lensHoleFrom:coreMotion.lensHole??world.reveal,
  starLightFrom:coreMotion.starLight??1});
 world.deathTerminal=thermal+.93*Math.max(.35,world.fromMass);
 coreMotion.quanta=evaporationGrains(thermal,world.deathTerminal,world.fromMass);
 turnOrbits(t,2);
}
function advanceCore(t){
 const core=coreMotion;
 if((switchReduced.matches||switchContrast.matches)&&(world.birth>=0||world.death>=0)){
  const live=world.birth>=0;
  Object.assign(world,{mass:+live,room:+live,reveal:+live,ring:+live,star:+!live,starSize:live?.045:1,birth:-999,death:-999});
  resetCoreMotion();for(const app of apps)app.link.to(+(live&&app.selected),0,t);
  return;
 }
 if(world.birth>=0&&core.birth===world.birth){
  const age=Math.max(0,t-world.birth),travel=age>=.56?1:age===0?0:ease(age/.56,.36,0,.23,1);
  const collapse=smooth(0,.40,travel),start=core.resume?world.fromMass:.045;
  world.mass=mix(start,1,travel);world.star=world.fromStar*(1-collapse);
  world.starSize=mix(world.fromStarSize,.045,collapse);world.reveal=mix(world.fromShadow,1,smooth(0,.43,travel));
  world.room=mix(world.fromRoom,1,smooth(.46,1,travel));
  const style=smooth(0,.4,travel);
  core.lensMass=mix(core.lensFrom,1,travel);core.lensHole=mix(core.lensHoleFrom,1,style);core.starLight=mix(core.starLightFrom,1,style);
  core.mask=age<formingDust.duration;core.ringSize=1;core.gain=1;
  world.ring=core.mask?depositAt(age*1000):1;
  if(age>=firstRiver){
   if(core.riverAt<0){
    core.riverAt=world.birth+firstRiver;
    for(const app of apps)if(app.selected)app.link.to(1,0,core.riverAt);
   }
   core.river=riverProgress(t-core.riverAt);
  }
 }else if(world.death>=0&&core.death===world.death){
  const a=Math.max(0,t-world.death),terminal=world.deathTerminal,after=a-terminal;
  const frac=clamp((a-core.thermal)/(terminal-core.thermal)),remaining=Math.cbrt(1-frac);
  world.mass=world.fromMass*remaining;
  world.reveal=after>=0?0:mix(world.fromShadow,1,smooth(0,core.thermal,a));
  world.room=world.fromRoom*(1-smooth(.03,.46,after));
  core.mask=core.draining&&a<.15;
  if(core.mask){
   core.ringSize=1;core.gain=core.startGain*(1-smooth(0,.15,a));world.ring=depositAt((t-core.dustAt)*1000)*core.gain;
  }else{
   core.ringSize=world.fromMass*(1-.4*clamp(a/.22));core.gain=core.draining?0:world.fromRing*(1-smooth(0,.22,a));world.ring=core.gain;
  }
  const fire=after-.35;
  world.star=fire<=0?world.fromStar*(1-smooth(0,core.thermal,a)):smooth(0,.16,fire);
  world.starSize=fire<=0?world.fromStarSize:1-.8*Math.exp(-11.7*fire)*(Math.cos(19.7*fire)+11.7/19.7*Math.sin(19.7*fire))*(1-smooth(.78,1,fire/.38));
  const visible=1-smooth(.84,1,frac);
  core.lensMass=frac<1?core.lensFrom*remaining:.0625*world.star;
  core.lensHole=frac<1?core.lensHoleFrom*visible:0;
  core.starLight=frac>=1?world.star:core.lensHoleFrom<1?core.starLightFrom*visible:0;
  if(after>=0)core.flashAt=world.death+terminal;
 }
}
function currentDisk(t){
 const active=(world.birth>=0&&world.birth===coreMotion.birth)||(world.death>=0&&world.death===coreMotion.death);
 return {mask:active&&coreMotion.mask,gain:active?coreMotion.gain:world.ring,
  size:active?coreMotion.ringSize:Math.max(.045,world.mass),angles:orbitAngles(t)};
}
const heatMasses=[1,.70,.45,.28,.15,.05];
const heatColors=[[122,30,18],[255,90,42],[255,180,94],[255,240,207],[207,225,255],[169,184,255]].map(c=>c.map(n=>n/255));
function heatStop(m){
 let i=0;while(i<heatMasses.length-2&&m<heatMasses[i+1])i++;
 return [i,clamp((heatMasses[i]-m)/(heatMasses[i]-heatMasses[i+1]))];
}
function evaporationGrains(thermal,terminal,mass){
 const random=desktopRandom(22417),grains=[];let credit=0;
 for(let ms=thermal*1000;ms<terminal*1000;ms+=2){
  const m=mass*Math.cbrt(1-(ms-thermal*1000)/((terminal-thermal)*1000));
  credit+=.002*Math.min(220,14/Math.max(.0001,m*m));if(credit<1)continue;credit--;
  const lifetime=.38+.24*random(),theta=TAU*random(),speed=(60+80*random())/Math.sqrt(Math.max(.02,m));
  const [i,f]=heatStop(Math.round(31*m)/31);
  grains.push({t:ms*.001,m,dx:Math.cos(theta),dy:Math.sin(theta),lifetime,speed,size:.66+.56*random(),
   color:heatColors[i].map((v,j)=>mix(v,heatColors[i+1][j],f))});
 }
 return grains;
}
function makeReturningGas(){
 const sample=desktopRandom(30918);
 return Array.from({length:24},(_,i)=>({angle:(i+.6*sample())*TAU/24,r:46+24*sample(),turn:1.4+.8*sample(),
  delay:.07*sample(),size:.65+.65*sample(),color:(i%4===0?[255,208,153]:i%3===0?[182,179,250]:[163,212,255]).map(v=>v/255)}));
}
const returningGas=makeReturningGas();
function paintEvaporation(g,t){
 const {front}=geometry,G=[g.gx,g.gy],motion=coreMotion;
 let elapsed=t-world.death,terminal=world.deathTerminal,mass=world.mass,gain=1;
 if(world.death<0){
  const saved=motion.afterimage,age=saved?t-saved.t:1;
  if(saved&&age>=0&&age<.15){
   elapsed=saved.elapsed;terminal=saved.terminal;mass=saved.mass;gain=1-ease(age/.15);
  }else gain=0;
 }
 if(gain&&elapsed>=0&&elapsed<terminal+.73&&motion.quanta){
  const heat=mass>0?Math.min(1,.12/(mass*mass))*smooth(motion.thermal,motion.thermal+.1,elapsed):0;
  if(heat>0){const [i,f]=heatStop(mass);for(const [color,strength] of [[i,1-f],[i+1,f]]){
   const alpha=heat*strength*gain*(color===0?.25:1);
   front.oval(G,heatColors[color],alpha,34*g.sc*mass,32*g.sc*mass,0,11);
  }}
  for(const q of motion.quanta){
   const age=elapsed-q.t;if(age<=0||age>=q.lifetime)continue;
   const u=age/q.lifetime,alpha=smooth(0,.07,u)*(1-smooth(.35,1,u))*gain,d=q.speed*age;
   const p=[G[0]+(22*q.m*g.sc+d)*q.dx,G[1]+(20.9*q.m*g.sc+d)*q.dy];
   front.dot(p,q.color,alpha,1.5*q.size*g.sc);
  }
  const after=elapsed-terminal-.05;
  if(after>0&&after<.42)for(const k of returningGas){
   const u=clamp((after-k.delay)/(.42-k.delay)),s=u*u,angle=k.angle+k.turn*s,cs=Math.cos(angle),sn=Math.sin(angle);
   const alpha=smooth(0,.17,u)*(1-smooth(.79,1,u))*gain,r=k.r*(1-s)*g.sc;
   const p=[G[0]+r*cs,G[1]+.70*r*sn],dir=Math.atan2(.70*(-sn+k.turn*(1-s)*cs),-cs-k.turn*(1-s)*sn);
   const w=k.size*(1+1.7*s)*g.sc;
   front.oval(p,k.color,.76*alpha,3.2*w,1.55*k.size*g.sc,dir,1);
   front.oval(p,k.color,.88*alpha,.78*w,.6*k.size*g.sc,dir,3);
  }
 }
 const flashAge=t-motion.flashAt;if(motion.flashAt<0||flashAge<0||flashAge>=.42)return;
 // Freeze the escaping wave in window coordinates even when the chart starts shrinking.
 if(motion.originAt!==motion.flashAt||!motion.origin){
  motion.originAt=motion.flashAt;motion.origin=[g.gx,g.gy,g.sc];
 }
 const [x,y,s]=motion.origin,P=[x,y];
 const flash=flashAge<.03?flashAge/.03:flashAge<.09?1-ease((flashAge-.03)/.06,.2,0,.3,1):0;
 front.dot(P,[.624,.757,1],.85*flash,42*s,39*s,6);front.dot(P,[.84,.92,1],flash,21*s,18*s,6);
 front.dot(P,palette.ice,.80*flash,24*s,15*s,5);front.dot(P,palette.white,flash,5*s,5*s);
 const progress=flashAge/.42,R=140*s*ease(progress,.18,0,.28,1);
 front.ring(P,[.624,.757,1],.8*(1-ease(progress,.28,.1,.55,1)),R,.018*R);
}
function dustPoint(grain,g,age){
 const u=clamp(age/grain.flight),rest=1-u,wide=rest*Math.sqrt(rest)*(1+.32*u);
 const angle=grain.angle+grain.sweep*u*(.48+.52*u)+(age>grain.flight?1.52*grain.sweep*92/grain.flight*(1-Math.exp(-(age-grain.flight)/92)):0);
 const cs=Math.cos(angle),sn=Math.sin(angle);
 const [dx,dy]=diskAxes(grain.radius*cs,grain.mid+grain.radius*grain.flatten*sn);
 const camera=grain.optical?geometry.camera.photon:geometry.camera.disk,projected=camera.project(dx,dy);
 return [mix(g.gx+projected[0]*g.sc,g.screenW*(1+grain.edge*cs)/2,wide),
  mix(g.gy+projected[1]*g.sc,g.screenH*(1+grain.edge*sn)/2,wide),
  camera.depth(dx-sTilt*grain.mid,dy-cTilt*grain.mid)];
}
const dustPigments=[[224,165,119],[210,192,196],[255,205,144],[255,237,204],[220,235,255]].map(c=>c.map(n=>n/255));
const dustAlpha=[164/255,176/255,219/255,1,1];
function drawFormationDust(g,t){
 if(!coreMotion.mask||coreMotion.dustAt<0||coreMotion.gain<=0)return;
 const elapsed=(t-coreMotion.dustAt)*1000;
 for(const grain of formingDust.grains){
  const age=elapsed-grain.start,dockAge=age-grain.flight;if(age<=0||dockAge>=320)continue;
  const fade=smooth(0,110,age)*(1-smooth(28,320,dockAge)),u=clamp(age/grain.flight);
  const p=dustPoint(grain,g,age),old=dustPoint(grain,g,Math.max(0,age-14));
  const dx=p[0]-old[0],dy=p[1]-old[1],length=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
  const width=g.sc*grain.size*Math.sqrt(fade)*(.78+.32*u)/2;
  const tail=Math.min(1.25*length,g.sc*(.8+grain.size*(2+7.4*smooth(.24,.88,u)))/2);
  const batch=grain.optical||p[2]<=0?geometry.rear:geometry.front,ink=dustPigments[grain.color],gain=coreMotion.gain*world.reveal;
  if(grain.color>=2){
   batch.oval(p,dustPigments[2],gain*.122,width*2.65,width*3.55,angle,1);
   if(length>.001)batch.line([p[0]-(width+tail)*dx/length,p[1]-(width+tail)*dy/length],p,ink,.31*gain,width*1.36);
  }
  batch.oval(p,ink,dustAlpha[grain.color]*gain,width,width*1.27,angle,1);
 }
}
// Canvas uses the same two angular charts; only the 192 x 144 alpha field changes.
// A material is masked in the neutral plane before its camera is applied.
function makeCanvasExposure(){
 const width=192,height=144,mask=document.createElement('canvas');
 mask.width=width;mask.height=height;
 const ctx=mask.getContext('2d'),pixels=ctx.createImageData(width,height),n=width*height;
 const plane=new Uint8Array(n),rim=new Uint8Array(n),pp=new Float32Array(n),rp=new Float32Array(n),mixing=new Float32Array(n);
 for(let i=0;i<n;i++){
  const x=-99+(i%width+.5)*198/width,y=-79+(Math.floor(i/width)+.5)*158/height;
  const u=cTilt*x-sTilt*y,v=sTilt*x+cTilt*y;
  const bin=(angle)=>{const turns=angle/TAU;return (turns-Math.floor(turns))*sectorCount};
  const a=bin(Math.atan2((v-4.25)/.14,u)),b=bin(Math.atan2((v+.6)/.94,u));
  plane[i]=Math.floor(a);rim[i]=sectorCount+Math.floor(b);pp[i]=a%1;rp[i]=b%1;
  mixing[i]=1-smooth(7,14,Math.abs(v-4.25));pixels.data.fill(255,4*i,4*i+3);
 }
 return ()=>{
  const levels=formingDust.levels;
  for(let i=0;i<n;i++){
   const a=plane[i],b=rim[i];
   const disk=mix(levels[a],levels[neighborSector(a,1)],pp[i]),optical=mix(levels[b],levels[neighborSector(b,1)],rp[i]);
   pixels.data[4*i+3]=Math.round(mix(optical,disk,mixing[i])*255);
  }
  ctx.putImageData(pixels,0,0);return mask;
 };
}
let canvasDustMask,canvasDiskTile;
function canvasOrbit(ctx,img,r,flat,y,angle,opacity,half){
 ctx.save();ctx.rotate(-11*Math.PI/180);ctx.translate(0,y);ctx.scale(1,flat);
 if(half){ctx.beginPath();ctx.rect(-r-1,half<0?-r-1:0,2*r+2,r+1);ctx.clip()}
 ctx.rotate(angle);ctx.globalAlpha*=opacity;ctx.drawImage(img,-r,-r,2*r,2*r);ctx.restore();
}
function paintCanvasCore(ctx,g,t,batch){
 const disk=currentDisk(t),a=disk.angles,sc=g.sc*(1-.34*Math.abs(world.switchGesture)*world.reveal),scale=sc*disk.size;
 const camera=geometry.camera,plate=(c,name)=>c.drawImage(artImages[name],-87,-56.34285,174,112.6857);
 const mask=disk.mask&&disk.gain>0&&world.ring>0?(canvasDustMask??=makeCanvasExposure())():null;
 function layer(cam,draw){
  if(disk.gain<=0||scale<=0||world.ring<=0)return;
  ctx.save();ctx.translate(g.gx,g.gy);ctx.scale(scale,scale);
  ctx.transform(...cam.project(1,0),...cam.project(0,1),0,0);ctx.globalAlpha*=disk.gain*world.reveal;
  if(mask){
   const tile=canvasDiskTile??=document.createElement('canvas');
   const density=Math.min(6,Math.max(1,Math.ceil(scale*surface.density)));
   if(tile.width!==198*density){tile.width=198*density;tile.height=158*density}
   const c=tile.getContext('2d');c.setTransform(density,0,0,density,99*density,79*density);c.clearRect(-99,-79,198,158);
   draw(c);c.globalCompositeOperation='destination-in';c.drawImage(mask,-99,-79,198,158);c.globalCompositeOperation='source-over';
   ctx.drawImage(tile,-99,-79,198,158);
  }else draw(ctx);
  ctx.restore();
 }
 layer(camera.photon,c=>{
  c.save();c.rotate(a[3]);c.globalAlpha*=.35;c.drawImage(artImages['lens-arcs'],-59,-59,118,118);c.restore();
  plate(c,'ring-emission');canvasOrbit(c,artImages['photon-flow'],33.2,.95,-.5,a[2],.47,0);
 });
 function plasma(c,half){
  canvasOrbit(c,artImages['accretion-flow'],77,.127,3.9,a[0],.91,half);
  canvasOrbit(c,artImages['accretion-flow'],48,.15,4.9,a[1],.91,half);
 }
 layer(camera.disk,c=>plasma(c,-1));
 batch(geometry.diskRear);ctx.save();ctx.translate(g.gx,g.gy);ctx.scale(sc*world.mass,sc*world.mass);
 ctx.globalAlpha*=world.reveal;plate(ctx,'black-hole');ctx.restore();
 layer(camera.disk,c=>{plate(c,'front-disk');plasma(c,1);drawCanvasDiskTraffic(c,t,'disk')});
 if(trafficState.flare(t)[3]>0)layer(camera.jet,c=>drawCanvasDiskTraffic(c,t,'jet'));
}
