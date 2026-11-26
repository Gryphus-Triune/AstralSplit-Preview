// Two adapter counters sampled with the same cadence as MainUi.Stellar.
const trafficCapacity = 28, trafficInterval = 1.1;
const trafficIdle = [[255,218,185],[176,196,222]];
function makeTrafficRow(idle) {
 return {history:[], from:idle.slice(), to:idle.slice(), changed:-Infinity};
}
class TrafficHistory {
 constructor(){ this.reset(); }
 reset(){
  this.rows=trafficIdle.map(makeTrafficRow);
  this.lastSample=-Infinity; this.previous=null; this.mean=[0,0];
  this.lastFlare=-Infinity; this.side=1;
  this.limbs=[new Tween(),new Tween()]; this.active=false; this.dirty=true;
 }
 tint(row,t){
  const p=ease((t-row.changed)/.52);
  return row.from.map((v,i)=>Math.round(mix(v,row.to[i],p)));
 }
 push(t,tunnel,physical,motion=true){
  this.lastSample=t; this.active=true; this.dirty=true;
  [tunnel,physical].forEach((sample,i)=>{
   const row=this.rows[i],valid=sample && [sample.up,sample.down].every(v=>Number.isFinite(v)&&v>=0);
   const point=valid?{up:sample.up,down:sample.down,total:sample.up+sample.down}:null;
   row.history.push(point);
   if(row.history.length>trafficCapacity)row.history.shift();
   const ratio=point?.total?point.up/point.total:0;
   const color=point?.total?[250-133*ratio,144+57*ratio,107+147*ratio].map(Math.trunc):trafficIdle[i];
   if(color.some((v,j)=>v!==row.to[j])){
    row.from=motion?this.tint(row,t):color.slice();row.to=color.slice();row.changed=motion?t:-Infinity;
   }
  });
  const valid=this.rows[0].history.at(-1),rates=valid?[valid.up,valid.down]:[0,0];
  for(let i=0;i<2;i++){
   const limb=this.limbs[i],target=.68*clamp(Math.log1p(rates[i]/4096)/Math.log(480));
   if(target!==limb.b)limb.to(target,motion?(target>limb.at(t) ? .760 : .960):0,t,[.35,0,.35,1]);
  }
  if(valid && this.previous && motion && t-this.lastFlare>=2.6){
   const gains=rates.map((rate,i)=>{
    const baseline=Math.max(this.previous[i],this.mean[i]),gain=rate-baseline;
    return gain>=96*1024 && rate>=2.25*baseline?gain:0;
   });
   if(Math.max(...gains)>0){this.lastFlare=t;this.side=gains[0]>=gains[1]?1:-1;}
  }
  this.mean=rates.map((rate,i)=>valid && this.previous ? .76*this.mean[i]+.24*rate : rate);
  this.previous=valid?rates:null;
 }
 flare(t){
  const age=t-this.lastFlare;
  if(age<0 || age>=.760 || switchReduced.matches || switchContrast.matches)return [this.side,0,1,0];
  const pulse=age<.134?.96*ease(age/.134,.18,0,.24,1):.96*(1-ease((age-.134)/.626,.2,0,.4,1));
  const jets=age<.120?.22*ease(age/.120,.2,0,.3,1):.22*(1-ease((age-.120)/.480,.2,0,.4,1));
  return [this.side,pulse,.12+.88*ease(age/.73),age>=.60?0:jets];
 }
}
const trafficState=new TrafficHistory();
function adapterSample(up,down,directUp,directDown){
 // Physical traffic includes the simulated encrypted tunnel transport and direct applications.
 return [{up,down},{up:directUp+up*1.04,down:directDown+down*1.04}];
}
function transferPulse(age,offset,period){
 const p=(age+offset)%period;
 return smooth(0,.22,p)*(1-smooth(1.46,1.98,p));
}
function advanceTraffic(t,dt){
 const live=world.phase==='live',age=Math.max(0,t-world.birth);
 let up=0,down=0,directUp=0,directDown=0;
 for(const a of apps){
  let sent=0,received=0;
  if(live){
   const clock=age+a.i*.41,load=(.55+.45*Math.sin(clock*.67+a.i))*(.6+.4*Math.cos(clock*1.72+a.i*.97));
   const capacity=1.6e6+(a.i%5)*1.13e6,split=.30+.13*Math.sin(clock*.53+a.i);
   // Each demo process sends and receives independently; brief transfers can qualify as native bursts.
   sent=capacity*(load*split+1.40*transferPulse(age,a.i*2.71+2.1,13+a.i%6));
   received=capacity*(load*(1-split)+1.78*transferPulse(age,a.i*1.33+4.2,17+a.i%4));
   if(a.selected){up+=sent;down+=received;}else{sent*=.16;received*=.16;directUp+=sent;directDown+=received;}
  }
  a.sentRate=sent;a.receivedRate=received;a.rate=a.selected?sent+received:0;a.bytes+=a.rate*dt;
 }
 world.up=up;world.down=down;world.total+=(up+down)*dt;
 if(live && t-trafficState.lastSample>=trafficInterval)
  trafficState.push(t,...adapterSample(up,down,directUp,directDown),!switchReduced.matches&&!switchContrast.matches);
 else if(!live && trafficState.active)trafficState.reset();
}
function formatAdapterRate(value){
 if(!Number.isFinite(value)||value<0)return '—';
 if(value<1000)return Math.round(value)+' B/s';
 const [unit,factor]=value<1e6?['KB',1e3]:value<1e9?['MB',1e6]:['GB',1e9];
 return Number((value/factor).toFixed(1))+' '+unit+'/s';
}
function traffic(t){
 const canvas=$('traffic'),w=canvas.clientWidth||157,h=canvas.clientHeight||43,dpr=window.devicePixelRatio||1;
 const pw=Math.max(1,Math.round(w*dpr)),ph=Math.max(1,Math.round(h*dpr));
 const resized=canvas.width!==pw||canvas.height!==ph, moving=trafficState.rows.some(row=>t-row.changed<.52);
 const contrast=switchContrast.matches;
 if(!resized && !moving && !trafficState.dirty && trafficState.lastContrast===contrast)return;
 if(resized){canvas.width=pw;canvas.height=ph;}
 trafficState.dirty=moving;trafficState.lastContrast=contrast;
 const ctx=canvas.getContext('2d');ctx.setTransform(pw/w,0,0,ph/h,0,0);ctx.clearRect(0,0,w,h);
 trafficState.rows.forEach((row,i)=>{
  const history=row.history,y=i*22,rgb=trafficState.tint(row,t).join(','),ink=contrast?'CanvasText':'#f5f5f7';
  const color=contrast?ink:'rgb('+rgb+')';
  const dot=(x,y,rx,ry,fill)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fillStyle=fill;ctx.fill();};
  ctx.textBaseline='top';ctx.textAlign='left';ctx.font='11px "Segoe UI Variable Text","Segoe UI","Microsoft YaHei UI",sans-serif';
  ctx.fillStyle=contrast?ink:'rgba(245,245,247,.68)';ctx.fillText(i?'上联':'TUN',0,y+1);
  const text=formatAdapterRate(history.at(-1)?.total);ctx.font='11px "Cascadia Mono",Consolas,monospace';
  ctx.fillStyle=ink;ctx.fillText(text,Math.max(84,w-ctx.measureText(text).width),y+1);
  const peak=Math.max(1024,...history.map(s=>s?.total??0)),base=y+18;
  const wash=ctx.createLinearGradient(0,y+3,0,base);wash.addColorStop(0,'rgba('+rgb+',.357)');wash.addColorStop(1,'rgba('+rgb+',0)');
  ctx.lineWidth=1.2;ctx.lineCap='round';let prev=null;
  history.forEach((sample,j)=>{
   if(!sample){prev=null;return;}
   const x=33+50*(trafficCapacity-history.length+j)/(trafficCapacity-1),py=y+14-10*clamp(sample.total/peak);
   if(prev){
    if(!contrast){ctx.fillStyle=wash;ctx.beginPath();ctx.moveTo(prev[0],prev[1]);ctx.lineTo(x,py);ctx.lineTo(x,base);ctx.lineTo(prev[0],base);ctx.fill();}
    ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(prev[0],prev[1]);ctx.lineTo(x,py);ctx.stroke();
   }else dot(x,py,.7,.7,color);
   if(j===history.length-1 && sample.total>0 && !contrast){dot(x,py,3.2,2.3,'rgba('+rgb+',.24)');dot(x,py,1.65,1.45,color);dot(x,py,.72,.65,'white');}
   prev=[x,py];
  });
 });
}


