in vec2 xy;in vec4 ink;flat in int halo;out vec4 frag;
void main(){float a;if(halo==1){float r=length(xy);a=r<.18?mix(1.,193./255.,r/.18):r<.42?mix(193./255.,86./255.,(r-.18)/.24):r<.74?mix(86./255.,14./255.,(r-.42)/.32):(14./255.)*clamp((1.-r)/.26,0.,1.);}else a=clamp(xy.y+.5-abs(xy.x),0.,1.);a*=ink.a;frag=vec4(ink.rgb*a,a);}
