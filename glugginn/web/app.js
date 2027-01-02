// Skjáir Gluggans. Fjarstýringin kemur inn um App.key / App.back; gögn sótt um Box (Java).
const Box = window.Box, view = document.getElementById('view'), hintEl = document.getElementById('hint');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const clean = s => (s || '').replace(/\u00AD/g, '').replace(/\s+/g, ' ').trim();
const DAYS = ['sunnudagur', 'mánudagur', 'þriðjudagur', 'miðvikudagur', 'fimmtudagur', 'föstudagur', 'laugardagur'];
const MONTHS = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
const two = n => (n < 10 ? '0' : '') + n;
const now = () => new Date();                       // Ísland er alltaf á UTC
const utc = s => new Date(s.replace(' ', 'T') + 'Z');

const PLACES = [[5544, 'Höfn í Hornafirði', 64.27, -15.21], [1, 'Reykjavík', 64.13, -21.9], [3471, 'Akureyri', 65.68, -18.1],
  [571, 'Egilsstaðir', 65.28, -14.4], [2644, 'Ísafjörður', 66.06, -23.2], [6015, 'Vestmannaeyjar', 63.44, -20.27]];

// --- Gögn -------------------------------------------------------------------
let seq = 0; const waiting = {};
const ask = (fn, ...a) => new Promise(ok => { const id = ++seq; waiting[id] = ok; Box[fn](id, ...a); });
const cache = {};
async function cached(key, minutes, load) {
  const c = cache[key];
  if (c && Date.now() - c.at < minutes * 60000) return c.v;
  const v = await load();
  if (v) cache[key] = { v, at: Date.now() };
  return v || (c && c.v) || null;                  // gamalt er betra en ekkert
}
const json = s => { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } };
const xml = s => { if (!s) return null; const d = new DOMParser().parseFromString(s, 'text/xml'); return d.querySelector('parsererror') ? null : d; };
const tag = (n, t) => { const e = n.getElementsByTagName(t)[0]; return e ? e.textContent.trim() : ''; };

