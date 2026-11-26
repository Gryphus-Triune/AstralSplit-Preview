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
function canvasIonizedNebula(image){
 const plate=document.createElement('canvas');
 plate.width=image.width;plate.height=image.height;
 const c=plate.getContext('2d'),rx=plate.width*.19,ry=plate.height*.27;
 const mask=c.createRadialGradient(0,0,0,0,0,1);
 mask.addColorStop(0,'white');mask.addColorStop(1,'rgba(255,255,255,0)');
 let lastX,lastY;
 return function(f,ctx){
  const x=f.cx*plate.width,y=f.cy*plate.height;
  if(x!==lastX||y!==lastY){
   c.save();
   // Only the old and new ridge need recompositing after the first frame.
   if(lastX!==undefined){
    const left=Math.floor(Math.min(x,lastX)-rx)-1,top=Math.floor(Math.min(y,lastY)-ry)-1;
    const right=Math.ceil(Math.max(x,lastX)+rx)+1,bottom=Math.ceil(Math.max(y,lastY)+ry)+1;
    c.beginPath();c.rect(left,top,right-left,bottom-top);c.clip();
   }
   c.clearRect(0,0,plate.width,plate.height);
   c.globalAlpha=.50;c.drawImage(image,0,0);
   c.globalAlpha=1;c.globalCompositeOperation='destination-in';
   c.setTransform(rx,0,0,ry,x,y);c.fillStyle=mask;
   c.fillRect(-x/rx,-y/ry,plate.width/rx,plate.height/ry);
   c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='destination-over';
   c.globalAlpha=.70;c.drawImage(image,0,0);c.restore();
   lastX=x;lastY=y;
  }
  ctx.save();ctx.globalAlpha=f.opacity;ctx.drawImage(plate,f.x,f.y,f.width,f.height);ctx.restore();
 };
}
// The software renderer uses the desktop comet poster. Sample just this layer
// inside the aperture; never read the animated desktop canvas back from the GPU.
function makeCometPoster(){
 const image=artImages['milestone-comet'],sheet=document.createElement('canvas');
 sheet.width=image.width;sheet.height=image.height;
 const brush=sheet.getContext('2d',{willReadFrequently:true});
 brush.drawImage(image,0,0);
 const feather=brush.createLinearGradient(0,0,0,sheet.height);
 feather.addColorStop(.9,'white');feather.addColorStop(1,'transparent');
 brush.globalCompositeOperation='destination-in';brush.fillStyle=feather;brush.fillRect(0,0,sheet.width,sheet.height);
 const ink=brush.getImageData(0,0,sheet.width,sheet.height).data;
 for(let i=0;i<ink.length;i+=4){
  const alpha=ink[i+3]/255;ink[i]*=alpha;ink[i+1]*=alpha;ink[i+2]*=alpha;
 }
 const patch=document.createElement('canvas'),tile=patch.getContext('2d');
 let pixels,previousLens=[];
 const bins=8192,mapping=new Float32Array((bins+1)*4);
 return function drawComet(ctx,f,g){
  const progress=switchReduced.matches?.54:clamp(f.frame[0]/6.6);
  const width=f.unit*2.4,height=f.unit;
  const x=f.C[0]+(smooth(0,1,progress)-.5)*(g.screenW+32)*1.1-width/2;
  const y=f.C[1]+(.5-progress)*(g.screenH+32)*.84-height/2;
  const L=skyLens(g),r=L.hole>0?L.radius:L.stellarRadius;
  if ((!L.hole&&!L.standby)||x>g.gx+r||x+width<g.gx-r||y>g.gy+r||y+height<g.gy-r) {
   ctx.drawImage(sheet,x,y,width,height);return;
  }
  const density=Math.min(surface.density,sheet.width/width);
  const left=Math.floor(Math.max(0,g.gx-r)*density),top=Math.floor(Math.max(0,g.gy-r)*density);
  const right=Math.ceil(Math.min(g.screenW,g.gx+r)*density),bottom=Math.ceil(Math.min(g.screenH,g.gy+r)*density);
  const w=right-left,h=bottom-top;
  if(w<=0||h<=0){ctx.drawImage(sheet,x,y,width,height);return;}
  if(patch.width!==w||patch.height!==h||!pixels){
   patch.width=w;patch.height=h;pixels=tile.createImageData(w,h);
  }
  const rgba=[0,0,0,0],dest=pixels.data,sx=sheet.width/width,sy=sheet.height/height;
  function sample(dx,dy,weight){
   if(weight<=0)return;
   const u=(g.gx+dx-x)*sx-.5,v=(g.gy+dy-y)*sy-.5;
   if(u<0||v<0||u>=sheet.width-1||v>=sheet.height-1)return;
   const iu=Math.floor(u),iv=Math.floor(v),fx=u-iu,fy=v-iv;
   let a=4*(iv*sheet.width+iu),b=a+4*sheet.width;
   const a0=weight*(1-fx)*(1-fy),a1=weight*fx*(1-fy),b0=weight*(1-fx)*fy,b1=weight*fx*fy;
   for(let c=0;c<4;c++,a++,b++)rgba[c]+=a0*ink[a]+a1*ink[a+4]+b0*ink[b]+b1*ink[b+4];
  }
  // The inverse map is radial. Leave it cached as the poster moves behind a
  // stationary emitter; the window size and pointer position do not affect it.
  const key=[r/L.stellarRadius,r/L.radius,L.standby,L.mass,L.hole];
  if(key.some((v,i)=>v!==previousLens[i])){
   previousLens=key;
   for(let i=0;i<=bins;i++){
    const r2=i/bins,rs=r2*key[0]*key[0],rr=Math.sqrt(r2)*key[1];
    const edge=1-smooth(.77,1,rr/Math.sqrt(Math.max(1e-8,L.mass))),k=4*i;
    mapping[k]=1-.16*(1-smooth(.64,1,rs))/Math.max(rs,.034);
    mapping[k+1]=(1-L.hole)*L.standby*clamp((rs-.03)*8);
    mapping[k+2]=1-edge*L.mass*.16/Math.max(rr*rr,2.5e-7);
    mapping[k+3]=L.hole*smooth(.2*L.mass,.227*L.mass+.00001,rr);
   }
  }
  // Only material in the lens footprint needs resampling. The poster is
  // premultiplied before interpolation, preserving the fine transparent tails.
  dest.fill(0);
  for(let j=0;j<h;j++){
   const dy=(top+j+.5)/density-g.gy;
   const half=Math.sqrt(Math.max(0,r*r-dy*dy));
   const first=Math.max(0,Math.ceil((g.gx-half)*density-left-.5));
   const end=Math.min(w,Math.floor((g.gx+half)*density-left-.5)+1);
   for(let i=first,k=4*(j*w+i);i<end;i++,k+=4){
    const dx=(left+i+.5)/density-g.gx,d2=dx*dx+dy*dy;
    const m=4*Math.min(bins,Math.round(bins*d2/(r*r)));
    rgba[0]=rgba[1]=rgba[2]=rgba[3]=0;
    if(L.hole<1){
     const factor=mapping[m],blend=mapping[m+1];
     sample(dx,dy,1-L.hole-blend);sample(dx*factor,dy*factor,blend);
    }
    if(L.hole>0){
     const factor=mapping[m+2];
     if(Math.max(Math.abs(dx*factor),Math.abs(dy*factor))<=L.radius)sample(dx*factor,dy*factor,mapping[m+3]);
    }
    const scale=rgba[3]>0?255/rgba[3]:0;
    dest[k]=rgba[0]*scale;dest[k+1]=rgba[1]*scale;dest[k+2]=rgba[2]*scale;dest[k+3]=rgba[3];
   }
  }
  tile.putImageData(pixels,0,0);
  ctx.save();ctx.beginPath();ctx.rect(0,0,g.screenW,g.screenH);ctx.moveTo(g.gx+r,g.gy);ctx.arc(g.gx,g.gy,r,0,TAU);ctx.clip('evenodd');
  ctx.drawImage(sheet,x,y,width,height);ctx.restore();
  ctx.drawImage(patch,left/density,top/density,w/density,h/density);
 };
}
function fallbackRenderer(canvas){
 let drawComet;
 const ctx=canvas.getContext('2d'),batch=B=>paintCanvasBatch(ctx,B);
 let drawNebula;
 function rays(f){const beam=f.i===1,count=beam?2:12,s=f.unit,reach=f.frame[1]*s*1.12,x=f.C[0]-(beam?.018*s:0),y=f.C[1]+(beam?.008*s:0);
for(let i=0;i<count;i++){const a=beam?-.6954+i*Math.PI:i*TAU/count+.14*Math.sin(i*5.2),root=beam?.055:f.frame[3]>.5?.254:.015;ctx.save();ctx.translate(x,y);ctx.rotate(a);const ink=ctx.createLinearGradient(0,0,reach,0);ink.addColorStop(0,beam?'rgba(135,167,255,.33)':'rgba(255,204,153,.22)');ink.addColorStop(1,'transparent');ctx.fillStyle=ink;ctx.beginPath();ctx.moveTo(s*root,0);ctx.quadraticCurveTo(f.frame[1]*s*.38,.055*s,reach,0);ctx.quadraticCurveTo(f.frame[1]*s*.38,-.048*s,s*root,0);ctx.fill();ctx.restore()}}
 function paintSky(im,g){const w=g.screenW,h=g.screenH,iw=im.width,ih=im.height,split=g.listTop,sy=ih*330/820;if(g.o<1){ctx.drawImage(im,0,0,iw,sy,0,0,w,split);ctx.drawImage(im,0,sy,iw,ih-sy,0,split,w,Math.max(.01,h-split))}if(g.o>0){ctx.save();ctx.globalAlpha*=g.o;const fit=Math.max(w/iw,h/ih),bw=w/fit,bh=h/fit;ctx.drawImage(im,(iw-bw)/2,(ih-bh)*.34,bw,bh,0,0,w,h);ctx.restore()}}
 function render(g,t){const w=g.screenW,h=g.screenH,d=surface.density,pw=Math.max(1,Math.round(w*d)),ph=Math.max(1,Math.round(h*d));if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}ctx.setTransform(pw/w,0,0,ph/h,0,0);ctx.clearRect(0,0,w,h);
  paintSky(artImages.night,g);['dawn','eclipse','mist','amber'].forEach((name,i)=>{ctx.globalAlpha=world.sky[i+1];if(ctx.globalAlpha>.001)paintSky(artImages[name],g)});ctx.globalAlpha=1;
  const nebula=ionizedNebulaFrame(g,t);
  if(nebula&&nebula.opacity>0){
   if(!drawNebula)drawNebula=canvasIonizedNebula(artImages['ionized-nebula']);
   drawNebula(nebula,ctx);
  }
  const films=fields(g,t);
  for(const f of films)if(f.i===0){drawComet??=makeCometPoster();drawComet(ctx,f,g)}
  batch(geometry.natural);paintSwitches(t,canvas);paintHeldControls(t,canvas);
  for(const f of films)if(f.i===4){
   const [x,y]=f.C,s=f.unit;
   ctx.save();ctx.globalAlpha=f.str;rays(f);
   ctx.drawImage(artImages[f.frame[3]>.5?'milestone-diamond':'milestone-corona'],x-s,y-s,2*s,2*s);ctx.restore();
  }
  batch(geometry.rear);if(world.reveal>.001){const scale=diskScale(g);
   for(const [img,cam] of [['ring-emission',geometry.camera.photon],['black-hole',null],['front-disk',geometry.camera.disk]]){
    if(img==='black-hole')batch(geometry.diskRear);
    ctx.save();ctx.translate(g.gx,g.gy);ctx.scale(scale,scale);if(cam)ctx.transform(...cam.project(1,0),...cam.project(0,1),0,0);
    ctx.globalAlpha=img==='black-hole'?world.reveal:world.ring*world.reveal;ctx.drawImage(artImages[img],-87,-56.34285,174,112.6857);ctx.restore();
   }}ctx.globalAlpha=1;batch(geometry.front);
  for(const f of films){if(f.i===0||f.i===4)continue;const key=f.i===1?'pulsar':'nova';const [x,y]=f.C,age=f.frame[0],ww=f.unit*2,hh=f.unit*2;ctx.globalAlpha=f.str;if(f.i===1)rays(f);ctx.drawImage(artImages['milestone-'+key],x-ww/2,y-hh/2,ww,hh);
   if(f.i===3&&age>1.16&&age<8.16){const dt=age-1.16,fract=clamp(dt/5.8);ctx.strokeStyle='#acc9ff';ctx.globalAlpha=Math.min(1,dt/.28)*(1-clamp(dt/7))*.65;ctx.lineWidth=3;ctx.beginPath();ctx.arc(x-.062*f.unit,y-.012*f.unit,(.006+dt/5.8*(1.15-.15*fract))*f.frame[1]*f.unit,0,TAU);ctx.stroke()}}
  ctx.globalAlpha=1;for(const [x,y,rw,rh] of [[24,56,w-48,g.statusH],[24,g.listTop,w-48,h-g.listTop-24]]){ctx.fillStyle='rgba(41,49,68,'+(.73*world.chrome.at(t))+')';ctx.beginPath();ctx.roundRect(x,y,rw,Math.max(1,rh),14);ctx.fill()}}
 return {render};
}
