// v0.27: thverhaus lists, persistent per-list shuffle, channel menu, commercials toggle.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const suite=fs.readFileSync('qa/v025/test-shuffle.cjs','utf8');
const setup=new Function('require',suite.slice(0,suite.indexOf('let store={},t=setup(store)'))+'\nreturn setup;')(require);
const ids=(p,n)=>Array.from({length:n},(_,i)=>(p+'0000000000'+i).slice(-11));
function data(over){return Object.assign({format:1,liveUpstream:['thisday'],hideOwn:[],lists:[{id:'grunge',name:'Grunge',icon:'🎸',ids:ids('g',20)},{id:'mtv-80s',name:'MTV 80s',icon:'📼',ids:ids('e',9000)}]},over||{});}
function boot(store,d){const t=setup(store);const c=t.c;c.allPlaylists.thisday=['thisday0001'];c.allPlaylists.commercials=ids('ad',5);c.channelInfo.thisday={name:'This Day'};c.videosSinceLastCommercial=0;
 c.HAFID_LISTS=d||data();vm.runInContext(fs.readFileSync('WantMyMTV-TV/assets/hafid-lists.js','utf8'),c);return t;}
let store={},t=boot(store),c=t.c;
assert.deepEqual(c.allPlaylists.__hafid_l_grunge.length,20);
const menu=c.hafidChannelMenu();assert.deepEqual(menu.map(m=>m.label),['🌙 Hafið after Dark','🇮🇸 Íslenskt — Hafid mtv','🎅 Jólin — Hafid mtv','🎸 Grunge','📼 MTV 80s','This Day']);console.log('PASS channel menu: own lists, thverhaus lists, live upstream only');
c.hafidStartList('grunge');for(let i=0;i<5;i++)c.playNextVideo();const played=t.loaded.slice();assert.equal(new Set(played).size,6);
let t2=boot(store),c2=t2.c;c2.hafidStartList('grunge');assert(!played.includes(t2.loaded[0]));console.log('PASS per-list unplayed bag persists across restart');
c2.hafidStartList('mtv-80s');for(let i=0;i<3;i++)c2.playNextVideo();let t3=boot(store);t3.c.hafidStartList('mtv-80s');assert(!t2.loaded.slice(-4).includes(t3.loaded[0]));console.log('PASS lists over 6000 songs keep their history');
// ads off: commercials skipped everywhere
c.currentChannel='other';c.playRandomCommercial();assert.equal(c.ads,0);assert.equal(c.otherNext,1);
c.hafidStartList('grunge');const n=t.loaded.length;for(let i=0;i<10;i++)c.playNextVideo();assert(t.loaded.slice(n).every(v=>!v.startsWith('000000000ad')&&!/^0+ad/.test(v)));console.log('PASS commercials off by default');
c.hafidSetAds(true);c.currentChannel='other';c.playRandomCommercial();assert.equal(c.ads,1);
c.hafidStartList('grunge');let seenAd=false;for(let i=0;i<12;i++){c.playNextVideo();if(c.allPlaylists.commercials.includes(t.loaded.at(-1)))seenAd=true;}assert(seenAd);console.log('PASS commercials on: inserted between songs in own lists');
// update while playing: keeps current song, removes deleted
c.hafidSetAds(false);c.hafidStartList('grunge');const cur=t.loaded.at(-1);const d=data();d.lists[0].ids=d.lists[0].ids.filter(v=>v!==c.currentPlaylist[1]).concat(['NEWsong0001']);const removed=c.currentPlaylist[1];
assert(c.hafidUpdateLists(d));assert.equal(c.currentPlaylist[0],cur);assert(!c.currentPlaylist.includes(removed));assert(c.currentPlaylist.includes('NEWsong0001'));console.log('PASS live update keeps playing song, applies edits');
// hidden list disappears, hideOwn respected, invalid data rejected
assert(c.hafidUpdateLists(data({hideOwn:['iceland'],lists:[data().lists[0]]})));assert(!c.allPlaylists.__hafid_l_mtv_80s&&!c.allPlaylists['__hafid_l_mtv-80s']);assert.deepEqual(c.hafidChannelMenu().map(m=>m.label),['🌙 Hafið after Dark','🎅 Jólin — Hafid mtv','🎸 Grunge','This Day']);
assert.equal(c.hafidUpdateLists({format:2}),false);assert.equal(c.hafidUpdateLists(null),false);console.log('PASS hiding and invalid data');
const w=c.playNextVideo;vm.runInContext(fs.readFileSync('WantMyMTV-TV/assets/hafid-lists.js','utf8'),c);assert.strictEqual(c.playNextVideo,w);console.log('PASS bootstrap does not stack wrappers');
