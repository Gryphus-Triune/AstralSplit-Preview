// The software path uses the original release's poster plates and aperture geometry.
const canvasSpike=new Path2D('M-16 0Q-2 -.8 0 -13Q.7 -1.2 15 0Q1 .8 0 12Q-.8 1 -16 0Z');
function paintCanvasBatch(ctx,B,start=0,end=B.count){for(let i=start;i<end;i++){const v=B.data,n=i*12,color=[v[n+4],v[n+5],v[n+6]].map(x=>Math.round(x*255)).join(' '),c='rgb('+color+')',x=v[n],y=v[n+1],r=v[n+8],h=v[n+9],kind=v[n+10];ctx.strokeStyle=ctx.fillStyle=c;ctx.globalAlpha=clamp(v[n+7]);ctx.beginPath();
  if(kind===-1){const ex=v[n+2],ey=v[n+3],dx=ex-x,dy=ey-y,len=Math.hypot(dx,dy);if(!len)continue;
   const ux=dx/len,uy=dy/len,half=r-.42,overlap=Math.min(.2,len*.1),ax=x-ux*overlap,ay=y-uy*overlap,bx=ex+ux*overlap,by=ey+uy*overlap;
   const sx=half*(ux*h-uy),sy=half*(uy*h+ux),end=v[n+11],tx=half*(ux*end-uy),ty=half*(uy*end+ux);
   ctx.moveTo(ax+sx,ay+sy);ctx.lineTo(bx+tx,by+ty);ctx.lineTo(bx-tx,by-ty);ctx.lineTo(ax-sx,ay-sy);ctx.closePath();ctx.fill()}
  else if(kind===0){ctx.moveTo(x,y);ctx.lineTo(v[n+2],v[n+3]);ctx.lineWidth=Math.max(.4,2*r-.75);ctx.stroke()}
  else if(kind===4){ctx.lineWidth=Math.max(.5,r*(1-v[n+11]));ctx.arc(x,y,r,0,TAU);ctx.stroke()}
  else if(kind===2||kind===5){ctx.save();ctx.translate(x,y);ctx.scale(r/16,h/13);ctx.fill(canvasSpike);ctx.restore()}
  else if(kind===6||kind===1||kind===8||kind===10){ctx.save();ctx.translate(x,y);if(kind===8||kind===10)ctx.rotate(Math.atan2(v[n+3],v[n+2]));ctx.scale(r,h||r);const glow=ctx.createRadialGradient(0,0,0,0,0,1);glow.addColorStop(0,c);glow.addColorStop(.25,'rgb('+color+' / .32)');glow.addColorStop(1,'rgb('+color+' / 0)');ctx.fillStyle=glow;ctx.fillRect(-1,-1,2,2);ctx.restore()}
  else if(kind===7||kind===9){ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(v[n+3],v[n+2]));ctx.scale(r,h);if(kind===7){const glow=ctx.createRadialGradient(0,0,0,0,0,1);glow.addColorStop(0,'white');glow.addColorStop(.85,c);glow.addColorStop(1,'rgb('+color+' / .6)');ctx.fillStyle=glow;ctx.arc(0,0,1,0,TAU)}else{ctx.moveTo(-1,0);ctx.quadraticCurveTo(-.1,-.3,0,-1);ctx.quadraticCurveTo(.1,-.3,1,0);ctx.quadraticCurveTo(.1,.3,0,1);ctx.quadraticCurveTo(-.1,.3,-1,0)}ctx.fill();ctx.restore()}
  else{ctx.ellipse(x,y,r,Math.max(.1,h),0,0,TAU);ctx.fill()}}ctx.globalAlpha=1}
