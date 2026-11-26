in vec2 local;flat in vec4 color;flat in vec4 pen;flat in float span;out vec4 frag;
void main(){float a;vec3 hue=color.rgb;
 if(pen.z<-.5)a=1.-smoothstep(max(0.,pen.x-.85),pen.x,abs(local.y));
 else if(pen.z<.5){float d=length(local-vec2(clamp(local.x,0.,span),0.));a=1.-smoothstep(max(0.,pen.x-.85),pen.x,d);}
 else{float r=length(local);if(r>1.)discard;
 if(pen.z<1.5)a=exp(-5.*r*r)*(1.-smoothstep(.74,1.,r));
 else if(pen.z<2.5){float spikes=pow(max(0.,1.-sqrt(abs(local.x))-sqrt(abs(local.y))),.6);a=clamp(spikes+exp(-85.*r*r),0.,1.);}
 else if(pen.z<3.5)a=(1.-smoothstep(.75,1.,r))*(1.-.38*r*r);
 else if(pen.z<4.5)a=exp(-pow((r-pen.w)/max(.005,1.-pen.w)*2.,2.));
 else if(pen.z<5.5){float X=abs(local.x)*(local.x<0.?1.:16./15.),Y=abs(local.y)*(local.y<0.?1.:13./12.);
 float bx=local.x<0.?(local.y<0.?2./16.:.8/16.):(local.y<0.?.7/15.:1./15.);
 float by=local.y<0.?(local.x<0.?.8/13.:1.2/13.):(local.x<0.?1./12.:.8/12.);
 float t=(sqrt(bx*bx+X*(1.-2.*bx))-bx)/(1.-2.*bx),s=1.-t,edge=s*s+2.*s*t*by-Y;
 a=smoothstep(-.5*fwidth(edge),max(.001,.5*fwidth(edge)),edge);}
 else if(pen.z<6.5)a=r<=.25?mix(1.,.32,4.*r):.32*(1.-r)/.75;
 else if(pen.z<7.5){hue=mix(vec3(1.),hue,smoothstep(0.,.85,r))*(1.-.40*smoothstep(.85,1.,r));a=1.-smoothstep(max(.45,1.-fwidth(r)),1.,r);}
 else if(pen.z<8.5)a=r<.25?mix(1.,.4,4.*r):r<.6?mix(.4,.12,(r-.25)/.35):.12*(1.-r)/.4;
 else if(pen.z<9.5){float x=abs(local.x);float edge=pow(1.-x,1.6)-abs(local.y);a=smoothstep(-.4*fwidth(edge),max(.001,.4*fwidth(edge)),edge)*(1.-x);}
 else if(pen.z<10.5)a=r<.25?mix(1.,.32,4.*r):.32*(1.-r)/.75;
 else a=r<.57?0.:r<.618?.24*(r-.57)/.048:r<.646?mix(.24,.97,(r-.618)/.028):
    r<.669?mix(.97,.64,(r-.646)/.023):r<.733?mix(.64,.15,(r-.669)/.064):
    r<.82?mix(.15,.05,(r-.733)/.087):.05*(1.-r)/.18;}
 a*=color.a;frag=vec4(hue*a,a);}
