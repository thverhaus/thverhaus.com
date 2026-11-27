// Tests graph ownership and fail-closed calibration with simulated audio nodes.
// This deliberately does not claim to test a real browser's DSP algorithm.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const code=fs.readFileSync('WantMyMTV-TV/assets/dsp-builtin.js','utf8');
function setup(mode){
 let renders=0,nativeNodes=0;
 class Node {constructor(){this.links=[];}connect(n){this.links.push(n);return n;}disconnect(){this.links=[];}}
 class Context {
  constructor(channels,frames,rate){this.frames=frames;this.destination=new Node();}
  createDynamicsCompressor(){nativeNodes++;const n=new Node();for(const p of ['threshold','knee','ratio','attack','release'])n[p]={value:0};n.reduction=-2;return n;}
  createGain(){this.gain=new Node();this.gain.gain={value:1};return this.gain;}
  createBuffer(channels,frames){const a=[new Float32Array(frames),new Float32Array(frames)];return {getChannelData:c=>a[c]};}
  createBufferSource(){const n=new Node();n.start=()=>{this.buffer=n.buffer};return n;}
  createAnalyser(){const n=new Node();n.getFloatTimeDomainData=a=>a.fill(.1);return n;}
  async startRendering(){renders++;const src=this.buffer.getChannelData(0),a=new Float32Array(src.length);let amp=Math.max(...src.subarray(0,1000));let response=amp>.01?.7:1;
   if(mode==='no-compression')response=1;if(mode==='invalid')response=NaN;if(mode==='boost-loud'&&amp>.01)response=1.2;
   for(let i=0;i<a.length;i++)a[i]=src[i]*1.7*response*this.gain.gain.value;
   return {getChannelData:()=>a};}
 }
 const c={window:null,OfflineAudioContext:Context};c.window=c;vm.createContext(c);vm.runInContext(code,c);
 return {create:()=>c.hafidBuiltinDsp.create(new Context()),renders:()=>renders,nodes:()=>nativeNodes};
}
(async()=>{
 let t=setup();assert.equal(t.renders(),0);assert.equal(t.nodes(),0);
 let graph=await t.create();assert.equal(t.renders(),3);let m=graph.read();assert(Math.abs(m.selfTestQuietGainDb)<.1);assert(m.selfTestLoudGainDb<0);assert(m.makeupCorrectionDb<0);assert.equal(m.limiter,false);
 const input=graph.input;graph.reset();assert.strictEqual(graph.input,input);assert.equal(graph.read().engine,'builtin-compressor');await t.create();assert.equal(t.renders(),3);graph.disconnect();
 console.log('PASS calibration compensates simulated makeup gain; native graph reset preserves source and calibration is reused');
 for(const mode of ['invalid','no-compression','boost-loud']){t=setup(mode);await assert.rejects(t.create());}
 console.log('PASS invalid, absent compression or unexpected gain fails before media attachment');
})().catch(e=>{console.error(e);process.exit(1)});
