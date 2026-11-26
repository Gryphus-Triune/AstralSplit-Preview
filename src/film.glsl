in vec2 uv;out vec4 frag;uniform vec2 size,center;uniform float unit,strength;uniform vec4 frame;
float saturate(float v){return clamp(v,0.,1.);}vec3 saturate(vec3 v){return clamp(v,0.,1.);}vec2 mul(vec2 p,mat2 m){return m*p;}
/* FILM_SOURCE */
uniform bool stillCorona;
uniform bool stillNova;
uniform sampler2D poster;
// MilestoneFilm.BuildStill: the photograph is behind the representative shock
// front. A settled, earned remnant has no expanding shell.
vec4 novaPoster(vec2 p){
 vec4 light=vec4(0);
 if(max(abs(p.x),abs(p.y))<=1.){
  vec4 art=texture(poster,p*.5+.5);
  light=vec4(art.rgb*art.a,art.a);
 }
 if(frame.x<9.){
  float r=length(p+vec2(.062,.012))/(.90*frame.y);
  if(r>.965&&r<1.){
   vec4 purple=vec4(185.,135.,251.,65.)/255.,blue=vec4(139.,194.,255.,190.)/255.;
   vec4 clearStop=vec4(1.,1.,1.,0.);
   vec4 rim=r<.982?mix(clearStop,purple,(r-.965)/.017):
            r<.994?mix(purple,blue,(r-.982)/.012):mix(blue,clearStop,(r-.994)/.006);
   float alpha=.30*rim.a;
   light=vec4(rim.rgb*alpha,alpha)+light*(1.-alpha);
  }
 }
 return light*strength;
}
// MilestoneFilm.BuildStill: twelve quadratic wedges behind the original poster.
// In the wedge's local frame both edges share the same x(t), so its two
// Bezier ordinates can be evaluated at the pixel without tessellating.
vec4 coronaPoster(vec2 p){
 float tip=frame.y*1.12,control=frame.y*.38,root=frame.w>.5?.254:.015;
 vec4 light=vec4(0);
 for(int i=0;i<12;i++){
  float n=float(i),a=n*filmTAU/12.+.14*sin(n*5.2);
  vec2 dir=vec2(cos(a),sin(a)),side=vec2(-dir.y,dir.x);
  float x=dot(p,dir),y=dot(p,side),aa=(abs(side.x)+abs(side.y))/frame.z;
  if(x<=root||x>=tip)continue;
  float halfSlope=control-root,dist=x-root;
  float t=dist/(halfSlope+sqrt(max(0.,halfSlope*halfSlope+(tip-2.*control+root)*dist)));
  float bell=2.*t*(1.-t);
  float cover=clamp((min(.055*bell,y+.5*aa)-max(-.048*bell,y-.5*aa))/aa,0.,1.);
  float alpha=cover*(55./255.)*(1.-x/tip);
  light=vec4(vec3(1.,.8,.6)*alpha,alpha)+light*(1.-alpha);
 }
 if(max(abs(p.x),abs(p.y))<=1.){
  vec4 art=texture(poster,p*.5+.5);
  light=vec4(art.rgb*art.a,art.a)+light*(1.-art.a);
 }
 return light*strength;
}
void main(){
 vec2 p=(uv*size-center)/unit;
 if(FILM_KIND>1.5&&FILM_KIND<2.5&&stillNova){frag=novaPoster(p);return;}
 if(FILM_KIND>2.5&&stillCorona){frag=coronaPoster(p);return;}
 frag=milestoneFilm(p*vec2(1.,-1.),frame,FILM_KIND)*strength;
}
