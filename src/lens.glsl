in vec2 uv;out vec4 frag;uniform sampler2D image;uniform vec2 size,center;uniform float radius,mass,hole,standby,stellarRadius;
vec3 see(vec2 pixel){vec2 q=clamp(pixel/size,.0,1.);return texture(image,vec2(q.x,1.-q.y)).rgb;}
void main(){
 vec2 pos=uv*size,p=(pos-center)/max(radius,1.);float r=max(length(p),.0005);vec3 natural=see(pos);
 if(r>1.001){frag=vec4(natural,1);return;}
 vec2 n=p/r;float m=clamp(mass,0.,1.);float edge=1.-smoothstep(.77,1.,r*inversesqrt(max(.00000001,m)));
 vec2 src=p*(1.-edge*m*.16/(r*r));vec3 primary=see(center+src*radius)*smoothstep(.2*m,.227*m+.00001,r)*step(max(abs(src.x),abs(src.y)),1.);
 float d=r-(22.44/90.)*m,width=max(.002,.65*fwidth(r));float band=1.-smoothstep(width,3.2*width,abs(d));vec3 counter=see(center+radius*(-2.*n*(d/max(.12,m))*7.4+vec2(n.x,-n.y)*.028*m));
 float gain=band*m*smoothstep(.075,.55,max(counter.r,max(counter.g,counter.b)))*(.46+.54*pow(abs(n.x*n.x-n.y*n.y),12.));
 vec3 bh=clamp(primary+counter*gain*(1.-primary),0.,1.);
 vec2 sp=(pos-center)/max(.01,stellarRadius);float rs=dot(sp,sp),ed=1.-smoothstep(.64,1.,rs);
 vec3 star=mix(natural,see(center+sp*(1.-.16*ed/max(rs,.034))*stellarRadius),standby*clamp((rs-.03)*8.,0.,1.));
 float sd=sqrt(rs)-22.44/90.;vec3 inner=see(center-sp*inversesqrt(max(.0001,rs))*sd*7.4*stellarRadius);
 float bright=max(inner.r,max(inner.g,inner.b));star=clamp(star+inner*(1.-star)*(.24*standby*clamp(1.-abs(sd)*46.,0.,1.)*clamp((bright-.14)*2.,0.,1.)),0.,1.);
 frag=vec4(mix(star,bh,hole),1.);
}
