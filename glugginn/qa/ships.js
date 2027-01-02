// Prófar JS-kóðann úr ShipFinder.java og WebScreen.java á afriti af svörum MarineTraffic (2. jan 2027). Engin köll á MarineTraffic.
const { chromium } = require('playwright-core'), fs = require('fs'), path = require('path'), J = path.join(__dirname, '../src/is/thverhaus/glugginn/');
const java = f => fs.readFileSync(J + f, 'utf8'), un = s => [...s.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(m => JSON.parse('"' + m[1].replace(/\\'/g, "'") + '"')).join('');
const finder = java('ShipFinder.java'), part = n => un(new RegExp('String ' + n + ' = ([\\s\\S]*?);\\n').exec(finder)[1]);
const popup = un(/evaluateJavascript\(("\(function\(\)\{var a=.*?\}\)\(\)")/.exec(java('WebScreen.java'))[1]);
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) process.exitCode = 1; };
const li = (id, n, t) => `<li class="MuiListItem-root"><a href="/en/ais/details/ships/shipid:${id}"><div class="MuiListItemText-root"><span class="MuiListItemText-primary"><span><b>${n}</b></span></span><p class="MuiListItemText-secondary"> ${t}</p></div></a><button></button></li>`;
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] }), p = await b.newPage();
  await p.setContent(`<input id="searchMarineTraffic"><ul></ul><script>let v='';searchMarineTraffic.onclick=()=>{const i=document.createElement('input');i.id='searchMT';document.body.append(i);i.addEventListener('input',()=>{v=i.value;setTimeout(()=>{document.querySelector('ul').innerHTML=v==='asgrimur'?${JSON.stringify(li(294511, 'ASGRIMUR HALLDORSSON', 'Trawler [IS]') + li(294511, 'ASGRIMUR HALLDORSSON', 'Trawler [IS]') + li(10047199, 'ASGRIMUR HALLDORSSON', 'Fishing Vessel [IS]'))}:''},900)})}</script>`);
  const poll = async (s, max) => { const t = Date.now(); for (;;) { const v = await p.evaluate(s); if (v || Date.now() - t > max) return v; await new Promise(r => setTimeout(r, 400)); } };
  let v = JSON.parse(await poll(part('SEARCH') + '("asgrimur")', 9000)); ok(v.length === 2 && v[0].id === '294511' && v[0].name === 'ASGRIMUR HALLDORSSON' && v[0].type === 'Trawler [IS]', 'leit: ' + JSON.stringify(v));
  await p.evaluate(() => { document.querySelector('#searchMT').remove(); delete window.__gl; document.querySelector('ul').innerHTML = ''; }); ok(await poll(part('SEARCH') + '("finnst ekki")', 15000) === '[]', 'ekkert skip fannst');
  await p.setContent('<title>Attention Required! | Cloudflare</title><h1>Sorry, you have been blocked</h1>'); ok(/blocked/.test(await p.evaluate(part('SEARCH') + '("x")')), 'lokun þekkist');
  await p.setContent('<title>ASGRIMUR</title><div>IMO</div><div>9225108</div><div>MMSI</div><div>251546000</div>'); ok(await p.evaluate(part('DETAILS')) === '{"mmsi":"251546000"}', 'MMSI lesið');
  await p.setContent('<a href="/en/photos/of/ships/shipid:294511/ship_name:X">m</a><a href="/en/ais/details/ships/shipid:294511/mmsi:251546000/imo:9225108/vessel:ASGRIMUR_HALLDORSSON">x</a>'); ok((await p.evaluate(popup)).join() === '251546000,ASGRIMUR_HALLDORSSON', 'valið skip lesið af korti');
  await p.setContent('<p>kort</p>'); ok(await p.evaluate(popup) === null, 'ekkert skip valið'); await b.close();
})();
