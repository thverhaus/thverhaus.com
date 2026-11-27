const fs=require('fs'),vm=require('vm'),assert=require('assert');
const root='WantMyMTV-TV/assets/';
const upstream=fs.readFileSync('qa/v025/upstream-player.js','utf8');
function fn(name,next){const start=upstream.indexOf('function '+name+'('),end=upstream.indexOf('\nfunction '+next+'(',start);assert(start>=0&&end>start);return upstream.slice(start,end);}
function setup(store={},count=24){
 let writes=0;const loaded=[],catalog=Array.from({length:count},(_,i)=>({id:String(i).padStart(11,'0'),label:'Track '+i}));
 const c={console,URL,Math,Object,Array,JSON,localStorage:{getItem:k=>store[k]||null,setItem(k,v){writes++;store[k]=v;}},databaseLoaded:true,allPlaylists:{other:['foreignId01']},channelInfo:{},currentChannel:'other',currentPlaylist:[],currentVideoIndex:0,loaded,HAFID_AFTER_DARK_CATALOG:catalog,isPlayingCommercial:false,videoBeforeCommercial:null,location:'https://wantmymtv.org/player.html',history:{replaceState(){}},CHANNEL_CONFIG:{},stopPlaylist(){},setPlaylistBadge(){},updateNowPlaying(){},playRandomCommercial(){c.ads++},ads:0,playNextVideo(){c.otherNext++},otherNext:0};
 c.window=c;c.player={loadVideoById(id){loaded.push(id)},getVideoData(){return {video_id:loaded.at(-1)}}};vm.createContext(c);
 vm.runInContext(fn('shuffleArray','openWelcomeModal'),c);vm.runInContext(fn('featuredShuffle','channelAdGap'),c);vm.runInContext(fn('loadChannel','onPlayerReady'),c);
 vm.runInContext(fs.readFileSync(root+'shuffle-bag.js','utf8'),c);vm.runInContext(fs.readFileSync(root+'after-dark.js','utf8'),c);
 return {c,store,loaded,get writes(){return writes},next(){c.playNextVideo()},queue(){return Array.from(c.currentPlaylist)},start(id){c.hafidStartAfterDark(id)}};
}
let store={},t=setup(store);t.start();assert.equal(t.loaded.length,1,'no unwanted first song');for(let i=0;i<7;i++)t.next();let played=t.loaded.slice(),pending=JSON.parse(store.hafidAfterDarkShuffleV1).remaining;
let r=setup(store);r.start();assert.equal(r.loaded[0],pending[0]);assert(!played.includes(r.loaded[0]));assert.deepEqual(r.queue(),pending);console.log('PASS restart/update keeps unplayed order and does not replay consumed songs');
const before=r.loaded.length;r.c.hafidUpdateAfterDark(r.c.HAFID_AFTER_DARK_CATALOG);assert.equal(r.loaded.length,before);assert.deepEqual(r.queue().slice(1),pending.slice(1));console.log('PASS unchanged sync neither restarts nor reshuffles or reinserts played songs');
const removed=pending[3],addition={id:'NEWtrack001',label:'new'};let edited=r.c.HAFID_AFTER_DARK_CATALOG.filter(x=>x.id!==removed).concat(addition);r.c.hafidUpdateAfterDark(edited);assert(!r.queue().includes(removed));assert.equal(r.queue().filter(id=>id===addition.id).length,1);assert(r.queue().slice(1).every(id=>!played.includes(id)));assert.deepEqual(r.queue().filter(id=>id!==addition.id),pending.filter(id=>id!==removed));console.log('PASS catalogue additions/removals preserve retained order and exclude consumed tracks');
let x=setup({},30);x.start();for(let i=1;i<30;i++)x.next();assert.equal(new Set(x.loaded).size,30);let last=x.loaded.at(-1);x.next();assert.notEqual(x.loaded.at(-1),last);assert.equal(x.loaded.length,31);console.log('PASS every ID once per cycle and no immediate repeat across cycle boundary');
let chosen=x.loaded[0];x.start(chosen);assert.equal(x.loaded.at(-1),chosen);assert.equal(new Set(x.queue()).size,x.queue().length);console.log('PASS explicit selection honored without duplicates in remaining queue');
x.c.currentChannel='other';x.next();assert.equal(x.c.otherNext,1);x.c.playRandomCommercial();assert.equal(x.c.ads,1);let old=x.c.playNextVideo;vm.runInContext(fs.readFileSync(root+'after-dark.js','utf8'),x.c);assert.strictEqual(x.c.playNextVideo,old);console.log('PASS other channels and commercials unchanged; bootstrap does not stack wrappers');
x.c.currentChannel='__hafid_after_dark';x.c.hafidAfterDarkTick();let n=x.writes;for(let i=0;i<100;i++)x.c.hafidAfterDarkTick();assert.equal(x.writes,n);console.log('PASS repeated polling of current song does not repeatedly write storage');
for(let bad of ['bad json',JSON.stringify({remaining:17,seen:[]})]){let f=setup({hafidAfterDarkShuffleV1:bad});f.start();assert(f.loaded[0]);}
let f=setup({},1);f.start();f.next();assert.equal(f.loaded[0],f.loaded[1]);console.log('PASS corrupt storage fallback and single-item list');
