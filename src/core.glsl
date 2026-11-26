in vec2 uv;out vec4 frag;
uniform vec2 size,center;uniform mat3 diskCamera,photonCamera,jetCamera;uniform vec4 phase;uniform float clock,scale,load;uniform vec2 limbLight;uniform vec4 flare;uniform sampler2D flareArt;uniform sampler2D shadow,ringArt,frontArt,plasma,photon,arcs,blue,red;
uniform sampler2D rearMatter;uniform bool hasRearMatter;
uniform vec4 orbits;
uniform bool sectorMask;
uniform float exposure[80];
float sectorAt(float angle,int start){
 float bin=fract(angle/6.28318530718)*40.;
 int i=int(bin);return mix(exposure[start+i],exposure[start+(i+1)%40],fract(bin));
}
float formationAmount(vec2 p){
 if(!sectorMask)return 1.;
 vec2 q=vec2(.9816271834*p.x-.1908089954*p.y,.1908089954*p.x+.9816271834*p.y);
 float plane=sectorAt(atan((q.y-4.25)/.14,q.x),0),rim=sectorAt(atan((q.y+.6)/.94,q.x),40);
 return mix(rim,plane,1.-smoothstep(7.,14.,abs(q.y-4.25)));
}
vec2 unproject(mat3 inv,vec2 p){vec3 q=inv*vec3(p,1.);return q.xy/max(.01,q.z);}
vec4 over(vec4 base,vec4 top){return top+base*(1.-top.a);}
vec4 plate(sampler2D img,vec2 q,float alpha){if(max(abs(q.x-.5),abs(q.y-.5))>.5)return vec4(0);vec4 s=texture(img,q);s.a*=alpha;return vec4(s.rgb*s.a,s.a);}
vec4 flareTile(vec2 p,float tile,float strength){
 vec2 q=(p+vec2(24.,52.))/vec2(48.,104.);
 if(strength<=0. || any(lessThan(q,vec2(0))) || any(greaterThan(q,vec2(1))))return vec4(0);
 vec4 s=texture(flareArt,vec2((q.x+tile)/3.,q.y));s.a*=strength;return vec4(s.rgb*s.a,s.a);
}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec4 field(vec2 q,float k){
 float r=max(.01,length(q)),a=atan(q.y,q.x);float band=smoothstep(.31,.37,r)*(1.-smoothstep(.91,.99,r));
 float az=a-(2.55+3.45*load)*log(r)+.032*sin(3.*a+4.*r-k);
 float fam=(az-k)*10.185916,local=fract(fam+.5)-.5,aa=max(.025,fwidth(fam));
 float lead=1.-smoothstep(.045,.085+aa,abs(local)),rib=(1.-smoothstep(.05,.13+min(.32,aa*4.),abs(fract((local+.025)*4.+.5)-.5)))*clamp(1.-aa*2.,0.,1.);
 float sector=.55+.45*sin(2.*a+1.2*log(r)-k+.55*sin(mod(floor(fam+.5),64.)*1.45));float env=smoothstep(.02,.48,sector)*(.4+.6*sector)*(.6+.4*cos(12.*(az-k)));
 float opacity=band*env*(.79*lead+.28*rib)*(.25+.25*load);
 return vec4(mix(vec3(1,.69,.36),vec3(.57,.84,1),smoothstep(.24,.94,q.x)*.5)*opacity,opacity);
}
vec4 disk(vec2 p,float r,float flattening,float y,float angle,bool near){
 vec2 q=(p-vec2(0,y))/vec2(r,r*flattening);
 if((q.y>=0.)!=near || dot(q,q)>1.12)return vec4(0);
 return over(plate(plasma,.5+.5*turn(angle)*q,.91),field(q,clock*.15));
}
void main(){
 vec2 core=(uv*size-center)/max(.00001,scale);
 vec2 horizon=core/max(.00001,phase.x),p=core/max(.00001,phase.w);
 if(length(core)>115.*max(phase.x,phase.w)){frag=vec4(0);return;}
 vec2 pp=unproject(photonCamera,p),diskPoint=unproject(diskCamera,p),dp=turn(.1919862)*diskPoint;
 vec2 tex=.5+diskPoint/vec2(174.,112.6857);vec4 outc=vec4(0);float deposit=phase.y*formationAmount(diskPoint);
 float rimExposure=phase.y*formationAmount(pp);
 float halo=.135*exp(-dot(p/vec2(73,32),p/vec2(73,32))*3.5)*deposit;outc=vec4(vec3(1,.68,.33)*halo,halo);
 vec4 corona=plate(arcs,.5+turn(-orbits.w)*pp/118.,.35*rimExposure);outc=over(outc,corona);
 vec4 optics=plate(ringArt,.5+pp/vec2(174.,112.6857),rimExposure);outc=over(outc,optics);
 vec2 loc=turn(.1919862)*pp;loc=vec2(loc.x,(loc.y+.5)/.95)/33.2;
 outc=over(outc,plate(photon,.5+.5*turn(-orbits.z)*loc,.47*rimExposure));
 vec4 far=over(disk(dp,77.,.127,3.9,-orbits.x,false),disk(dp,48.,.15,4.9,-orbits.y,false));
 outc=over(outc,far*deposit);
 if(hasRearMatter)outc=over(outc,texelFetch(rearMatter,ivec2(gl_FragCoord.xy),0));
 outc=over(outc,plate(shadow,.5+horizon/vec2(174.,112.6857),1.));
 outc=over(outc,plate(frontArt,tex,deposit));vec4 near=over(disk(dp,77.,.127,3.9,-orbits.x,true),disk(dp,48.,.15,4.9,-orbits.y,true));outc=over(outc,near*deposit);
 outc=over(outc,plate(blue,tex,deposit*limbLight.x));outc=over(outc,plate(red,tex,deposit*limbLight.y));
 if(flare.y>0.){
  vec2 anchor=vec2(flare.x*40.,4.-flare.x*7.8);
  outc=over(outc,flareTile((diskPoint-anchor)/vec2(flare.x,flare.z),flare.x>0.?0.:1.,deposit*flare.y));
 }
 if(flare.w>0.){
  vec2 jetPoint=unproject(jetCamera,p);
  outc=over(outc,flareTile(jetPoint,2.,phase.y*formationAmount(jetPoint)*flare.w));
 }
 frag=outc*phase.z;
}
