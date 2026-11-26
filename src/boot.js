let renderer=null,glFailure='',lastLayout='',frameId=0,ready=false,labelsKey='',lastTray=-1,contextLost=false;
const surface={x:0,y:0,w:752,h:733,scale:1,density:1,sw:0,sh:0};
function stageSize(){const desk=$('desk');return [desk.clientWidth,desk.clientHeight]}
function normalFrame(){const [w,h]=stageSize(),margin=w<600?6:16;
 const sc=world.zoomed?Math.min(1,w/752):Math.min(1,(w-margin*2)/752,(h-62)/733);
 const ww=world.zoomed?w/sc:752,hh=world.zoomed?(h-46)/sc:733;
 return {x:(w-ww*sc)/2+world.shiftX,y:(h-44-hh*sc)/2+world.shiftY,w:ww,h:hh,s:sc};}
function targetRect(kind){
 const icon=$(kind).querySelector('canvas:not([hidden]),img:not([hidden])');
 const r=icon.getBoundingClientRect();
 return [r.left+r.width/2,r.top+r.height/2];
}
function where(t){const normal=normalFrame(),[w,h]=stageSize(),o=world.obs.at(t);let s=mix(normal.s,Math.min(1,w/752),o);
 return {x:mix(normal.x,0,o),y:mix(normal.y,0,o),w:mix(normal.w,w/s,o),h:mix(normal.h,h/s,o),s};}