function fallbackRenderer(canvas){
 const ctx=canvas.getContext('2d'),batch=B=>paintCanvasBatch(ctx,B);
 function rays(f){const beam=f.i===1,count=beam?2:12,s=f.unit,reach=f.frame[1]*s*1.12,x=f.C[0]-(beam?.018*s:0),y=f.C[1]+(beam?.008*s:0);
  for(let i=0;i<count;i++){const a=beam?-.6954+i*Math.PI:i*TAU/count+.14*Math.sin(i*5.2),root=beam?.055:f.frame[3]>.5?.254:.015;ctx.save();ctx.translate(x,y);ctx.rotate(a);const ink=ctx.createLinearGradient(0,0,reach,0);ink.addColorStop(0,beam?'rgba(135,167,255,.33)':'rgba(255,204,153,.22)');ink.addColorStop(1,'transparent');ctx.fillStyle=ink;ctx.beginPath();ctx.moveTo(s*root,0);ctx.quadraticCurveTo(reach*.38,.055*s,reach,0);ctx.quadraticCurveTo(reach*.38,-.048*s,s*root,0);ctx.fill();ctx.restore()}}
 function paintSky(im,g){const w=g.screenW,h=g.screenH,iw=im.width,ih=im.height,split=g.listTop,sy=ih*330/820;if(g.o<1){ctx.drawImage(im,0,0,iw,sy,0,0,w,split);ctx.drawImage(im,0,sy,iw,ih-sy,0,split,w,Math.max(.01,h-split))}if(g.o>0){ctx.save();ctx.globalAlpha*=g.o;const fit=Math.max(w/iw,h/ih),bw=w/fit,bh=h/fit;ctx.drawImage(im,(iw-bw)/2,(ih-bh)*.34,bw,bh,0,0,w,h);ctx.restore()}}
 function render(g,t){const w=g.screenW,h=g.screenH,d=surface.density,pw=Math.max(1,Math.round(w*d)),ph=Math.max(1,Math.round(h*d));if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}ctx.setTransform(pw/w,0,0,ph/h,0,0);ctx.clearRect(0,0,w,h);
  paintSky(artImages.night,g);['dawn','eclipse','mist','amber'].forEach((name,i)=>{ctx.globalAlpha=world.sky[i+1];if(ctx.globalAlpha>.001)paintSky(artImages[name],g)});ctx.globalAlpha=1;
  if(world.preview===2||world.milestones[2]>=0){const im=artImages['ionized-nebula'],fit=Math.max((w+32)/im.width,(h+32)/im.height);ctx.drawImage(im,(w-im.width*fit)/2,(h-im.height*fit)/2,im.width*fit,im.height*fit)}
  batch(geometry.natural);paintSwitches(t,canvas);paintHeldControls(t,canvas);batch(geometry.rear);if(world.reveal>.001){const scale=diskScale(g);
   for(const [img,cam] of [['ring-emission',geometry.camera.photon],['black-hole',null],['front-disk',geometry.camera.disk]]){
    if(img==='black-hole')batch(geometry.diskRear);
    ctx.save();ctx.translate(g.gx,g.gy);ctx.scale(scale,scale);if(cam)ctx.transform(...cam.project(1,0),...cam.project(0,1),0,0);
    ctx.globalAlpha=img==='black-hole'?world.reveal:world.ring*world.reveal;ctx.drawImage(artImages[img],-87,-56.34285,174,112.6857);ctx.restore();
   }}ctx.globalAlpha=1;batch(geometry.front);
  for(const f of fields(g,t)){const key=['comet','pulsar','','nova',f.frame[3]>.5?'diamond':'corona'][f.i];let [x,y]=f.C;const age=f.frame[0];if(f.i===0){x+=(smooth(0,6.6,age)-.5)*(w+32)*1.1;y+=(.5-age/6.6)*(h+32)*.84}const ww=f.unit*(f.i===0?2.4:2),hh=f.unit*(f.i===0?1:2);ctx.globalAlpha=f.str;if(f.i===1||f.i===4)rays(f);ctx.drawImage(artImages['milestone-'+key],x-ww/2,y-hh/2,ww,hh);
   if(f.i===3&&age>1.16&&age<8.16){const dt=age-1.16,fract=clamp(dt/5.8);ctx.strokeStyle='#acc9ff';ctx.globalAlpha=Math.min(1,dt/.28)*(1-clamp(dt/7))*.65;ctx.lineWidth=3;ctx.beginPath();ctx.arc(x-.062*f.unit,y-.012*f.unit,(.006+dt/5.8*(1.15-.15*fract))*f.frame[1]*f.unit,0,TAU);ctx.stroke()}}
  ctx.globalAlpha=1;for(const [x,y,rw,rh] of [[24,56,w-48,g.statusH],[24,g.listTop,w-48,h-g.listTop-24]]){ctx.fillStyle='rgba(41,49,68,'+(.73*world.chrome.at(t))+')';ctx.beginPath();ctx.roundRect(x,y,rw,Math.max(1,rh),14);ctx.fill()}}
 return {render};
}