// The CPU fallback and WebGL use the same plume silhouette, gradients and paired jets.
function diskTrafficAtlas(){
 if(artImages['disk-traffic'])return artImages['disk-traffic'];
 const canvas=document.createElement('canvas'),resolution=4;
 canvas.width=3*48*resolution;canvas.height=104*resolution;
 const ctx=canvas.getContext('2d');
 const skin=new Path2D('M-7,1 C1,-6 8,-20 3,-38 C11,-26 10,-15 4,-7 C10,-10 13,-14 13,-18 C13,-8 6,-2 1,1 Z');
 const core=new Path2D('M-3,1 C1,-4 6,-13 6,-24 C9,-11 5,-4 2,0 Z');
 const jet=new Path2D('M-2.1,-3 Q-1,-23 0,-46 Q1,-23 2.1,-3 Z');
 const rgba=(color,alpha)=>'rgba('+color+','+alpha+')';
 function glow(color,alpha,rx,ry){
  ctx.save();ctx.scale(rx,ry);const gradient=ctx.createRadialGradient(0,0,0,0,0,1);
  for(const [offset,gain] of [[0,1],[.25,.32],[1,0]])gradient.addColorStop(offset,rgba(color,alpha*gain));
  ctx.fillStyle=gradient;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 for(let tile=0;tile<3;tile++){
  ctx.setTransform(resolution,0,0,resolution,(48*tile+24)*resolution,52*resolution);
  if(tile<2){
   const color=tile===0?'112,205,255':'255,120,82';
   glow(color,.94,16,6.5);
   const trail=ctx.createLinearGradient(0,-38,0,1);
   for(const [offset,alpha] of [[0,0],[.38,.38],[1,.9]])trail.addColorStop(offset,rgba(color,alpha));
   ctx.fillStyle=trail;ctx.fill(skin);ctx.fillStyle=rgba(color,.60);ctx.fill(core);
   glow('255,255,255',1,6,2);
  }else{
   ctx.rotate(-11*Math.PI/180);
   for(const sign of [1,-1]){
    ctx.save();ctx.scale(1,sign);
    const color=sign===1?'163,211,255':'255,181,141',beam=ctx.createLinearGradient(0,-46,0,-3);
    beam.addColorStop(0,rgba(color,0));beam.addColorStop(.52,rgba(color,.66));beam.addColorStop(1,'white');
    ctx.fillStyle=beam;ctx.fill(jet);ctx.restore();
   }
  }
 }
 return artImages['disk-traffic']=canvas;
}
function drawCanvasDiskTraffic(ctx,t,layer){
 const alpha=ctx.globalAlpha;
 const jet=layer==='jet',flare=trafficState.flare(t),[side,pulse,growth,jets]=flare;
 if(jet && jets<=0)return;
 ctx.save();
 if(!jet){
  for(const [i,key] of ['upload-glow','download-glow'].entries()){
   const light=trafficState.limbs[i].at(t);
   if(light>0){ctx.globalAlpha=alpha*light;ctx.drawImage(artImages[key],-87,-56.34285,174,112.6857);}
  }
 }
 if((jet?jets:pulse)>0){
  const tile=jet?2:side>0?0:1,atlas=diskTrafficAtlas(),w=atlas.width/3;
  if(!jet){ctx.translate(side*40,4-side*7.8);ctx.scale(side,growth);}
  ctx.globalAlpha=alpha*(jet?jets:pulse);
  ctx.drawImage(atlas,tile*w,0,w,atlas.height,-24,-52,48,104);
 }
 ctx.restore();
}