function moveWindow(t){const f=where(t),[sw,sh]=stageSize(),shell=world.shell;let alpha=1;
 let x=f.x,y=f.y,scale=f.s;
 if(shell instanceof WindowFlight){
   const dpr=window.devicePixelRatio||1, frame=shell.sample(t,f,dpr);
   const center=shell.outgoing?frame.head:[frame.cx,frame.cy];
   scale*=frame.scale;
   x=center[0]/dpr-f.w*scale/2;y=center[1]/dpr-f.h*scale/2;alpha=frame.opacity;
 }else if(shell){
   const u=clamp((t-shell.at)/shell.duration);
   const phase=shell.kind==='launch'?u:1-u;const v=clamp((phase-.555)/.445),rem=1-v,expand=1-(1+4*v)*rem**4;
   scale*=Math.max(.001,expand);x+=f.w*(f.s-scale)/2;y+=f.h*(f.s-scale)/2;alpha=smooth(.555,.735,phase);
   if(shell.trayOnly)alpha=0;
  if(u>=1){if(shell.kind==='quit'){world.exited=true;world.visible=false;world.hiddenKind='quit';$('tray').hidden=true;world.preview=-1}
   else{world.visible=true;world.hiddenKind=''}world.shell=null;}
 }
 if(!world.visible&&!world.shell)alpha=0;
 Object.assign(surface,{x,y,w:f.w,h:f.h,scale:Math.max(.0001,scale),baseScale:f.s,density:Math.max(.3,window.devicePixelRatio*f.s),sw,sh});
 const box=$('window');box.inert=!!(world.exited||!world.visible||world.shell?.hiding||alpha===0);
 box.classList.toggle('in-flight',shell instanceof WindowFlight);
 box.style.width=f.w+'px';box.style.height=f.h+'px';box.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';box.style.opacity=String(alpha);box.style.borderRadius=(10*(1-world.obs.at(t)))+'px';box.style.pointerEvents=alpha<.02?'none':'';
 return f;
}
let trayCatchAt=-Infinity;
function finishWindowFlight(flight,t,landed){
 world.visible=!flight.hiding;world.hiddenKind=flight.hiding?flight.kind:'';world.shell=null;
 if(flight.hiding)world.preview=-1;
 trayCatchAt=landed&&flight.hiding&&flight.kind==='tray'?t:-Infinity;
 requestFrame(); // retire the last presented overlay even when the scene goes to sleep
}
function aimWindowFlight(kind,hiding,t){
 let flight=world.shell;
 if(flight instanceof WindowFlight)flight.aim(hiding,t,kind);
 else world.shell=flight=new WindowFlight(kind,hiding,t);
 world.visible=true;world.hiddenKind='';trayCatchAt=-Infinity;
 if(switchReduced.matches||switchContrast.matches)finishWindowFlight(flight,t,false);
 requestFrame();
}
function startShell(kind){
 if(world.exited||world.shell?.kind==='quit')return;
 const t=time();cancelHeldControls();closeMenus();
 if(kind==='quit'){
   const trayOnly=!!world.hiddenKind;
   if(world.desired)startTransition(false);
   world.shell={kind,at:t,hiding:true,trayOnly,duration:trayOnly?1.52:1.12};requestFrame();
 }else if(!world.hiddenKind)aimWindowFlight(kind,true,t);
}
function restoreShell(){
 closeMenus();if(world.exited){relaunch();return}
 if(!world.hiddenKind&&!world.shell?.hiding)return;
 const kind=world.hiddenKind||world.shell.kind;
 if(kind==='tray'||kind==='task')aimWindowFlight(kind,false,time());
}
function relaunch(){const t=time();world.exited=false;world.visible=true;world.hiddenKind='';world.desired=false;world.phase='off';world.birth=world.death=-999;world.mass=world.room=world.reveal=world.ring=0;world.star=world.starSize=1;world.total=0;world.milestones.fill(-1);world.flights=[];world.clicks=[];world.preview=-1;world.obs.to(0,0,t);world.chrome.to(1,0,t);world.observing=world.zoomed=false;world.details=false;$('details-content').hidden=true;world.shiftX=world.shiftY=0;world.skyTarget=0;world.sky.set([1,0,0,0,0]);world.skyFrom=[1,0,0,0,0];world.skyT=-50;
 for(const a of apps){a.selected=[2,6,8].includes(a.i);a.bytes=a.rate=0;a.change=-99;a.oldSearchTo=null;a.hover.snap(0);resetHeat(a);a.link.to(0,0,t);a.selection.snap(+a.selected);clearRemoval(a);uiRows.get(a.i).classList.remove('lit')}
 world.px.snap(0);world.py.snap(0);world.switchGesture=world.up=world.down=0;world.query='';$('search').value='';updateSearch();selectTab('all');world.sort='memory';setSortFace('memory',false);$('sort-glider').style.transform='translateX(calc(100% + 4px))';
 for(const opt of sortPanel.querySelectorAll('button'))opt.setAttribute('aria-checked',String(opt.dataset.sort==='memory'));
 world.hover=-1;world.vpn='星云自动识别';$('vpn').textContent='VPN 网卡 ﹀';$('details-button').setAttribute('aria-expanded','false');$('details-button').querySelector('i').style.transform='';$('tray').hidden=false;document.body.classList.remove('observing');$('observe-label').textContent='星海观测';$('observe').setAttribute('aria-pressed','false');renderRows();syncSwitches();updateStatus();
 world.shell={kind:'launch',hiding:false,at:t,duration:1.13};requestFrame()}
function setObserving(on){if(world.observing===on)return;const t=time();world.observing=on;
 // A menu can be opened again with Home in the observatory. An active preview
 // remains visible across this camera movement until explicitly cleared/closed.
 resetSortEntrance();clearTimeout(sortTimer);sortTimer=0;$('sort').setAttribute('aria-expanded','false');
 for(const e of [sortPanel,$('vpn-menu'),$('history')])e.hidden=true;
 if(on){world.chrome.to(0,.18,t);world.obs.to(1,.48,t+.13,[.32,0,.14,1])}
 else{world.obs.to(0,.45,t,[.35,0,.19,1]);world.chrome.to(1,.22,t+.45)}
 document.body.classList.toggle('observing',on);$('observe-label').textContent=on?'退出观测':'星海观测';$('observe').title=on?'退出观测；触屏长按可打开特效菜单':'星海观测';$('observe').setAttribute('aria-pressed',on);requestFrame()}
