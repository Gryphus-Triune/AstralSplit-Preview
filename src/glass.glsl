in vec2 uv;out vec4 frag;uniform sampler2D image;uniform vec2 size,center;uniform vec4 rect;uniform float radius,style,age,wave,fade;
vec3 skyAt(vec2 pos){vec2 q=clamp(pos/size,0.,1.);return textureLod(image,vec2(q.x,1.-q.y),0.).rgb;}
void main(){
 vec2 pos=uv*size;if(style<0.){frag=vec4(skyAt(pos),1);return;}
 vec2 p=pos-rect.xy-.5*rect.zw,q=abs(p)-(.5*rect.zw-radius),outward=max(q,0.);float L=length(outward),dist=radius-L-min(max(q.x,q.y),0.);
 if(dist<0.){frag=vec4(skyAt(pos),1);return;}
 vec2 n=sign(p)*outward/max(.001,L);if(L<.001)n=sign(p)*(q.x>q.y?vec2(1.,0.):vec2(0.,1.));
 float inc=clamp(1.-dist/(style>1.5?7.5:5.6),0.,1.);float bend=inc-sin(asin(inc)/1.47);
 vec2 radial=pos-center;float d=length(radial);float v=(d-wave)/28.;float push=age*exp(-v*v)*cos(v*1.8);
 vec2 src=pos-n*bend*(style>1.5?20.:11.)-radial/max(1.,d)*push*25.;
 vec2 di=n*(5.8*inc*inc)*(.72+.56*abs(n.x*n.y));
 vec3 c=vec3(skyAt(src-di).r,skyAt(src).g,skyAt(src+di).b);
 float blur=style>1.5?.9:3.4;vec3 soft=(skyAt(src+vec2(blur,blur))+skyAt(src+vec2(-blur,blur))+skyAt(src+vec2(blur,-blur))+skyAt(src-vec2(blur)))*.25;
 c=mix(c,soft,.49*(1.-inc));c=mix(c,style<.5?vec3(.145,.157,.225):vec3(.15,.18,.24),style>1.5?.28:style<.5?.77:.70);
 float a=dot(n,normalize(vec2(-.6,-.8))),edge=clamp(1.-abs(dist-.72)/1.15,0.,1.);
 c=mix(c,vec3(.97,.99,1),(.22*max(a,0.)*max(a,0.)+.105*max(-a,0.)*max(-a,0.)+.02)*edge);
 c+=vec3(.085,.11,.15)*abs(push);frag=vec4(mix(skyAt(pos),c,fade),1);
}
