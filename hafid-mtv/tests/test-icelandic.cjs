const fs=require('fs'),vm=require('vm'),assert=require('assert');
const source=fs.readFileSync(process.env.PLAYER_JS || '/tmp/hafid-player-current.js','utf8');
function upstream(name){const start=source.indexOf('function '+name+'(');assert(start>=0);const end=source.indexOf('\nfunction ',start+1);return source.slice(start,end<0?undefined:end);}
const context={console:{log(){}},URL,window:null,location:'https://wantmymtv.org/player.html',setTimeout(){},document:{getElementById(){return {style:{},classList:{toggle(){}}}},querySelectorAll(){return[]},body:{classList:{remove(){}}}},loaded:[],originalAds:0};context.window=context;context.history={replaceState(){}};context.CHANNEL_CONFIG={getActiveChannelsForShuffle(){return ['80s']}};vm.createContext(context);
vm.runInContext(`let databaseLoaded=false,allPlaylists={},channelInfo={},currentChannel=null,currentPlaylist=[],currentVideoIndex=0,isPlayingCommercial=false,videoBeforeCommercial=null,videosSinceLastCommercial=0,channelAdTarget=0,isPlaylistMode=false;let player={loadVideoById(id){loaded.push(id)},playVideo(){}};function stopPlaylist(){isPlaylistMode=false}function setPlaylistBadge(){}function updateNowPlaying(){}function featuredShuffle(){return null}function channelAdPool(){return null}function playRandomCommercial(){originalAds++}`,context);
for(const name of ['shuffleArray','loadChannel','playNextVideo','previousVideo','nextVideo'])vm.runInContext(upstream(name),context);
context.HAFID_ICELAND_CATALOG=[{id:'aaaaaaaaaaa',artist:'A',song:'First'},{id:'bbbbbbbbbbb',artist:'B',song:'Second'},{id:'ccccccccccc',artist:'C',song:'Third'}];
const asset=fs.readFileSync('WantMyMTV-TV/assets/icelandic.js','utf8');vm.runInContext(asset,context);
assert.equal(context.hafidStartIceland().length,0,'wait for upstream database');
vm.runInContext(`databaseLoaded=true;allPlaylists={'80s':['foreignClip']};channelInfo={'80s':{name:'80s'}}`,context);
let menu=context.hafidStartIceland();assert.equal(menu.length,4);assert.equal(context.loaded.length,1);assert(context.HAFID_ICELAND_CATALOG.some(v=>v.id===context.loaded[0]));
context.hafidStartIceland('bbbbbbbbbbb');assert.equal(context.loaded.at(-1),'bbbbbbbbbbb','selected song plays first');
vm.runInContext(`for(let n=0;n<30;n++)nextVideo()`,context);
assert(context.loaded.every(id=>context.HAFID_ICELAND_CATALOG.some(v=>v.id===id)),'loop remains Icelandic across commercial thresholds and reshuffles');assert.equal(context.originalAds,0);
vm.runInContext(`previousVideo()`,context);assert(context.HAFID_ICELAND_CATALOG.some(v=>v.id===context.loaded.at(-1)));
vm.runInContext(`currentChannel='80s';playRandomCommercial()`,context);assert.equal(context.originalAds,1,'other channels retain original commercial path');
const wrapped=context.playRandomCommercial;context.hafidInstallIceland();assert.equal(context.playRandomCommercial,wrapped,'registration does not stack wrappers');
// The upstream database may be replaced after initial page load; reinstall our own channel.
vm.runInContext(`allPlaylists={};channelInfo={}`,context);assert(context.hafidInstallIceland());context.hafidStartIceland('aaaaaaaaaaa');assert.equal(context.loaded.at(-1),'aaaaaaaaaaa');
console.log('PASS: readiness, registration, random start, selected song, next/previous, loop, commercial isolation and idempotency against current upstream functions');