let skyPointer=null;
function localPoint(e){const r=$('window').getBoundingClientRect();return [(e.clientX-r.left)*surface.w/r.width,(e.clientY-r.top)*surface.h/r.height]}
function hitStar(p){let best=-1,d=13;geometry.stars.forEach((v,i)=>{const m=Math.hypot(v[0]-p[0],v[1]-p[1]);if(m<d){best=i;d=m}});return best}
function initPointer(){const target=$('sky-input');
 $('window').addEventListener('pointermove',e=>{const p=localPoint(e),g=geometry.chart;world.px.to(clamp(p[0]/surface.w*2-1,-1,1),8);world.py.to(clamp(p[1]/surface.h*2-1,-1,1),8);
 if(g){world.tiltX.to(clamp((p[0]-g.x)/g.w*2-1,-1,1),8);world.tiltY.to(clamp((p[1]-g.y)/g.h*2-1,-1,1),8)}},{passive:true});
 $('window').addEventListener('pointerleave',()=>{world.px.to(0,8);world.py.to(0,8);world.tiltX.to(0,8);world.tiltY.to(0,8)});
 target.onpointerdown=e=>{if(e.button!==0)return;target.setPointerCapture(e.pointerId);skyPointer={id:e.pointerId,p:localPoint(e),cx:e.clientX,cy:e.clientY}};
 target.onpointermove=e=>{if(e.pointerType!=='touch')setHover(hitStar(localPoint(e)))};
 target.onpointerleave=()=>setHover(-1);target.onpointercancel=()=>{skyPointer=null};
 target.onpointerup=e=>{if(!skyPointer||e.pointerId!==skyPointer.id)return;const p=localPoint(e),click=Math.hypot(e.clientX-skyPointer.cx,e.clientY-skyPointer.cy)<8;skyPointer=null;if(!click)return;const idx=hitStar(p);if(idx>=0){setHover(idx);const r=uiRows.get(idx);if(!world.observing&&r.isConnected)smoothScroll(r.offsetTop-list.clientHeight*.42)}
 else world.clicks.push({x:p[0]/surface.w,y:p[1]/surface.h,t:time()});};
 let drag=null;const cap=$('caption');cap.addEventListener('pointerdown',e=>{if(e.target!==cap||world.observing||e.button!==0)return;drag=[e.clientX,e.clientY,world.shiftX,world.shiftY];cap.setPointerCapture(e.pointerId)});
 cap.addEventListener('pointermove',e=>{if(!drag)return;world.shiftX=clamp(drag[2]+e.clientX-drag[0],-surface.sw*.34,surface.sw*.34);world.shiftY=clamp(drag[3]+e.clientY-drag[1],-surface.sh*.26,surface.sh*.30);world.px.to(clamp((e.clientX-drag[0])/85,-1,1),8)});
 cap.onpointerup=cap.onpointercancel=()=>{drag=null};
 window.addEventListener('blur',()=>{$('window').classList.add('unfocused');for(const b of buttons.values())if(b.pointer!==null)b.cancel()});window.addEventListener('focus',()=>$('window').classList.remove('unfocused'));
}
function paintLabels(g,t){const wrap=$('star-labels');
 for(const a of apps){let el=labels.get(a.i);if(!el){el=document.createElement('span');el.className='star-label';el.textContent=a.name;labels.set(a.i,el);wrap.append(el)}
 const show=a.selected||world.hover===a.i||(world.query&&matchName(a));let opacity=show?world.query&&!matchName(a)?.25:.93:0;
 if(!a.selected&&world.hover===a.i)opacity=Math.max(.2,a.hover.at(t));el.hidden=!show;if(!show)continue;const p=geometry.stars[a.i];el.style.left=p[0]+'px';el.style.top=p[1]+'px';el.style.opacity=String(opacity)}
 let caption=$('core-name');if(!caption){caption=document.createElement('span');caption.id='core-name';caption.className='star-label core';wrap.append(caption)}
 const rest=[g.gx-31,g.gy+40*g.sc/2+1],C=[g.gx-31,Math.min(g.y+g.h-15,g.gy+52*g.sc+1)];caption.style.left=mix(rest[0],C[0],g.room)+'px';caption.style.top=mix(rest[1],C[1],g.room)+'px';caption.textContent=world.phase==='preparing'?'恒星 / 等待':world.mass>.32?'黑洞 / TUN':'恒星 / 待命';
}
let lastTraffic=0;const chartSeries=[new Float32Array(52),new Float32Array(52)];
function traffic(t){if(t-lastTraffic<.09)return;lastTraffic=t;const cv=$('traffic'),ctx=cv.getContext('2d');ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,157,43);const live=world.phase==='live';
 [world.up,world.down].forEach((rate,i)=>{const ar=chartSeries[i];ar.copyWithin(0,1);ar[51]=live?rate/8e6:0;let base=12+21*i;ctx.font='10px "Segoe UI", sans-serif';ctx.fillStyle='#c4cddd';ctx.fillText(i?'上联':'TUN',0,base);ctx.strokeStyle=i?'#dfb29c':'#b4cfe8';ctx.globalAlpha=.77;ctx.beginPath();
 if(live){for(let j=0;j<52;j++){const x=34+j*1.35,y=base-2-clamp(ar[j])*9;(j?ctx.lineTo:ctx.moveTo).call(ctx,x,y)}ctx.stroke();ctx.fillStyle=i?'#ffd7c1':'#d2ecff';ctx.beginPath();ctx.arc(103,base-2-clamp(ar[51])*9,1.6,0,TAU);ctx.fill()}
 ctx.globalAlpha=1;ctx.fillStyle='#d8dee9';ctx.textAlign='right';ctx.fillText(live?(rate/1e6).toFixed(1)+' MB/s':'–',151,base);ctx.textAlign='left';});}
