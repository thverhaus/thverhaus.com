attribute vec4 aP;
varying float vL;
void main(){gl_Position=vec4(aP.xy,0.0,1.0);gl_PointSize=aP.z;vL=aP.w;}
