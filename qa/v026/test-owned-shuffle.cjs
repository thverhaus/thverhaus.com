// Run the shared persistence/cycle/sync regression suite against all owned channels.
const fs=require('fs');
const suite=fs.readFileSync('qa/v025/test-shuffle.cjs','utf8');
for(const [suffix,constant,key,file] of [['AfterDark','AFTER_DARK','__hafid_after_dark','after-dark.js'],['Iceland','ICELAND','__hafid_iceland','icelandic.js'],['Christmas','CHRISTMAS','__hafid_christmas','christmas.js']]){
 console.log('CHANNEL',suffix);
 let code=suite.replaceAll('AfterDark',suffix).replaceAll('AFTER_DARK',constant).replaceAll('__hafid_after_dark',key).replaceAll('after-dark.js',file);
 new Function('require',code)(require);
}
const vm=require('vm'),assert=require('assert');
const prefix=suite.slice(0,suite.indexOf('let store={},t=setup(store)'));
const setup=new Function('require',prefix+'\nreturn setup;')(require);
const t=setup(),c=t.c;
for(const [constant,file] of [['ICELAND','icelandic.js'],['CHRISTMAS','christmas.js']]){
 c['HAFID_'+constant+'_CATALOG']=c.HAFID_AFTER_DARK_CATALOG.slice();
 vm.runInContext(fs.readFileSync('WantMyMTV-TV/assets/'+file,'utf8'),c);
}
const channels=[['AfterDark','__hafid_after_dark'],['Iceland','__hafid_iceland'],['Christmas','__hafid_christmas']];
let firsts={};for(const [suffix] of channels){c['hafidStart'+suffix]();firsts[suffix]=t.loaded.at(-1);c.playNextVideo();}
let snapshots=JSON.parse(JSON.stringify(t.store));
for(const [suffix,key] of channels){
 c['hafidStart'+suffix]();assert.equal(c.currentChannel,key);assert(![firsts[suffix]].includes(t.loaded.at(-1)));
 for(const [other] of channels)if(other!==suffix)assert.equal(t.store['hafid'+other+'ShuffleV1'],snapshots['hafid'+other+'ShuffleV1']);
 snapshots=JSON.parse(JSON.stringify(t.store));
}
const wrapped=c.playNextVideo;for(const file of ['after-dark.js','icelandic.js','christmas.js'])vm.runInContext(fs.readFileSync('WantMyMTV-TV/assets/'+file,'utf8'),c);assert.strictEqual(c.playNextVideo,wrapped);
console.log('PASS three channels coexist, retain separate bags across switches and do not stack wrappers');