let lastTaskFrame=-2,skipTaskBirth=-1,traySize=32,trayRequested=32,lastCatchStep=0;
function trayArt(t){
 const catching=t-trayCatchAt,glint=!switchReduced.matches&&!switchContrast.matches&&catching>=0&&catching<.62?Math.round(10*Math.sin(Math.PI*catching/.62)):0;
 if(glint!==lastCatchStep){lastCatchStep=glint;$('tray').querySelector('canvas').style.filter=glint?'brightness('+(1+.025*glint)+')':''}
 const pixels=24*(window.devicePixelRatio||1),want=[16,20,24,28,32,36,40,48,56,64,80].find(n=>n>=pixels)||80;
 if(want!==trayRequested){trayRequested=want;loadImage('notification-'+want).then(im=>{artImages['notification-'+want]=im;if(want===trayRequested){traySize=want;lastTray=-1;requestFrame()}}).catch(()=>{})}
 const b=t-world.birth,d=t-world.death,live=world.phase==='live';if(!world.visible||world.shell?.hiding)skipTaskBirth=world.birth;
 const taskFrame=live&&skipTaskBirth!==world.birth&&b>=0&&b<2?Math.floor(b*8):-1;
 if(taskFrame!==lastTaskFrame){lastTaskFrame=taskFrame;const task=$('task'),cv=task.querySelector('canvas');cv.hidden=taskFrame<0;task.querySelector('img').hidden=taskFrame>=0;
 if(taskFrame>=0){const im=artImages['task-sweep'],sz=im.width/4,c=cv.getContext('2d');if(cv.width!==sz)cv.width=cv.height=sz;c.clearRect(0,0,sz,sz);c.drawImage(im,(taskFrame%4)*sz,Math.floor(taskFrame/4)*sz,sz,sz,0,0,sz,sz)}}
 let tile=0;if(live)tile=b<.60?289+Math.min(34,Math.floor(35*b/.60)):1+Math.floor(((b-.6)%4.8)/4.8*288);
 else if(d>=0&&d<.5&&world.fromMass>.01)tile=324+Math.min(28,Math.floor(29*d/.50));const sheet=artImages['notification-'+traySize];if(tile===lastTray||!sheet)return;lastTray=tile;
 const cv=$('tray').querySelector('canvas'),n=traySize;if(cv.width!==n)cv.width=cv.height=n;const c=cv.getContext('2d');c.clearRect(0,0,n,n);c.drawImage(sheet,(tile%17)*n,Math.floor(tile/17)*n,n,n,0,0,n,n);}
