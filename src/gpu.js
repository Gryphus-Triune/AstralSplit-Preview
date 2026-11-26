const imageData=JSON.parse($('art').textContent), shaderSources=JSON.parse($('programs').textContent), images=new Map();
function loadImage(key){if(images.has(key))return images.get(key);const im=new Image();im.decoding='async';const ready=new Promise((ok,no)=>{im.onload=()=>ok(im);im.onerror=()=>no(Error('无法解码 '+key));im.src=imageData[key]});images.set(key,ready);return ready}
const textureNames=['night','dawn','amber','mist','eclipse','black-hole','ring-emission','front-disk','accretion-flow','photon-flow','lens-arcs','upload-glow','download-glow','corona-volume','ionized-nebula','milestone-comet','milestone-pulsar','milestone-nova','milestone-diamond','milestone-corona','notification-32','task-sweep'];
const artImages={};
const vh='#version 300 es\nprecision highp float;\nprecision highp int;\n';
const rectangleVertex=vh+'out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*vec2(2,-2)+vec2(-1,1),0,1);}';
function fields(g,t){const list=[];
 const add=(i,k,C,unit,a,str=1,horizon=0,still=false)=>{if(str<.002||unit<.01)return;
 const ox=C[0]-(k===2?.062*unit:0),oy=C[1]-(k===2?.012*unit:0);
 const dx=16+Math.max(ox,g.screenW-ox),dy=16+Math.max(oy,g.screenH-oy);
 const depth=k===0?6:k===1?3.5:k===2?4:0;
 list.push({i,k,C:[C[0]+depth*world.px.at(t),C[1]+depth*world.py.at(t)],unit,str,still,frame:[a,k===0?(g.screenW+32)/unit:Math.hypot(dx,dy)/unit,Math.max(1,unit*surface.density),k===0?(g.screenH+32)/unit:horizon]})};
 // MilestoneArtwork paints these films back-to-front. The body-local corona is separate.
 for(const i of [3,1,0,4]){
  const earned=world.milestones[i]>=0,preview=world.preview===i;if(!earned&&!preview)continue;
  const age=Math.max(0,t-(preview?world.previewAt:world.milestones[i]));
  if(i===0&&!switchContrast.matches){const a=switchReduced.matches?3.77:preview&&(!earned||age<6.6)?age:(t-world.milestones[i])%23;if(a<6.6)add(i,0,[g.screenW/2,g.screenH/2],Math.min(g.w*.58,Math.max(218,g.h*.80)),a)}
  if(i===1){const unit=Math.min(g.w*.22,Math.max(79,g.h*.55));add(i,1,[g.x+g.w*.21+.018*unit,g.y+g.h*.30-.008*unit],unit,age)}
  if(i===3&&!switchContrast.matches){
   const duration=9.4,still=switchReduced.matches||age>=duration;
   const seconds=still?(preview&&switchReduced.matches?4.9:duration):age;
   const unit=Math.min(g.w*.39,Math.max(140,g.h*.93));
   add(i,2,[g.x+g.w*.28+.062*unit,g.y+g.h*.42+.012*unit],unit,seconds,1,0,still);
  }
  if(i===4&&!switchContrast.matches){
   const G=[g.gx,g.gy],pose=stellarBodyPose(t),seconds=switchReduced.matches?0:age;
   if(pose.opacity>0)add(i,3,G,48*g.sc*pose.scale,seconds,pose.opacity,0);
   // Four shadow-art units, with the same scale as the actual 174-unit shadow plate.
   if(world.mass>0)add(i,3,G,4*(108*174/840)*diskScale(g),seconds,world.reveal,1);
  }
 }
 return list;
}
function skyLens(g){
 const managed=typeof coreMotion!=='undefined'&&((world.birth>=0&&world.birth===coreMotion.birth)||(world.death>=0&&world.death===coreMotion.death));
 const gesture=Math.abs(world.switchGesture),mass=managed?coreMotion.lensMass:Math.max(.0625*world.star,world.mass),radius=90*g.sc;
 return {radius,stellarRadius:radius*Math.sqrt(Math.max(.0625,mass+.36*gesture)),
     mass:clamp(mass+.18*gesture),hole:clamp((managed?coreMotion.lensHole:world.reveal)+gesture*.45),standby:managed?coreMotion.starLight:world.star};
}
class SkyRenderer{
 constructor(canvas){
 this.canvas=canvas;const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});if(!gl)throw Error('WebGL 2 不可用');this.gl=gl;this.limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
 const compile=(type,code)=>{const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 this.p={};for(const name of ['sky','lens','core','glass','film0','film1','film2','film3','solar','stroke']){
   const paired=['solar','stroke'].includes(name),film=name.startsWith('film'),vert=paired?vh+shaderSources[name+'-vertex']:rectangleVertex;
   const frag=vh+(film?'#define FILM_KIND '+name.slice(-1)+'.0\n':'')+shaderSources[film?'film':paired?name+'-fragment':name];
   try{const p=gl.createProgram(),vs=compile(gl.VERTEX_SHADER,vert),fs=compile(gl.FRAGMENT_SHADER,frag);gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.deleteShader(vs);gl.deleteShader(fs);
   const u={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const info=gl.getActiveUniform(p,i);u[info.name]=gl.getUniformLocation(p,info.name)}this.p[name]={p,u};
   }catch(e){throw Error(name+' shader: '+e.message)}
 }
 this.textures={};for(const n of textureNames){if(n.startsWith('notification')||n.startsWith('milestone')||n==='task-sweep')continue;this.artTexture(n)}
 this.targets=[0,1].map(()=>({f:gl.createFramebuffer(),tx:this.makeTexture()}));
 this.bVAO=gl.createVertexArray();gl.bindVertexArray(this.bVAO);const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,8,0);
 this.lines=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.lines);for(let i=1;i<=3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,(i-1)*16);gl.vertexAttribDivisor(i,1)}gl.bindVertexArray(null);this.w=0;this.h=0;
 gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 this.exposeSwitchField=(x,y,w,h)=>{
  // Only the requested part of the sky is needed, before either glass card is drawn.
  const left=clamp(Math.floor(x)-1,0,this.w),right=clamp(Math.ceil(x+w)+1,0,this.w);
  const top=this.h-clamp(Math.floor(y)-1,0,this.h),bottom=this.h-clamp(Math.ceil(y+h)+1,0,this.h);
  if(left>=right||bottom>=top)return;
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.targets[0].f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
  gl.blitFramebuffer(left,bottom,right,top,left,bottom,right,top,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[0].f);
 };
 }
 makeTexture(){const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
 resize(w,h,density,stable){const gl=this.gl,factor=Math.min(density,this.limit/w,this.limit/h);let pw=Math.max(1,Math.round(w*factor)),ph=Math.max(1,Math.round(h*factor));
 if(!stable && this.w&&Math.abs(pw-this.w)<this.w*.10&&Math.abs(ph-this.h)<this.h*.10)return;
 if(this.w===pw&&this.h===ph)return;this.canvas.width=this.w=pw;this.canvas.height=this.h=ph;
 for(const q of this.targets){gl.bindTexture(gl.TEXTURE_2D,q.tx);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,pw,ph,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindFramebuffer(gl.FRAMEBUFFER,q.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,q.tx,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('离屏画布不可用')}gl.bindFramebuffer(gl.FRAMEBUFFER,null);}
 program(n,w,h){const gl=this.gl,p=this.p[n];gl.useProgram(p.p);this.u=p.u;this.vec2('size',w,h);return p}
 f(k,x){const u=this.u[k];if(u!=null)this.gl.uniform1f(u,x)}
 vec2(k,x,y){const u=this.u[k];if(u!=null)this.gl.uniform2f(u,x,y)}
 vec4(k,a,b,c,d){const u=this.u[k];if(u!=null)this.gl.uniform4f(u,a,b,c,d)}
 tex(k,tx,i){const gl=this.gl;gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,typeof tx==='string'?this.textures[tx]:tx);gl.uniform1i(this.u[k],i)}
 rect(){this.gl.drawArrays(this.gl.TRIANGLES,0,3)}
 artTexture(name){
  if(!this.textures[name]){
   const gl=this.gl,tx=this.makeTexture();gl.bindTexture(gl.TEXTURE_2D,tx);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,artImages[name]);gl.generateMipmap(gl.TEXTURE_2D);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);this.textures[name]=tx;
  }
  return this.textures[name];
 }
 film(f,w,h){
  this.program('film'+f.k,w,h);this.vec2('center',...f.C);this.f('unit',f.unit);this.f('strength',f.str);this.vec4('frame',...f.frame);
  if(f.i===3){
   this.gl.uniform1i(this.u.stillNova,f.still?1:0);
   this.tex('poster',f.still?this.artTexture('milestone-nova'):this.textures.night,0);
  }
  if(f.i===4){
   const still=switchReduced.matches;
   this.gl.uniform1i(this.u.stillCorona,still?1:0);
   this.tex('poster',still?this.artTexture(f.frame[3]>.5?'milestone-diamond':'milestone-corona'):this.textures.night,0);
  }
  this.rect();
 }
 copy(src,dst){const gl=this.gl;gl.bindFramebuffer(gl.READ_FRAMEBUFFER,src.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,dst);gl.blitFramebuffer(0,0,this.w,this.h,0,0,this.w,this.h,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,dst)}
 batch(b,w,h){if(!b.count)return;const gl=this.gl;this.program('stroke',w,h);gl.bindVertexArray(this.bVAO);gl.bindBuffer(gl.ARRAY_BUFFER,this.lines);gl.bufferData(gl.ARRAY_BUFFER,b.data.subarray(0,b.count*12),gl.STREAM_DRAW);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,b.count);gl.bindVertexArray(null)}
 clip(x,y,w,h,sw,sh){const gl=this.gl;gl.enable(gl.SCISSOR_TEST);let xa=Math.max(0,Math.floor(x*this.w/sw)),xb=Math.min(this.w,Math.ceil((x+w)*this.w/sw)),ya=Math.max(0,Math.floor((sh-y-h)*this.h/sh)),yb=Math.min(this.h,Math.ceil((sh-y)*this.h/sh));gl.scissor(xa,ya,Math.max(0,xb-xa),Math.max(0,yb-ya))}
 render(g,t,stable){const gl=this.gl,w=g.screenW,h=g.screenH;this.resize(w,h,surface.density,stable);gl.viewport(0,0,this.w,this.h);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[0].f);
 this.program('sky',w,h);['night','dawn','eclipse','mist'].forEach((n,i)=>this.tex(n,n,i));this.tex('volume','corona-volume',4);this.tex('gas','ionized-nebula',5);this.tex('recovery','amber',6);this.f('restoring',world.sky[4]);
 this.vec2('aim',world.px.at(t),world.py.at(t));this.vec4('tints',...world.sky);this.f('clock',t);this.f('horizon',g.y+g.h);this.f('observing',g.o);
 const nebula=ionizedNebulaFrame(g,t);
 this.f('ion',nebula?nebula.opacity:0);
 if(nebula){this.vec4('gasRect',nebula.x,nebula.y,nebula.width,nebula.height);this.vec2('gasRidge',nebula.cx,nebula.cy)}
 this.rect();
 const films=fields(g,t);
 // All distant films share the same optical field as the galaxy and stars.
 gl.enable(gl.BLEND);for(const f of films)if(f.i!==4)this.film(f,w,h);
 this.batch(geometry.natural,w,h);
 paintSwitches(t,this.canvas,this.exposeSwitchField);
 paintHeldControls(t,this.canvas,this.exposeSwitchField);
 gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[1].f);gl.disable(gl.BLEND);this.program('lens',w,h);this.tex('image',this.targets[0].tx,0);this.vec2('center',g.gx,g.gy);
 const lens=skyLens(g);
 this.f('radius',lens.radius);this.f('stellarRadius',lens.stellarRadius);this.f('mass',lens.mass);this.f('hole',lens.hole);this.f('standby',lens.standby);this.rect();
 // CoronaArtwork follows the central body. Its light sits behind the seed,
 // opaque event horizon and near disk, after the background lens.
 gl.enable(gl.BLEND);for(const f of films)if(f.i===4)this.film(f,w,h);
 this.batch(geometry.rear,w,h);
 const hold=world.switchGesture;
 if(world.reveal>.001){const sc=g.sc*(1-.34*Math.abs(hold)*world.reveal),disk=currentDisk(t),R=116*sc*Math.max(.045,world.mass,disk.size);this.clip(g.gx-R,g.gy-R,2*R,2*R,w,h);
 // The lens already consumed target 0. Reuse only the disk-sized rectangle to
 // place the far lanes above the emitting gas and below the opaque shadow.
 const hasRear=geometry.diskRear.count>0;
 if(hasRear){gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[0].f);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  this.batch(geometry.diskRear,w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[1].f);}
 this.program('core',w,h);this.vec2('center',g.gx,g.gy);this.vec2('aim',world.px.at(t),world.py.at(t));this.vec4('phase',Math.max(.00001,world.mass),disk.gain,world.reveal,disk.size);this.vec4('orbits',...disk.angles);gl.uniform1i(this.u.sectorMask,disk.mask?1:0);if(disk.mask)gl.uniform1fv(this.u['exposure[0]'],formingDust.levels);this.f('scale',sc);this.f('clock',t);this.f('load',clamp((world.up+world.down)/12e6));this.vec2('limbLight',trafficState.limbs[0].at(t),trafficState.limbs[1].at(t));
 const flare=trafficState.flare(t);this.vec4('flare',...flare);
 if(flare[1]||flare[3])diskTrafficAtlas();
 this.tex('flareArt',artImages['disk-traffic']?this.artTexture('disk-traffic'):this.textures['upload-glow'],10);
 this.tex('rearMatter',this.targets[0].tx,8);gl.uniform1i(this.u.hasRearMatter,hasRear?1:0);
 for(const key of ['disk','photon','jet'])gl.uniformMatrix3fv(this.u[key+'Camera'],false,geometry.camera[key].inverse);
 const names=['black-hole','ring-emission','front-disk','accretion-flow','photon-flow','lens-arcs','upload-glow','download-glow'];['shadow','ringArt','frontArt','plasma','photon','arcs','blue','red'].forEach((n,i)=>this.tex(n,names[i],i));this.rect();gl.disable(gl.SCISSOR_TEST)}
 if(world.star>.001){const pose=stellarBodyPose(t);if(pose.prominence>0){this.program('solar',w,h);this.vec2('center',g.gx,g.gy);this.f('scale',g.sc/(2*2*1.62)*pose.bodyScale);this.f('opacity',pose.opacity*pose.prominence);this.f('phase',pose.phase);for(const section of [-1,0,1,2,3]){gl.uniform1i(this.u.section,section);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,66,section===3?1:section===-1?22:29)}}}
 this.batch(geometry.front,w,h);
 gl.disable(gl.BLEND);this.copy(this.targets[1],null);this.program('glass',w,h);this.tex('image',this.targets[1].tx,0);
 const fade=world.chrome.at(t);if(fade>.002){const age=t-world.birth,death=t-world.death-world.deathTerminal,reach=1.26*Math.hypot(Math.max(g.gx,w-g.gx),Math.max(g.gy,h-g.gy))+20;let wave=0,power=0;
 if(age>=.075&&age<1.395){const u=clamp((age-.075)/1.32);wave=1+(reach-1)*(1-(1-u)**1.32);power=Math.sin(Math.PI*u)}else if(death>=0&&death<.42&&world.fromMass>.01){wave=140*g.sc*ease(death/.42);power=1-death/.42}
 this.vec2('center',g.gx,g.gy);this.f('wave',wave);this.f('age',power);this.f('fade',fade);
 for(const [x,y,rw,rh,kind] of [[24,56,w-48,g.statusH,0],[24,g.listTop,w-48,h-24-g.listTop,1]]){if(rh<=0)continue;this.clip(x,y,rw,rh,w,h);this.vec4('rect',x,y,rw,rh);this.f('radius',14);this.f('style',kind);this.rect()}gl.disable(gl.SCISSOR_TEST)}
 }
}
