uniform vec2 size,center;uniform float scale,phase,opacity;uniform int section;
out vec2 xy;out vec4 ink;flat out int halo;
const float PI=3.14159265;const vec3 ice=vec3(142,224,255)/255.,pearl=vec3(248,252,255)/255.,gold=vec3(255,199,131)/255.;
vec2 dir(float a){return vec2(cos(a),sin(a));}vec2 normalOf(vec2 d){return vec2(-d.y,d.x)/max(length(d),.0001);}
vec2 fieldLine(float p,float u,float depth,int loopId){float wave=sin(PI*p),cs=cos(PI*p),energy=sin(PI*u);
 float amp=(loopId==0?45.:loopId==1?34.:17.)*pow(max(0.,energy),1.32);
 float angle=(loopId==0?-.79:loopId==1?2.40:-2.25)+.09*energy+.04*depth;
 float twist=sin(2.*PI*p+.72*depth+u*3.1),tang=-cs*(8.+5.*depth+.23*amp*wave)+wave*wave*(7.*energy+2.1*twist);
 return dir(angle)*(8.+wave*(4.+amp*(.68+.33*depth))+.90*wave*twist)+normalOf(dir(angle))*tang;}
void main(){int i=gl_InstanceID,v=gl_VertexID;float angle=2.*PI*phase,breath=.5-.5*cos(angle);float t=float(v>>1)/32.,side=(v&1)==1?1.:-1.;
 vec2 pos=vec2(0),rad=vec2(0),along=vec2(1,0);float width=1.,alpha=1.;vec3 c=ice;halo=0;
 if(section==-1 && i==0){halo=1;rad=vec2(59.+16.*breath,49.+14.*breath);alpha=.13+.15*breath;}
 else if(section==3){halo=1;c=pearl;rad=vec2(13.+4.*breath,12.+3.*breath);alpha=.53+.20*breath;}
 else if(section==-1){float k=float(i-1);float a=2.399963*k+.15*sin(angle+k*.84),fan=.5+.5*cos(2.*(a+.66)),ext=13.+(7.+16.*fan)*(1.+.16*sin(angle+k*1.7));
 float turn=.18*sin(k+angle);vec2 A=5.*dir(a),B=ext*dir(a+turn),M=(ext+5.)*.5*dir(a+turn*.5),n=normalOf(B-A),C=(A+B)*.5+n*(2.*dot(M-A,n));
 pos=mix(mix(A,C,t),mix(C,B,t),t);along=mix(C-A,B-C,t);width=.65+mod(k,4.)*.17;c=mod(k,6.)==0.?gold:ice;alpha=(73./255.)*(1.-t)*(.45+.55*(.5+.5*cos(angle+k*.83)));}
 else{float u=fract(phase+(section==0?.20:section==1?.68:.49));vec3 pigment=section==1?gold:ice;
 if(i==28){halo=1;c=pigment;rad=vec2(10,8);alpha=.16;pos=fieldLine(.54,u,.83,section);}
 else{int f=i/4,k=i%4;float depth=float(f)/6.,head=min(.999,fract(u*1.07+(f==2?.14:0.)));
 if((k>=2 && f!=2 && f!=6)||(k==0 && f%3!=0))alpha=0.;
 else if(k==3){halo=1;c=pearl;rad=vec2(3,2.1);alpha=.57*sin(PI*head);pos=fieldLine(head,u,depth,section);}
 else{float l=k==2?mix(max(0.,head-.11),min(1.,head+.05),t):t;pos=fieldLine(l,u,depth,section);
 along=fieldLine(min(1.,l+.001),u,depth,section)-fieldLine(max(0.,l-.001),u,depth,section);
 if(k==0){width=4.4;c=pigment;alpha=.11;}else if(k==1){width=.48+.38*depth;c=mix(pigment,pearl,.15+.18*depth);alpha=.15+.38*pow(depth,1.5);}else{width=1.06;c=mix(pigment,pearl,.61);alpha=.79*sin(PI*head);}}}}
 if(halo==1){int k=min(v,3);xy=vec2(k&1,k>>1)*2.-1.;pos+=xy*rad;}else{float fringe=.72/max(.05,scale);float ext=.5*width+fringe;pos+=normalOf(along)*side*ext;xy=vec2(side*ext/fringe,.5*width/fringe);}
 ink=vec4(c,alpha*opacity);gl_Position=vec4((center+pos*scale)/size*vec2(2,-2)+vec2(-1,1),0,1);}
