layout(location=0)in vec2 corner;layout(location=1)in vec4 ends;layout(location=2)in vec4 pigment;layout(location=3)in vec4 brush;uniform vec2 size;
out vec2 local;flat out vec4 color;flat out vec4 pen;flat out float span;
void main(){vec2 delta=ends.zw-ends.xy;span=length(delta);vec2 axis=span>.001?delta/span:vec2(1,0),n=vec2(-axis.y,axis.x);
 float R=brush.x;vec2 p;
 if(brush.z<-.5){float t=corner.x*.5+.5;local=vec2(t*span,corner.y*R);
  p=mix(ends.xy,ends.zw,t)+(n+axis*mix(brush.y,brush.w,t))*local.y;}
 else if(brush.z<.5){local=vec2(mix(-R,span+R,corner.x*.5+.5),corner.y*R);p=ends.xy+axis*local.x+n*local.y;}
 else{local=corner;vec2 extent=vec2(corner.x*R,corner.y*brush.y);
 if(brush.z>=6.5)extent=mat2(ends.zw,vec2(-ends.w,ends.z))*extent;
 p=ends.xy+extent;}
 color=pigment;pen=brush;gl_Position=vec4(p/size*vec2(2,-2)+vec2(-1,1),0,1);}