const ago = d => {
  const m = Math.round((now() - d) / 60000);
  if (isNaN(m)) return '';
  if (m < 2) return 'rétt í þessu';
  const one = x => x % 10 === 1 && x !== 11;
  if (m < 60) return 'fyrir ' + m + (one(m) ? ' mínútu' : ' mínútum');
  const h = Math.round(m / 60);
  return h === 1 ? 'fyrir klukkutíma' : h < 24 ? 'fyrir ' + h + (one(h) ? ' klukkutíma' : ' klukkutímum') : d.getUTCDate() + '. ' + MONTHS[d.getUTCMonth()];
};
const news = {
  mbl: { name: 'mbl.is', load: async () => {
    const d = xml(await ask('fetch', 'https://www.mbl.is/feeds/fp/'));
    const list = d ? [...d.getElementsByTagName('item')].map(i => {
      const desc = tag(i, 'description');
      const img = (/<img[^>]+src=["']([^"']+)/i.exec(desc) || [])[1] || '';
      return { title: clean(tag(i, 'title')), url: tag(i, 'link').replace(/^http:/, 'https:'), img: img.replace(/^http:/, 'https:'), tag: tag(i, 'category'), date: tag(i, 'pubDate') };
    }).filter(i => i.title && /^https:\/\//.test(i.url)) : [];
    return list.length ? list : json(await ask('read', 'https://www.mbl.is/frettir/', 'mbl'));
  } },
  visir: { name: 'Vísir', load: async () => json(await ask('read', 'https://www.visir.is/', 'visir')) },
};
const forecast = id => cached('f' + id, 20, async () => {
  const d = xml(await ask('fetch', 'https://xmlweather.vedur.is/?op_w=xml&type=forec&lang=is&view=xml&ids=' + id));
  const list = d ? [...d.getElementsByTagName('forecast')].map(f => ({ at: utc(tag(f, 'ftime')), F: +tag(f, 'F'), D: tag(f, 'D'), T: +tag(f, 'T'), W: tag(f, 'W') })).filter(f => !isNaN(f.at) && !isNaN(f.T)) : [];
  return list.length ? list : null;
});
const textForecast = id => cached('t' + id, 20, async () => {
  const d = xml(await ask('fetch', 'https://xmlweather.vedur.is/?op_w=xml&type=txt&lang=is&view=xml&ids=' + id));
  const c = d && d.getElementsByTagName('content')[0];
  if (!c) return null;
  const html = new XMLSerializer().serializeToString(c).replace(/<br\s*\/?>/gi, '\n').replace(/&lt;br\s*\/?&gt;/gi, '\n').replace(/<[^>]+>/g, '');
  const t = document.createElement('textarea'); t.innerHTML = html;
  return { title: tag(d, 'title'), lines: t.value.split('\n').map(clean).filter(Boolean) };
});
const warnings = () => cached('w', 5, async () => json(await ask('fetch', 'https://api.vedur.is/cap/v1/capbroker/active/detailed/all')));
const inside = (poly, lat, lon) => {
  const p = poly.trim().split(/\s+/).map(c => c.split(',').map(Number)); let hit = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (p[i][1] > lon !== p[j][1] > lon && lat < (p[j][0] - p[i][0]) * (lon - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit;
  return hit;
};

// --- Teikningar -------------------------------------------------------------
const svg = (b, x) => `<svg viewBox="0 0 64 64" ${x || ''}>${b}</svg>`;
const SUN = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffc93c"/>` + [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M${x} ${y - r - 3}v-${r * .38}" stroke="#ffc93c" stroke-width="3.5" stroke-linecap="round" transform="rotate(${a} ${x} ${y})"/>`).join('');
const MOON = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M6-15A16 16 0 1 0 15 6 13 13 0 0 1 6-15z" fill="#e6dcff"/>`;
const CLOUD = (y, c) => `<path transform="translate(0 ${y})" d="M17 44a10 10 0 0 1 0-20 15 15 0 0 1 28-3 11.5 11.5 0 0 1 2 23z" fill="${c}"/>`;
function icon(w, at) {
  w = (w || '').toLowerCase();
  const h = at.getUTCHours(), m = at.getUTCMonth(), night = m < 2 || m > 9 ? h < 9 || h >= 17 : m > 3 && m < 8 ? h < 4 || h >= 23 : h < 7 || h >= 20;
  const sky = (x, y, r) => night ? MOON(x, y, r / 13) : SUN(x, y, r);
  if (/heiðskírt/.test(w)) return svg(sky(32, 32, 15));
  if (/léttskýjað/.test(w)) return svg(sky(42, 20, 10) + CLOUD(8, '#dfe8f3'));
  if (/^skýjað/.test(w)) return svg(sky(46, 18, 8) + CLOUD(4, '#dfe8f3'));
  const drop = '#6cb8ff', rain = [20, 31, 42].map(x => `<path d="M${x} 46l-4 11" stroke="${drop}" stroke-width="4" stroke-linecap="round"/>`).join('');
  const flakes = [18, 31, 44].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 57 : 50}" r="3.4" fill="#fff"/>`).join('');
  const cloud = CLOUD(-5, '#c3cedd'), some = /skúr|él/.test(w) ? sky(48, 14, 7) : '';
  if (/slydd/.test(w)) return svg(some + cloud + `<path d="M21 46l-4 11M43 46l-4 11" stroke="${drop}" stroke-width="4" stroke-linecap="round"/><circle cx="31" cy="53" r="3.6" fill="#fff"/>`);
  if (/snjó|él|skafr|hagl/.test(w)) return svg(some + cloud + flakes);
  if (/rign|skúr|súld|úrkom/.test(w)) return svg(some + cloud + rain);
  if (/þok|mist/.test(w)) return svg('<path d="M10 22h44M16 32h38M10 42h40" stroke="#c3cedd" stroke-width="5" stroke-linecap="round"/>');
  return svg(CLOUD(0, '#c3cedd'));
}
const DIR = ['N', 'NNA', 'NA', 'ANA', 'A', 'ASA', 'SA', 'SSA', 'S', 'SSV', 'SV', 'VSV', 'V', 'VNV', 'NV', 'NNV'];
const DIRNAME = { N: 'norðan', NNA: 'norðnorðaustan', NA: 'norðaustan', ANA: 'austnorðaustan', A: 'austan', ASA: 'austsuðaustan', SA: 'suðaustan', SSA: 'suðsuðaustan', S: 'sunnan', SSV: 'suðsuðvestan', SV: 'suðvestan', VSV: 'vestsuðvestan', V: 'vestan', VNV: 'vestnorðvestan', NV: 'norðvestan', NNV: 'norðnorðvestan' };
const wind = f => { const i = DIR.indexOf(f.D); return '<span class="wind">' + (i < 0 ? '' : svg('<path d="M32 4v50M14 38l18 20 18-20" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>', `style="transform:rotate(${i * 22.5}deg)"`)) + f.F + ' m/s</span>'; };
const deg = t => (t < 0 ? '−' + -t : t) + '°';
const ICON = {
  paper: svg('<path d="M8 12h38v40H14a6 6 0 0 1-6-6z" fill="#fff"/><path d="M46 22h10v24a6 6 0 0 1-10 4z" fill="#c9d8ee"/><path d="M15 21h24M15 30h10M15 38h10M15 45h24" stroke="#1d4f91" stroke-width="4"/><path d="M29 28h10v12H29z" fill="#1d4f91"/>'),
  globe: svg('<circle cx="32" cy="32" r="24" fill="#fff"/><path d="M8 32h48M32 8c-16 14-16 34 0 48M32 8c16 14 16 34 0 48M13 19h38M13 45h38" fill="none" stroke="#8a2f3c" stroke-width="3.5"/>'),
  sun: svg(SUN(42, 20, 10) + CLOUD(8, '#fff')),
  ship: svg('<path d="M6 38h52l-7 16H14z" fill="#fff"/><path d="M16 24h26v12H16zM22 12h8v11h-8z" fill="#ffd23f"/><path d="M44 27h7v9h-7z" fill="#fff"/>'),
};

// --- Skjáir -----------------------------------------------------------------
let screen = null, run = 0; const stack = [];
const big = () => Box.get('big') !== 'nei';
function show(s, push) {
  if (push && screen) stack.push(screen);
  screen = s; run++;
  view.className = big() ? 'big' : '';
  s.y = s.y || 0; s.sel = s.sel || 0;
  s.draw();
}
function put(html, hint) { view.innerHTML = '<div class="inner">' + html + '</div>'; hintEl.textContent = hint || ''; scroll(screen.y, true); }
const message = (t, hint) => put(`<div class="msg">${esc(t)}</div>`, hint || 'Til baka: fyrri skjár');
function scroll(y, jump) {
  const el = view.firstElementChild; if (!el) return;
  screen.y = Math.max(0, Math.min(y, el.offsetHeight - view.clientHeight));
  el.style.transition = jump ? 'none' : 'transform .22s ease-out';
  el.style.transform = `translate3d(0,${-screen.y}px,0)`;
}
function focus(jump) {
  const all = view.querySelectorAll('[data-i]');
  all.forEach(e => e.classList.toggle('on', +e.dataset.i === screen.sel));
  const el = view.querySelector(`[data-i="${screen.sel}"]`);
  if (!el || screen.fixed) return;
  const top = el.offsetTop, room = (view.clientHeight - el.offsetHeight) / 2;
  scroll(screen.sel === 0 ? 0 : top - room, jump);
}
const listKeys = count => function (k) {
  if (k === 'up' || k === 'down') { const n = Math.max(0, Math.min(count() - 1, this.sel + (k === 'down' ? 1 : -1))); if (n !== this.sel) { this.sel = n; focus(); } }
  else if (k === 'ok') this.open();
};

const dateLine = d => { const s = DAYS[d.getUTCDay()]; return s[0].toUpperCase() + s.slice(1) + ' ' + d.getUTCDate() + '. ' + MONTHS[d.getUTCMonth()]; };
const clock = d => d.getUTCHours() + ':' + two(d.getUTCMinutes());
const place = () => PLACES.find(p => String(p[0]) === Box.get('place')) || PLACES[0];
const nearest = list => list.reduce((a, b) => Math.abs(b.at - now()) < Math.abs(a.at - now()) ? b : a);

const home = { fixed: true, draw() {
  const d = now(), t = (i, c, ic, n, s, id) => `<div class="tile ${c}" data-i="${i}">${ic}<div><b>${n}</b><span${id ? ' id="' + id + '"' : ''}>${s}</span></div></div>`;
  put(`<div class="top"><div class="date">${dateLine(d)}</div><div class="clock">${clock(d)}</div></div><div class="tiles">` +
    t(0, 'mbl', ICON.paper, 'mbl.is', 'Fréttir') + t(1, 'visir', ICON.globe, 'Vísir', 'Fréttir') + t(2, 'vedur', ICON.sun, 'Veður', esc(place()[1]), 'wx') + t(3, 'skip', ICON.ship, 'Skip', 'MarineTraffic') +
    `</div><div class="row"><div class="btn" data-i="4">Letur: ${big() ? 'mjög stórt' : 'stórt'}</div><div class="btn" data-i="5">Leita að uppfærslu</div></div>`,
  'Örvar velja  ·  OK opnar');
  focus(true);
  const mine = run;
  forecast(place()[0]).then(f => {
    const el = document.getElementById('wx');
    if (f && el && mine === run) { const n = nearest(f); el.textContent = deg(n.T) + '  ' + n.W; }
  });
}, key(k) {
  const s = this.sel;
  if (k === 'ok') return [() => show(newsList('mbl'), 1), () => show(newsList('visir'), 1), () => show(weather(), 1), () => Box.map(),
    () => { Box.set('big', big() ? 'nei' : 'ja'); show(this); }, () => Box.update()][s]();
  const n = k === 'left' ? s - s % 2 : k === 'right' ? s - s % 2 + 1 : k === 'up' ? s - 2 : s + 2;
  if (n >= 0 && n < 6) { this.sel = n; focus(); }
} };

function newsList(id) {
  const src = news[id]; let items = null;
  return { async draw() {
    if (!items) message('Sæki fréttir…');
    const mine = run, got = await cached(id, 5, src.load);
    if (mine !== run) return;
    if (!got) return message('Náði ekki í fréttirnar. Ýttu á OK til að reyna aftur.');
    items = got; this.sel = Math.min(this.sel, items.length - 1);
    put(`<h1>${src.name}</h1>` + items.map((n, i) => `<div class="item" data-i="${i}"><div class="pic" data-img="${esc(n.img)}"></div><div><b>${esc(n.title)}</b><span>${esc([n.tag, n.date && ago(new Date(n.date))].filter(Boolean).join('  ·  '))}</span></div></div>`).join(''),
      '▲ ▼ velja frétt  ·  OK opnar  ·  Til baka: forsíða');
    focus(true); this.pics();
  }, pics() {                                       // aðeins myndir nálægt valinni frétt
    view.querySelectorAll('.item').forEach((e, i) => { const p = e.firstElementChild; if (Math.abs(i - this.sel) < 6 && p.dataset.img) { p.style.backgroundImage = `url("${p.dataset.img}")`; p.dataset.img = ''; } });
  }, key(k) { if (!items) { if (k === 'ok') this.draw(); return; } listKeys(() => items.length).call(this, k); if (k !== 'ok') this.pics(); },
  open() { show(reading(items[this.sel]), 1); } };
}
function reading(n) {
  let state = 'load';
  return { async draw() {
    state = 'load'; message('Opna fréttina…');
    const mine = run, a = await cached('a' + n.url, 30, async () => json(await ask('read', n.url, 'article')));
    if (mine !== run) return;
    if (!a) { state = 'fail'; return message('Þessi frétt opnast ekki í lesham. Ýttu á OK til að sjá vefsíðuna sjálfa.'); }
    state = 'ok';
    const img = a.img || n.img, kind = { p: s => `<p>${esc(s)}</p>`, h: s => `<h2>${esc(s)}</h2>`, q: s => `<p class="q">${esc(s)}</p>`, cap: s => `<p class="cap">${esc(s)}</p>`, img: s => `<img src="${esc(s)}">` };
    put(`<div class="art"><h1>${esc(n.title || a.title)}</h1>${a.by ? `<div class="by">${esc(a.by)}</div>` : ''}${img ? `<img src="${esc(img)}">` : ''}${a.blocks.map(b => kind[b.t](b.s)).join('')}<div class="end">Frétt lokið</div></div>`,
      '▲ ▼ lesa áfram  ·  Til baka: fréttalisti');
    view.querySelectorAll('img').forEach(i => { i.onerror = () => i.remove(); });
  }, key(k) {
    if (state === 'fail' && k === 'ok') return Box.page(n.url);
    if (state === 'ok') { if (k === 'down' || k === 'ok') scroll(this.y + view.clientHeight * .6); if (k === 'up') scroll(this.y - view.clientHeight * .6); }
  } };
}
function weather() {
  return { async draw() {
    message('Sæki veðrið…');
    const p = place(), mine = run;
    const [f, warn, t1, t2] = await Promise.all([forecast(p[0]), warnings(), textForecast(2), textForecast(5)]);
    if (mine !== run) return;
    if (!f) return message('Náði ekki í veðrið. Farðu til baka og reyndu aftur.');
    const n = nearest(f), start = now();
    const next = []; for (const x of f) if (x.at > n.at && x.at - (next.length ? next[next.length - 1].at : n.at) >= 3 * 3600e3 && next.length < 6) next.push(x);
    const days = {}; f.forEach(x => { const k = x.at.toISOString().slice(0, 10); (days[k] = days[k] || []).push(x); });
    const today = start.toISOString().slice(0, 10);
    const met = (Array.isArray(warn) ? warn : []).filter(w => (w.category || []).indexOf('Met') >= 0 && new Date(w.expires) > start)
      .map(w => ({ w, here: (w.polygon || []).some(q => inside(q, p[2], p[3])) })).sort((a, b) => b.here - a.here);
    const when = s => { const d = new Date(s); return DAYS[d.getUTCDay()].slice(0, 3) + '. kl. ' + clock(d); };
    const COL = { Yellow: 'Gul', Orange: 'Appelsínugul', Red: 'Rauð' };
    put(`<h1>${esc(p[1])}</h1><div class="now">${icon(n.W, n.at)}<div class="t">${deg(n.T)}</div><div class="d">${esc(n.W)}<br>${wind(n)} ${n.F ? DIRNAME[n.D] || '' : 'logn'}</div></div>` +
      (warn ? '' : '<div class="warn"><b>Náði ekki í viðvaranir</b><span>Athugaðu vedur.is</span></div>') +
      met.map(({ w, here }) => { const c = ((w.parameter || {}).Color || ['Yellow'])[0], area = Object.values(w.geocode_is || {}).map(a => a.join(', ')).join(', ');
        return `<div class="warn ${esc(c)}"><b>${COL[c] || ''} viðvörun: ${esc(w.headline_is)}</b><span>${esc(area)}${here ? ' (hér)' : ''}  ·  ${when(w.onset)} til ${when(w.expires)}</span>${here ? `<span>${esc(clean(w.description_is))}</span>` : ''}</div>`; }).join('') +
      `<div class="hours">${next.map(x => `<div class="hour">${clock(x.at)}${icon(x.W, x.at)}<b>${deg(x.T)}</b>${wind(x)}</div>`).join('')}</div>` +
      '<h3>Næstu dagar</h3>' + Object.keys(days).filter(k => k > today).slice(0, 7).map(k => {
        const l = days[k], noon = l.reduce((a, b) => Math.abs(b.at.getUTCHours() - 12) < Math.abs(a.at.getUTCHours() - 12) ? b : a), T = l.map(x => x.T), lo = Math.min(...T), hi = Math.max(...T);
        return `<div class="day"><div class="n">${dateLine(noon.at).replace(/ (\S+)$/, '')} ${MONTHS[noon.at.getUTCMonth()].slice(0, 3)}</div>${icon(noon.W, noon.at)}<div class="t">${lo === hi ? deg(lo) : deg(lo) + ' til ' + deg(hi)}</div>${wind(noon)}<div class="w">${esc(noon.W)}</div></div>`; }).join('') +
      [t1, t2].filter(Boolean).map(t => `<div class="txt"><h3>${esc(t.title)}</h3>${t.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div>`).join('') +
      '<div class="src">Gögn: Veðurstofa Íslands, vedur.is</div>',
    '▲ ▼ sjá meira  ·  OK: skipta um stað  ·  Til baka: forsíða');
  }, key(k) {
    if (k === 'down') scroll(this.y + view.clientHeight * .6);
    if (k === 'up') scroll(this.y - view.clientHeight * .6);
    if (k === 'ok') show(places(), 1);
  } };
}
function places() {
  return { sel: PLACES.indexOf(place()), draw() {
    put('<h1>Veldu stað</h1>' + PLACES.map((p, i) => `<div class="place" data-i="${i}">${esc(p[1])}</div>`).join(''), '▲ ▼ velja  ·  OK staðfestir');
    focus(true);
  }, key: listKeys(() => PLACES.length), open() { Box.set('place', String(PLACES[this.sel][0])); const w = stack.pop(); w.y = 0; show(w); } };
}

setInterval(() => { const c = view.querySelector('.clock'); if (c) c.textContent = clock(now()); }, 5000);
window.App = {
  key(k) { screen.key(k); },
  back() { if (!stack.length) return false; show(stack.pop()); return true; },
  answer(id, v) { const f = waiting[id]; delete waiting[id]; if (f) f(v); },
  resume() { if (screen === home) home.draw(); },
};
show(home);
