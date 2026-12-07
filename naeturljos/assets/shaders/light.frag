precision mediump float;
uniform vec2 uRes; uniform vec3 uCol; uniform float uBright;
void main(){vec2 v=gl_FragCoord.xy/uRes-0.5;
 float soft=1.0-0.45*dot(v,v);
 gl_FragColor=vec4(uCol*uBright*soft,1.0);}
