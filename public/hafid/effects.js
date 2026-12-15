// Allir effectar keyra í skjákortinu (WebGL), svo forskoðun og lokamynd eru alltaf eins.
"use strict";
const EFFECTS = [
  ["none", "Normal"], ["bw", "B&W"], ["vintage", "Vintage"], ["warm", "Warm"], ["cool", "Cool"], ["neon", "Neon"],
  ["fisheye", "Fisheye"], ["blur", "Blur edges"], ["mirror", "Mirror"], ["glitch", "Glitch"], ["pixel", "Pixel"], ["kaleido", "Kaleido"],
];
const FRAMES = [["none", "No frame"], ["logo", "Logo"], ["polaroid", "Polaroid"], ["lights", "Lights"]];

const VERT = "attribute vec2 p; varying vec2 v; void main(){ v=p*.5+.5; gl_Position=vec4(p,0.,1.); }";
const FRAG = `
precision highp float;
varying vec2 v; uniform sampler2D t; uniform int fx; uniform float zoom, light, asp;
vec3 src(vec2 p){ p=(p-.5)/zoom+.5; return texture2D(t, clamp(p,.001,.999)).rgb; }
float lum(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
void main(){
  vec2 p=v; vec2 q=(v-.5)*vec2(asp,1.); float r=length(q)/max(asp,1.); vec3 c;
  if(fx==6){ float d=length(q)/(.5*min(asp,1.)); float k=d<1.? mix(.45,1.,d*d):1.; p=.5+(v-.5)*k; }
  if(fx==8){ p.x=p.x<.5?p.x:1.-p.x; }
  if(fx==10){ vec2 n=vec2(64.*asp,64.); p=(floor(v*n)+.5)/n; }
  if(fx==11){ float a=atan(q.y,q.x), s=1.0471976, d=length(q); a=abs(mod(a,s)-s*.5); p=.5+vec2(cos(a),sin(a))*d*.9/vec2(asp,1.); p=abs(mod(p+1.,2.)-1.); }
  if(fx==7){
    float a=smoothstep(.2,.62,length(q)/min(1.,max(asp,.75)))*.03; c=vec3(0.);
    for(int i=0;i<24;i++){ float f=float(i); float s=sqrt((f+.5)/24.)*a; float g=f*2.39996; c+=src(p+vec2(cos(g)/asp,sin(g))*s); }
    c/=24.;
  } else if(fx==9){
    float b=floor(v.y*28.); float n=fract(sin(b*91.7)*4373.5); float o=n>.72?(n-.86)*.22:0.; p.x=abs(p.x+o); p.x=p.x>1.?2.-p.x:p.x;
    c=vec3(src(p+vec2(.014,0.)).r, src(p).g, src(p-vec2(.014,0.)).b);
  } else c=src(p);
  c=light>0.? 1.-pow(1.-c, vec3(1.+light*2.)) : pow(c, vec3(1.-light*1.6));
  if(fx==1){ c=vec3(smoothstep(.02,.95,lum(c))); }
  if(fx==2){ float l=lum(c); c=mix(vec3(l),c,.6)*vec3(1.08,.98,.8)+vec3(.07,.04,.03); c*=1.-.55*smoothstep(.28,.72,r); }
  if(fx==3){ c=c*vec3(1.13,1.02,.84)+vec3(.02,.005,0.); }
  if(fx==4){ c=c*vec3(.86,1.,1.16)+vec3(0.,.005,.02); }
  if(fx==5){ float l=smoothstep(.03,.92,lum(c)); c=l<.5? mix(vec3(.06,.01,.2),vec3(.95,.1,.55),l*2.) : mix(vec3(.95,.1,.55),vec3(.71,.98,.9),l*2.-1.); }
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`;

class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.init();
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    canvas.addEventListener("webglcontextrestored", () => this.init());
  }
  init() {
    const gl = this.gl = this.canvas.getContext("webgl", { alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error("webgl");
    const prog = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    this.u = Object.fromEntries(["fx", "zoom", "light", "asp"].map((n) => [n, gl.getUniformLocation(prog, n)]));
  }
  draw(source, w, h, o) {
    const gl = this.gl;
    if (gl.isContextLost()) return;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    gl.uniform1i(this.u.fx, EFFECTS.findIndex((e) => e[0] === o.effect));
    gl.uniform1f(this.u.zoom, o.zoom); gl.uniform1f(this.u.light, o.light); gl.uniform1f(this.u.asp, w / h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

// Rammar eru teiknaðir eins á forskoðun og lokamynd.
function drawFrame(ctx, w, h, frame, logo) {
  if (frame === "none" || !w) return;
  const u = Math.min(w, h), ratio = logo.naturalHeight / logo.naturalWidth || 0.4;
  const put = (lw, x, y) => ctx.drawImage(logo, x, y, lw, lw * ratio);
  if (frame === "logo") {
    const lw = u * 0.34;
    put(lw, w - lw - u * 0.03, h - lw * ratio - u * 0.03);
  } else if (frame === "polaroid") {
    const b = u * 0.045, foot = u * 0.2;
    ctx.fillStyle = "#fbfaf5";
    ctx.fillRect(0, 0, w, b); ctx.fillRect(0, 0, b, h); ctx.fillRect(w - b, 0, b, h); ctx.fillRect(0, h - foot, w, foot);
    const lw = u * 0.32;
    put(lw, b, h - foot / 2 - lw * ratio / 2);
    ctx.fillStyle = "#0b3b35"; ctx.textAlign = "right"; ctx.textBaseline = "middle";
    ctx.font = `600 ${u * 0.05}px system-ui, sans-serif`;
    ctx.fillText(new Date(Date.now() - 6 * 3600e3).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }), w - b * 1.4, h - foot / 2);
  } else if (frame === "lights") {
    const g = ctx.createLinearGradient(0, h - u * 0.45, 0, h);
    g.addColorStop(0, "rgba(4,31,28,0)"); g.addColorStop(1, "rgba(4,31,28,.85)");
    ctx.fillStyle = g; ctx.fillRect(0, h - u * 0.45, w, u * 0.45);
    const n = Math.max(7, Math.round(w / u * 9)), colors = ["#b5f5e6", "#ffd36b", "#ff8fa8"];
    const y = (x) => u * (0.035 + 0.055 * Math.abs(Math.sin((x / w) * Math.PI * 3)));
    ctx.strokeStyle = "#0b1f1c"; ctx.lineWidth = u * 0.005; ctx.beginPath();
    for (let x = 0; x <= w; x += w / 90) ctx.lineTo(x, y(x));
    ctx.stroke();
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * w;
      ctx.save(); ctx.fillStyle = ctx.shadowColor = colors[i % 3]; ctx.shadowBlur = u * 0.04;
      ctx.beginPath(); ctx.ellipse(x, y(x) + u * 0.022, u * 0.013, u * 0.019, 0, 0, 7); ctx.fill(); ctx.restore();
    }
    const lw = u * 0.42;
    put(lw, (w - lw) / 2, h - lw * ratio - u * 0.03);
  }
}