let transitCtx,hadTransit=false;
function transit(t){
 const cv=$('transit'),s=world.shell;if(!s){if(hadTransit){transitCtx.setTransform(1,0,0,1,0,0);transitCtx.clearRect(0,0,cv.width,cv.height);hadTransit=false}return}hadTransit=true;const w=surface.sw,h=surface.sh,d=window.devicePixelRatio;
 if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}const c=transitCtx||(transitCtx=cv.getContext('2d'));c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);c.lineCap='round';
 if(s instanceof WindowFlight){drawWindowFlight(c,s);return}
 const v=clamp((t-s.at)/s.duration),home=where(t),C=[home.x+home.w*home.s/2,home.y+home.h*home.s/2],G=s.trayOnly?[w/2,h/2]:C;
 let phase=s.kind==='launch'?v:1-v;let tray=s.trayOnly?targetRect('tray'):null;
 if(tray&&v<.47){let q=v/.47;c.globalCompositeOperation='lighter';for(let i=0;i<270;i++){const k=dustSeeds[i],u=clamp((q-k.r*.26)/(.70+k.s*.12));if(!u||u>=1)continue;const A=[tray[0]-w*(.12+.3*k.r),tray[1]-h*.78*k.s],B=[G[0]+Math.cos(k.a)*110,G[1]+Math.sin(k.a)*94];const p=cubic(tray,A,B,G,u),p0=cubic(tray,A,B,G,Math.max(0,u-.025));c.strokeStyle='rgba(255,208,151,'+(.60*Math.sin(Math.PI*u))+')';c.beginPath();c.moveTo(...p0);c.lineTo(...p);c.stroke()}phase=.55*q}
 else if(tray)phase=.55*(1-(v-.47)/.53);
 c.globalCompositeOperation='lighter';const count=470,reach=Math.hypot(w,h)*.79;
 for(let i=0;i<count;i++){const k=dustSeeds[i],begin=k.r*.14,end=.52+k.s*.19,u=(phase-begin)/(end-begin);if(u<=0||u>=1)continue;
 const path=p=>{p+=((k.p-.5)*.6)*p*(1-p);const r=1-p*(.72+p*(.65-.37*p)),near=1-r,angle=k.a+(k.tw-.9)*near*(.32+.68*near);return [G[0]+r*reach*(.82+k.s*.55)*Math.cos(angle),G[1]+r*reach*(.65+k.p*.5)*Math.sin(angle)]};
 const pt=path(u),tail=path(Math.max(0,u-(.009+k.p*.045)*(1-smooth(.90,1,u))));c.strokeStyle=(i%5===0?'rgba(169,216,255,':'rgba(255,210,157,')+Math.min(.8,Math.sin(Math.PI*u)*(.2+k.r*.64))+')';c.lineWidth=.45+.85*k.s;c.beginPath();c.moveTo(...tail);c.lineTo(...pt);c.stroke()}
 const e=smooth(.105,.527,phase)*(1-smooth(.56,.735,phase));if(e>0){const R=58+36*e;const grad=c.createRadialGradient(...G,0,...G,R);grad.addColorStop(0,'rgba(255,251,230,'+e+')');grad.addColorStop(.11,'rgba(255,194,119,'+(.9*e)+')');grad.addColorStop(.29,'rgba(210,142,100,'+(.33*e)+')');grad.addColorStop(1,'transparent');c.fillStyle=grad;c.fillRect(G[0]-R,G[1]-R,2*R,2*R);c.strokeStyle='rgba(255,235,192,'+e+')';c.beginPath();c.arc(...G,3+5*e,0,TAU);c.stroke()}
 c.globalCompositeOperation='source-over';
}
function requestFrame(){if(!frameId&&ready&&!document.hidden)frameId=requestAnimationFrame(render)}
let frameProblem=false;
function render(ms){frameId=0;const t=ms*.001,dt=world.last?Math.min(.15,Math.max(0,t-world.last)):0;world.last=t;
 if(world.shell instanceof WindowFlight&&(switchReduced.matches||switchContrast.matches))finishWindowFlight(world.shell,t,false);
 advance(t,dt);moveWindow(t);trayArt(t);
 const flight=world.shell instanceof WindowFlight?world.shell:null;
 try{if((world.visible||world.shell)&&(!flight||flight.frame.opacity>0)){const g=chartLayout(surface.w,surface.h,t),key=[g.listTop.toFixed(3),g.statusH,surface.w,surface.h].join('/');
 if(key!==lastLayout){$('apps').style.top=g.listTop+'px';$('status').style.height=g.statusH+'px';lastLayout=key;updateScrollbar()}
 const chrome=clamp(world.chrome.at(t));$('window').style.setProperty('--chrome',String(chrome));for(const e of document.querySelectorAll('.chrome')){e.classList.toggle('no-chrome',chrome<.001);e.inert=chrome<.001}
 if(world.scrollActive){const y=world.scroll.at(t);list.scrollTop=y;if(Math.abs(y-world.scroll.goal)<.35){list.scrollTop=world.scroll.goal;world.scrollActive=false}}
 makeGeometry(g,t);renderer.render(g,t,!world.shell&&Math.abs(world.obs.at(t)-world.obs.b)<.001);paintLabels(g,t);traffic(t);
 }transit(t);
 if(flight?.finished)finishWindowFlight(flight,t,true);
 }catch(e){if(!frameProblem){frameProblem=true;console.error(e);toast('绘制出现问题，请重新打开页面。',5000)}}
 if(!world.exited||world.shell){if(world.visible||world.shell||t-trayCatchAt<.62)requestFrame();else scheduleTray()}
}
let trayTimer;function scheduleTray(){clearTimeout(trayTimer);if(!document.hidden&&!world.exited)trayTimer=setTimeout(requestFrame,world.phase==='live'?65:220)}
function toast(text,ms=2400){const n=$('notice');n.textContent=text;n.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>n.hidden=true,ms)}
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frameId);frameId=0;clearTimeout(trayTimer)}else{world.last=time();requestFrame()}});
window.addEventListener('resize',()=>requestFrame());
async function main(){
 try{await Promise.all(textureNames.map(async n=>artImages[n]=await loadImage(n)))}catch(e){toast('内嵌素材未能解码，请用完整的 HTML 文件重新打开。',60000);return}
 function compatibility(reason){glFailure=reason;$('sky').hidden=true;$('fallback').hidden=false;renderer=fallbackRenderer($('fallback'));toast('当前使用兼容绘制，部分光效以静帧显示。',3800)}
 try{renderer=new SkyRenderer($('sky'))}catch(e){compatibility(String(e));console.warn('WebGL compatibility:',String(e))}
 $('sky').addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;compatibility('context lost');requestFrame()});
 $('sky').addEventListener('webglcontextrestored',()=>{try{renderer=new SkyRenderer($('sky'));$('sky').hidden=false;$('fallback').hidden=true;contextLost=false;glFailure='';requestFrame()}catch(e){compatibility(String(e))}});
 prepareSwitchOptics();initializeUI();initPointer();world.shell={kind:'launch',hiding:false,at:time(),duration:1.13};ready=true;requestFrame();
}
main();
