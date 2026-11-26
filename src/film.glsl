in vec2 uv;out vec4 frag;uniform vec2 size,center;uniform float unit,strength;uniform vec4 frame;
float saturate(float v){return clamp(v,0.,1.);}vec3 saturate(vec3 v){return clamp(v,0.,1.);}vec2 mul(vec2 p,mat2 m){return m*p;}
/* FILM_SOURCE */
void main(){vec2 p=(uv*size-center)*vec2(1.,-1.)/unit;frag=milestoneFilm(p,frame,FILM_KIND)*strength;}
