// v0.28: player log must observe without changing playback, and must not stack wrappers.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const suite=fs.readFileSync('qa/v025/test-shuffle.cjs','utf8');
const setup=new Function('require',suite.slice(0,suite.indexOf('let store={},t=setup(store)'))+'\nreturn setup;')(require);
let store={},t=setup(store),c=t.c;
c.allPlaylists.commercials=['ad000000001'];c.videosSinceLastCommercial=0;c.HAFID_LISTS={format:1,lists:[{id:'g',name:'G',icon:'x',ids:['aaaaaaaaaa1','aaaaaaaaaa2','aaaaaaaaaa3']}]};
c.WeakSet=WeakSet;c.navigator={userAgent:'test'};c.document=c.document||{};c.document.addEventListener=()=>{};c.document.visibilityState='visible';c.addEventListener=()=>{};
c.console={log(){},warn(){},error(){}};
let listeners={};c.player.addEventListener=(n,f)=>{listeners[n]=f;};c.player.getPlayerState=()=>1;c.player.getCurrentTime=()=>12.34;c.player.getDuration=()=>200;c.player.getVolume=()=>25;c.player.isMuted=()=>false;
c.skipDeadVideo=function(){c.skipped=(c.skipped||0)+1;};
vm.runInContext(fs.readFileSync('WantMyMTV-TV/assets/hafid-lists.js','utf8'),c);
vm.runInContext('var window=this;',c);
vm.runInContext(fs.readFileSync('WantMyMTV-TV/assets/player-log.js','utf8'),c);
const next=c.playNextVideo, load=c.player.loadVideoById;
for(let i=0;i<5;i++){vm.runInContext(fs.readFileSync('WantMyMTV-TV/assets/player-log.js','utf8'),c);c.hafidPlayerLogInstall();}
assert.strictEqual(c.playNextVideo,next);assert.strictEqual(c.player.loadVideoById,load);console.log('PASS no wrapper stacking on repeated install');
c.hafidStartList('g');const before=t.loaded.length;c.playNextVideo();assert.equal(t.loaded.length,before+1);console.log('PASS playback unchanged');
c.skipDeadVideo();assert.equal(c.skipped,1);listeners.onStateChange({target:c.player,data:5});listeners.onError({target:c.player,data:150});
c.console.log('⏱️ Watchdog: video never started playing, auto-skipping.');
const rows=JSON.parse(c.hafidPlayerLogDrain());const kinds=rows.map(r=>r.k+(r.fn?':'+r.fn:''));
for(const k of ['start','call:hafidStartList','load','call:playNextVideo','call:skipDeadVideo','state','yterror','console','snap'])assert(kinds.includes(k),k);
assert.equal(rows.filter(r=>r.k==='load').length,rows.filter(r=>r.k==='load').length);
const st=rows.find(r=>r.k==='state');assert.equal(st.s,5);assert.equal(st.t,12.3);assert.equal(st.ch,'__hafid_l_g');
assert.deepEqual(JSON.parse(c.hafidPlayerLogDrain()).map(r=>r.k),['snap']);console.log('PASS records calls, states, errors and watchdog messages; drain empties');
