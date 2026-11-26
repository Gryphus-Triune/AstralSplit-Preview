in vec2 uv;out vec4 frag;
uniform vec2 size,center;uniform mat3 diskCamera,photonCamera,jetCamera;uniform vec4 phase;uniform float clock,scale,load,upload,burst;uniform sampler2D shadow,ringArt,frontArt,plasma,photon,arcs,blue,red;
uniform sampler2D rearMatter;uniform bool hasRearMatter;
vec2 unproject(mat3 inv,vec2 p){vec3 q=inv*vec3(p,1.);return q.xy/max(.01,q.z);}
vec4 over(vec4 base,vec4 top){return top+base*(1.-top.a);}
vec4 plate(sampler2D img,vec2 q,float alpha){if(max(abs(q.x-.5),abs(q.y-.5))>.5)return vec4(0);vec4 s=texture(img,q);s.a*=alpha;return vec4(s.rgb*s.a,s.a);}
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
 vec2 p=(uv*size-center)/max(.00001,scale*phase.x); if(length(p)>115.){frag=vec4(0);return;}
 vec2 pp=unproject(photonCamera,p),diskPoint=unproject(diskCamera,p),dp=turn(.1919862)*diskPoint;
 vec2 tex=.5+diskPoint/vec2(174.,112.6857);vec4 outc=vec4(0);float deposit=phase.y;
 float halo=.135*exp(-dot(p/vec2(73,32),p/vec2(73,32))*3.5)*deposit;outc=vec4(vec3(1,.68,.33)*halo,halo);
 vec4 corona=plate(arcs,.5+turn(-.419+clock*.022)*pp/118.,.35*deposit);outc=over(outc,corona);
 vec4 optics=plate(ringArt,.5+pp/vec2(174.,112.6857),deposit);outc=over(outc,optics);
 vec2 loc=turn(.1919862)*pp;loc=vec2(loc.x,(loc.y+.5)/.95)/33.2;
 outc=over(outc,plate(photon,.5+.5*turn(1.26-clock*.12)*loc,.47*deposit));
 vec4 far=over(disk(dp,77.,.127,3.9,.314+clock*.19,false),disk(dp,48.,.15,4.9,2.426-clock*.27,false));
 outc=over(outc,far*deposit);
 if(hasRearMatter)outc=over(outc,texelFetch(rearMatter,ivec2(gl_FragCoord.xy),0));
 outc=over(outc,plate(shadow,.5+p/vec2(174.,112.6857),1.));
 outc=over(outc,plate(frontArt,tex,deposit));vec4 near=over(disk(dp,77.,.127,3.9,.314+clock*.19,true),disk(dp,48.,.15,4.9,2.426-clock*.27,true));outc=over(outc,near*deposit);
 outc=over(outc,plate(blue,tex,deposit*(.05+.37*upload)));outc=over(outc,plate(red,tex,deposit*(.07+.30*load)));
 vec2 jp=turn(.1919862)*unproject(jetCamera,p);float jet=exp(-abs(jp.x)*.75)*exp(-abs(jp.y)*.048)*smoothstep(19.,27.,abs(jp.y))*burst;outc=over(outc,vec4(vec3(.7,.83,1.)*jet,jet));
 frag=outc*phase.z;
}
