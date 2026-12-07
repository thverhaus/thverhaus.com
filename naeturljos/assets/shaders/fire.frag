precision mediump float;
uniform sampler2D uN; uniform vec2 uRes;
uniform vec4 uOff; uniform vec4 uW; uniform vec4 uFl; uniform vec3 uPh; uniform float uBright; uniform vec2 uDrift;
float T(vec2 p){return texture2D(uN,p).r;}
vec3 logL(vec3 col,float h,vec2 p,vec2 A,vec2 B,float r,float li,float ph){
 vec2 pa=p-A; vec2 ba=B-A;
 float hh=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);
 vec2 dd=pa-ba*hh; float d=length(dd)-r;
 float m=1.0-smoothstep(-0.004,0.006,d);
 if(m<=0.0) return col;
 vec2 nrm=normalize(vec2(-ba.y,ba.x)); if(nrm.y<0.0) nrm=-nrm;
 float side=clamp(dot(dd,nrm)/r,-1.0,1.0);
 float top=clamp(side*0.5+0.5,0.0,1.0);
 float rnd=sqrt(clamp(1.0-side*side,0.0,1.0));
 vec3 bark=vec3(0.085,0.05,0.032)*(0.15+0.5*rnd+1.3*top*top*top)*(0.7+0.6*T(vec2(p.x*0.25+li*0.3,p.y*0.9)));
 float cr=T(vec2(p.x*0.06+li*0.17,p.y*0.10+li*0.41));
 float crack=0.8*(1.0-smoothstep(0.0,0.035,abs(cr-0.5)))*(0.15+0.85*top)*smoothstep(0.35,0.7,T(vec2(p.x*0.02+li*0.1,0.3+li*0.2)));
 float cf=0.75+0.25*sin(ph+cr*12.0);
 vec3 lc=bark+vec3(1.0,0.28,0.04)*crack*cf*1.3;
 lc+=vec3(0.5,0.18,0.03)*smoothstep(-0.012,0.0,d)*top;
 float over=clamp((h-0.55)*1.4,0.0,0.8)*smoothstep(0.2,0.9,side);
 return col*(1.0-m)+(lc*(1.0-over)+col*over)*m;
}
void main(){
 vec2 uv=gl_FragCoord.xy/uRes; float a=uRes.x/uRes.y;
 float px=(uv.x-0.5)*a-uDrift.x; float py=uv.y-uDrift.y; float y=py-0.13;
 float yc=clamp(y,0.0,1.0);
 float w=T(vec2(px*0.012+uW.x,y*0.010-uW.y))-0.5;
 float x=px+w*0.35*yc;
 float n=T(vec2(x*0.0384,y*0.0136-uOff.x))*0.5
   +T(vec2(x*0.0792+0.31,y*0.02805-uOff.y))*0.275
   +T(vec2(x*0.168+0.62,y*0.0595-uOff.z))*0.15125
   +T(vec2(x*0.36+0.93,y*0.1275-uOff.w))*0.0831875;
 n/=1.0094375;
 float px2=(x+(n-0.5)*0.30*yc)/(0.62*(1.0-0.55*yc)+0.02);
 float prof=sqrt(clamp(1.0-px2*px2,0.0,1.0));
 float heat=prof*(1.25-y*2.1)+(n-0.5)*2.6*(0.2+yc)*sqrt(prof+0.02)-0.12;
 float tg=T(vec2(x*0.040+0.71,y*0.0045-uW.z));
 heat-=(1.0-smoothstep(0.30,0.62,tg))*1.1*clamp(yc*2.2,0.0,1.0);
 heat*=smoothstep(-0.06,0.03,y);
 float h=clamp(heat,0.0,1.3);
 vec3 col=vec3(1.0,0.30,0.04)*smoothstep(0.0,0.38,h)+vec3(0.0,0.40,0.07)*smoothstep(0.28,0.68,h)+vec3(0.0,0.22,0.40)*smoothstep(0.65,1.1,h);
 col*=smoothstep(0.0,0.12,h)*0.75+0.25*smoothstep(0.0,0.05,h);
 float qy=(py-0.22)*1.15;
 col+=vec3(0.20,0.065,0.015)*exp(-(px*px+qy*qy)*3.2)*uFl.x+vec3(0.018,0.010,0.007);
 float bed=(1.0-smoothstep(0.0,0.085,py))*(1.0-smoothstep(0.35,0.75,abs(px)));
 float k=T(vec2(px*0.05+0.5,py*0.05+uW.w)); float k2=T(vec2(px*0.11+0.2,py*0.11));
 float ember=clamp(k*0.7+k2*0.5-0.35,0.0,1.0)*(0.8+0.2*sin(uFl.y+px*9.0));
 col=col*(1.0-bed*0.7)+(vec3(0.9,0.22,0.03)*ember*1.2+vec3(0.06,0.02,0.01))*bed;
 vec2 p=vec2(px,py);
 col=logL(col,h,p,vec2(-0.30,0.150),vec2(0.36,0.158),0.040,0.0,uPh.x);
 col=logL(col,h,p,vec2(0.66,0.045),vec2(-0.30,0.120),0.050,1.0,uPh.y);
 col=logL(col,h,p,vec2(-0.62,0.050),vec2(0.42,0.115),0.052,2.0,uPh.z);
 vec2 v=uv-0.5; col*=1.0-0.7*dot(v,v);
 gl_FragColor=vec4(col*uBright,1.0);
}
