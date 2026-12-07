precision mediump float;
varying float vL; uniform float uBright;
void main(){float d=length(gl_PointCoord-0.5);
 float al=(1.0-smoothstep(0.0,0.5,d))*vL;
 vec3 c=mix(vec3(0.9,0.15,0.02),vec3(1.0,0.75,0.35),vL);
 gl_FragColor=vec4(c*al*uBright,1.0);}
