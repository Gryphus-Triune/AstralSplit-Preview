in vec2 uv; out vec4 frag;
uniform sampler2D night,dawn,eclipse,mist,recovery,volume,gas;
uniform vec2 size,aim;uniform vec4 tints;uniform float clock,horizon,observing,ion,gasAge,restoring;
void main(){
 vec2 p=uv*size;vec2 q=(p-aim*25.+vec2(25.))/(size+50.);
 float split=clamp(horizon/size.y,.03,.98);
 float sy=q.y<split?q.y/split*(330./820.):330./820.+(q.y-split)/(1.-split)*(490./820.);
 vec2 normal=vec2(q.x,sy);
 vec2 imageSize=vec2(textureSize(night,0));float fit=max(size.x/imageSize.x,size.y/imageSize.y);
 vec2 crop=size/fit/imageSize,pano=vec2(.5,.34)*(1.-crop)+q*crop;
 vec2 sampleAt=mix(normal,pano,observing);
 vec3 col=texture(night,sampleAt).rgb*tints.x+texture(dawn,sampleAt).rgb*tints.y+texture(eclipse,sampleAt).rgb*tints.z+texture(mist,sampleAt).rgb*tints.w+texture(recovery,sampleAt).rgb*restoring;
 vec2 field=clamp(vec2(q.x,q.y*.86+.04)+.011*aim+.003*vec2(sin(clock*.1),cos(clock*.084)),0.,1.);
 vec4 cloud=vec4(0);
 for(int i=0;i<8;i++){vec2 tile=vec2(float(i%4),float(i/4));vec4 c=texture(volume,(tile+clamp(field+float(i)*.0017*aim,.001,.999))/vec2(4,2));cloud.rgb+=c.rgb*c.a*(1.-cloud.a);cloud.a+=(1.-cloud.a)*c.a;}
 col=mix(col,col*(1.-cloud.a)+cloud.rgb*mix(vec3(.76,.86,1.05),vec3(1.15,1.03,.88),tints.z),.48);
 if(ion>.001){vec2 gs=vec2(textureSize(gas,0)),extent=size+32.;vec2 scale=gs*max(extent.x/gs.x,extent.y/gs.y);vec2 guv=.5+(p-.5*size-aim*2.8)/scale;vec4 g=texture(gas,guv);float v=.5-.5*cos(gasAge*6.2831853/19.);float ridge=clamp(1.-length((guv-vec2(.445+.31*v,.64-.29*v))/vec2(.19,.27)),0.,1.);col+=g.rgb*g.a*(.72+.85*ridge)*ion;}
 frag=vec4(col,1.);
}
