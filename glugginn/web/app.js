// Skjáir Gluggans. Fjarstýringin kemur inn um App.key / App.back; gögn sótt um Box (Java).
import COAST from './iceland.js';
const Box = window.Box, $ = id => document.getElementById(id), view = $('view'), head = $('head'), bg = $('bg'), hintEl = $('hint');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const clean = s => (s || '').replace(/\u00AD/g, '').replace(/\s+/g, ' ').trim();
const fold = s => clean(s).toLowerCase().replace(/ð/g, 'd').replace(/þ/g, 'th').replace(/æ/g, 'ae').replace(/ø/g, 'o').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const DAYS = ['sunnudagur', 'mánudagur', 'þriðjudagur', 'miðvikudagur', 'fimmtudagur', 'föstudagur', 'laugardagur'];
const MONTHS = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
const two = n => (n < 10 ? '0' : '') + n;
const now = () => new Date();                       // Ísland er alltaf á UTC
const utc = s => new Date(s.replace(' ', 'T') + 'Z');
const is = (x, d) => x.toFixed(d).replace('.', ',').replace('-', '−');

// --- Geymsla ----------------------------------------------------------------
const json = s => { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } };
const load = (k, d) => { const v = json(Box.get(k)); return v == null ? d : v; };
const save = (k, v) => Box.set(k, JSON.stringify(v));
const DEFAULT_PLACES = [{ id: 5544, name: 'Höfn í Hornafirði', lat: 64.27, lon: -15.21 }, { id: 5982, name: 'Fáskrúðsfjörður', lat: 64.94, lon: -14.04 },
  { id: 1, name: 'Reykjavík', lat: 64.13, lon: -21.9 }, { id: 571, name: 'Egilsstaðir', lat: 65.28, lon: -14.4 }];
const places = () => { const p = load('places', null); return p && p.length ? p : DEFAULT_PLACES; };
const ships = () => load('ships', []);
const SIZES = ['Venjulegt', 'Stórt', 'Mjög stórt'];
const size = () => Math.max(0, Math.min(2, load('size', 0)));

// --- Gögn -------------------------------------------------------------------
let seq = 0; const waiting = {};
const ask = (fn, ...a) => new Promise(ok => { const id = ++seq; waiting[id] = ok; Box[fn](id, ...a); });
const cache = {};
async function cached(key, minutes, get) {
  const c = cache[key];
  if (c && Date.now() - c.at < minutes * 60000) return c.v;
  const v = await get();
  if (v) cache[key] = { v, at: Date.now() };
  return v || (c && c.v) || null;                  // gamalt er betra en ekkert
}
const xml = s => { if (!s) return null; const d = new DOMParser().parseFromString(s, 'text/xml'); return d.querySelector('parsererror') ? null : d; };
const tag = (n, t) => { const e = n.getElementsByTagName(t)[0]; return e ? e.textContent.trim() : ''; };
const ago = d => {
  const m = Math.round((now() - d) / 60000), one = x => x % 10 === 1 && x % 100 !== 11;
  if (isNaN(m)) return '';
  if (m < 2) return 'rétt í þessu';
  if (m < 60) return 'fyrir ' + m + (one(m) ? ' mínútu' : ' mínútum');
  const h = Math.round(m / 60);
  return h === 1 ? 'fyrir klukkutíma' : h < 24 ? 'fyrir ' + h + (one(h) ? ' klukkutíma' : ' klukkutímum') : d.getUTCDate() + '. ' + MONTHS[d.getUTCMonth()];
};
const rss = async feed => {
  const d = xml(await ask('fetch', 'https://www.mbl.is/feeds/' + feed + '/'));
  return d ? [...d.getElementsByTagName('item')].map(i => {
    const img = (/<img[^>]+src=["']([^"']+)/i.exec(tag(i, 'description')) || [])[1] || '';
    return { title: clean(tag(i, 'title')), url: tag(i, 'link').replace(/^http:/, 'https:'), img: img.replace(/^http:/, 'https:'), tag: tag(i, 'category'), date: tag(i, 'pubDate') };
  }).filter(i => i.title && /^https:\/\//.test(i.url)) : [];
};
// mbl gefur aðeins 20-60 nýjustu fréttirnar. Appið man það sem það hefur séð, svo eldri fréttir safnast upp.
async function mblNews(feed) {
  const fresh = await rss(feed), key = 'h_' + feed, seen = {};
  const all = fresh.concat(load(key, [])).filter(i => !seen[i.url] && (seen[i.url] = 1)).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 160);
  if (fresh.length) save(key, all);
  return all.length ? all : null;
}
const PAGE = 30;
const SOURCES = {
  mbl: { name: 'mbl.is', cats: [['Nýjast', 'nyjast'], ['Innlent', 'innlent'], ['Erlent', 'erlent'], ['Íþróttir', 'sport'], ['200 mílur', '200milur'], ['Viðskipti', 'vidskipti'], ['Fólk', 'folk'], ['Smartland', 'smartland'], ['Matur', 'matur'], ['Ferðalög', 'ferdalog']],
    page: async (c, n) => { const all = await cached('mbl' + c, 5, () => mblNews(c)); return all && { items: all.slice(n * PAGE, (n + 1) * PAGE), more: all.length > (n + 1) * PAGE }; } },
  visir: { name: 'Vísir', cats: [['Forsíða', ''], ['Nýjast', 'frettir'], ['Innlent', 'frettir-innlent'], ['Erlent', 'frettir-erlent'], ['Sport', 'sport'], ['Viðskipti', 'vidskipti'], ['Lífið', 'lifid'], ['Skoðun', 'skodanir'], ['Matur', 'matur']],
    page: async (c, n) => { const items = await cached('visir' + c + n, 5, async () => json(await ask('read', 'https://www.visir.is/' + (c ? 'f/' + c + (n ? '/' + (n + 1) : '') : ''), 'visir'))); return items && { items, more: !!c }; } },
};
const forecast = id => cached('f' + id, 20, async () => {
  const d = xml(await ask('fetch', 'https://xmlweather.vedur.is/?op_w=xml&type=forec&lang=is&view=xml&ids=' + id));
  const list = d ? [...d.getElementsByTagName('forecast')].map(f => ({ at: utc(tag(f, 'ftime')), F: +tag(f, 'F'), D: tag(f, 'D'), T: tag(f, 'T') === '' ? NaN : +tag(f, 'T'), W: tag(f, 'W') })).filter(f => !isNaN(f.at) && !isNaN(f.T)) : [];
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
const stations = () => cached('st', 600, async () => { const l = json(await ask('fetch', 'https://api.vedur.is/weather/stations')); return Array.isArray(l) ? l.filter(s => !s.ending) : null; });
const quakes = () => cached('q', 3, async () => {
  const from = new Date(Date.now() - 48 * 3600e3).toISOString().slice(0, 19) + 'Z';
  const d = json(await ask('fetch', 'https://api.vedur.is/quakes/events?format=json&start_time=' + from));
  if (!d || !Array.isArray(d.features)) return null;
  return { list: d.features.map(f => ({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], m: f.properties.magnitude, at: new Date(f.properties.time), depth: f.properties.depth, where: f.properties.region || '', type: f.properties.type, auto: f.properties.evaluation_mode === 'automatic' }))
    .filter(q => typeof q.m === 'number' && !isNaN(q.at) && (!q.type || q.type === 'earthquake')).sort((a, b) => b.at - a.at) };
});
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
  const night = isNight(at);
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
const isNight = at => { const h = at.getUTCHours(), m = at.getUTCMonth(); return m < 2 || m > 9 ? h < 9 || h >= 17 : m > 3 && m < 8 ? h < 4 || h >= 23 : h < 7 || h >= 20; };
const ICON = {
  paper: svg('<path d="M8 12h38v40H14a6 6 0 0 1-6-6z" fill="#fff"/><path d="M46 22h10v24a6 6 0 0 1-10 4z" fill="#c9d8ee"/><path d="M15 21h24M15 30h10M15 38h10M15 45h24" stroke="#1d4f91" stroke-width="4"/><path d="M29 28h10v12H29z" fill="#1d4f91"/>'),
  globe: svg('<circle cx="32" cy="32" r="24" fill="#fff"/><path d="M8 32h48M32 8c-16 14-16 34 0 48M32 8c16 14 16 34 0 48M13 19h38M13 45h38" fill="none" stroke="#8a2f3c" stroke-width="3.5"/>'),
  sun: svg(SUN(42, 20, 10) + CLOUD(8, '#fff')),
  ship: svg('<path d="M6 38h52l-7 16H14z" fill="#fff"/><path d="M16 24h26v12H16zM22 12h8v11h-8z" fill="#ffd23f"/><path d="M44 27h7v9h-7z" fill="#fff"/>'),
  quake: svg('<path d="M4 34h11l5-13 8 30 8-42 7 32 4-7h13" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>'),
  gear: svg('<path d="M10 18h44M10 32h44M10 46h44" stroke="#c8d3e3" stroke-width="5" stroke-linecap="round"/><circle cx="24" cy="18" r="6.5" fill="#fff"/><circle cx="42" cy="32" r="6.5" fill="#fff"/><circle cx="20" cy="46" r="6.5" fill="#fff"/>'),
};

// --- Skjáir -----------------------------------------------------------------
let screen = null, run = 0; const stack = [];
function show(s, push) {
  if (push && screen) stack.push(screen);
  screen = s; run++;
  view.className = 's' + size();
  s.y = s.y || 0; s.sel = s.sel || 0;
  bg.innerHTML = ''; setHead('');
  s.draw();
}
function setHead(html) { head.innerHTML = html; view.style.top = html ? head.offsetHeight + 'px' : '0'; }
function put(html, hint) { view.innerHTML = '<div class="inner">' + html + '</div>'; hintEl.textContent = hint || ''; scroller = view.firstElementChild; scroll(screen.y, true); }
const message = (t, hint) => put(`<div class="msg">${esc(t)}</div>`, hint || 'Til baka: fyrri skjár');

// Mjúkt scroll: síðan eltir markið jafnt og þétt, svo hún stekkur aldrei, líka þegar takka er haldið inni.
let scroller = null, pos = 0, target = 0, frame = 0, last = 0;
function paint() { if (scroller) scroller.style.transform = `translate3d(0,${-Math.round(pos * 2) / 2}px,0)`; }
function step(t) {
  const dt = Math.min(64, t - last || 16); last = t;
  pos += (target - pos) * (1 - Math.exp(-dt / 150));
  if (Math.abs(target - pos) < .4) { pos = target; frame = 0; } else frame = requestAnimationFrame(step);
  paint();
}
function scroll(y, jump) {
  if (!scroller) return;
  target = screen.y = Math.max(0, Math.min(y, scroller.offsetHeight - scroller.parentElement.clientHeight));
  if (jump) { cancelAnimationFrame(frame); frame = 0; pos = target; paint(); }
  else if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
}
const read = (s, k, rep) => scroll(s.y + (k === 'up' ? -1 : 1) * view.clientHeight * (rep ? .07 : .26));
function focus(jump) {
  (scroller || view).querySelectorAll('[data-i]').forEach(e => e.classList.toggle('on', +e.dataset.i === screen.sel));
  const el = scroller && scroller.querySelector(`[data-i="${screen.sel}"]`);
  if (!el || screen.fixed) return;
  const top = el.offsetTop, h = el.offsetHeight, room = scroller.parentElement.clientHeight, pad = Math.min(room * .2, (room - h) / 2);
  if (screen.sel === 0) return scroll(0, jump);     // aðeins hreyft nóg til að valið sjáist vel
  if (top - pad < screen.y) scroll(top - pad, jump); else if (top + h + pad > screen.y + room) scroll(top + h + pad - room, jump);
}
let moved = 0;
function move(s, k, rep, count) {
  if (rep && performance.now() - moved < 150) return false;
  const n = Math.max(0, Math.min(count - 1, s.sel + (k === 'down' ? 1 : -1)));
  if (n === s.sel) return false;
  moved = performance.now(); s.sel = n; focus(); return true;
}
/** Einfaldur valmyndarskjár: options() skilar [{label, small, star, go, side}] */
const menu = (title, options, hint) => ({ draw() {
  this.o = options(); this.sel = Math.min(this.sel, this.o.length - 1);
  put(`<h1>${esc(title)}</h1>` + this.o.map((o, i) => `<div class="opt" data-i="${i}"><div>${o.star ? '<span class="star">★</span>' : ''}${esc(o.label)}</div>${o.small ? `<small>${esc(o.small)}</small>` : ''}</div>`).join(''), hint || '▲ ▼ velja  ·  OK opnar  ·  Til baka: fyrri skjár');
  focus(true);
}, key(k, rep) {
  const o = this.o[this.sel];
  if (k === 'up' || k === 'down') move(this, k, rep, this.o.length);
  else if (k === 'ok') o.go(); else if (k === 'right' && o.side) o.side();
} });

const dateLine = d => { const s = DAYS[d.getUTCDay()]; return s[0].toUpperCase() + s.slice(1) + ' ' + d.getUTCDate() + '. ' + MONTHS[d.getUTCMonth()]; };
const clock = d => d.getUTCHours() + ':' + two(d.getUTCMinutes());
const nearest = list => list.reduce((a, b) => Math.abs(b.at - now()) < Math.abs(a.at - now()) ? b : a);

const home = { fixed: true, draw() {
  const d = now(), t = (i, c, ic, n, s, id) => `<div class="tile ${c}" data-i="${i}">${ic}<b>${n}</b><span${id ? ' id="' + id + '"' : ''}>${esc(s)}</span></div>`;
  put(`<div class="top"><div class="date">${dateLine(d)}</div><div class="clock">${clock(d)}</div></div><div class="tiles">` +
    t(0, 'mbl', ICON.paper, 'mbl.is', 'Fréttir') + t(1, 'visir', ICON.globe, 'Vísir', 'Fréttir') + t(2, 'vedur', ICON.sun, 'Veður', places()[0].name, 'wx') +
    t(3, 'skip', ICON.ship, 'Skip', 'MarineTraffic') + t(4, 'skjalfti', ICON.quake, 'Jarðskjálftar', 'Síðustu 48 tímar', 'qk') + t(5, 'still', ICON.gear, 'Stillingar', 'Letur og uppfærsla') + '</div>', 'Örvar velja  ·  OK opnar');
  focus(true);
  const mine = run, set = (id, s) => { const el = $(id); if (el && mine === run) el.textContent = s; };
  forecast(places()[0].id).then(f => { if (f) { const n = nearest(f); set('wx', deg(n.T) + '  ' + n.W); } });
  quakes().then(q => { if (q && q.list.length) set('qk', 'Stærsti: ' + is(Math.max(...q.list.map(x => x.m)), 1)); });
}, key(k) {
  const s = this.sel;
  if (k === 'ok') return [() => show(newsList('mbl'), 1), () => show(newsList('visir'), 1), () => show(weather(), 1), () => show(shipMenu(), 1), () => show(quakeScreen(), 1), () => show(settings(), 1)][s]();
  const n = k === 'left' ? s - (s % 3 ? 1 : 0) : k === 'right' ? s + (s % 3 < 2 ? 1 : 0) : k === 'up' ? s - 3 : s + 3;
  if (n >= 0 && n < 6 && n !== s) { this.sel = n; focus(); }
} };
const settings = () => menu('Stillingar', () => [
  { label: 'Leturstærð', small: SIZES[size()], go() { save('size', (size() + 1) % 3); show(screen); } },
  { label: 'Leita að uppfærslu', small: 'Útgáfa ' + Box.version(), go() { Box.update(); } },
], '▲ ▼ velja  ·  OK breytir  ·  Til baka: forsíða');

// --- Fréttir ----------------------------------------------------------------
function newsList(id) {
  const src = SOURCES[id]; let cat = 0, items = null, page = 0, more = false, busy = false, pending = 0;
  return { tabs() {
    setHead(`<div class="tabs"><div class="tab name">${src.name}</div>${src.cats.map((c, i) => `<div class="tab${i === cat ? ' sel' : ''}">${c[0]}</div>`).join('')}</div>`);
    const row = head.firstElementChild, t = row.children[cat + 1];
    row.style.transform = `translate3d(${-Math.max(0, Math.min(t.offsetLeft + t.offsetWidth / 2 - head.clientWidth / 2, row.scrollWidth - head.clientWidth + 40))}px,0,0)`;
  }, async draw() {
    this.tabs();
    if (items) { this.list(); return; }
    message('Sæki fréttir…', '◀ ▶ skipta um flokk');
    const mine = run, c = cat, got = await src.page(src.cats[c][1], 0);
    if (mine !== run || c !== cat) return;
    if (!got || !got.items.length) return message('Náði ekki í fréttirnar. Ýttu á OK til að reyna aftur.', '◀ ▶ skipta um flokk  ·  Til baka: forsíða');
    items = got.items; more = got.more; page = 0; this.list();
  }, row: (n, i) => `<div class="item" data-i="${i}"><div class="pic" data-img="${esc(n.img)}"></div><div><b>${esc(n.title)}</b><span>${esc([n.tag, n.date && ago(new Date(n.date))].filter(Boolean).join('  ·  '))}</span></div></div>`,
  end: () => more ? 'Fleiri fréttir' : 'Ekki fleiri fréttir í bili', list() {
    put(items.map(this.row).join('') + `<div class="opt more" data-i="${items.length}">${this.end()}</div>`, '▲ ▼ velja frétt  ·  ◀ ▶ skipta um flokk  ·  OK opnar');
    focus(true); this.pics();
  }, pics() {                                       // aðeins myndir nálægt valinni frétt
    view.querySelectorAll('.item').forEach((e, i) => { const p = e.firstElementChild; if (Math.abs(i - this.sel) < 7 && p.dataset.img) { p.style.backgroundImage = `url("${p.dataset.img}")`; p.dataset.img = ''; } });
  }, async next() {
    const end = scroller.lastElementChild;
    if (busy || !more) return;
    busy = true; end.textContent = 'Sæki fleiri…';
    const mine = run, c = cat, got = await src.page(src.cats[c][1], page + 1);
    busy = false;
    if (mine !== run || c !== cat) return;
    const have = {}; items.forEach(i => { have[i.url] = 1; });
    const fresh = got ? got.items.filter(i => !have[i.url]) : [];
    if (!got) { end.textContent = 'Náði ekki í fleiri. OK reynir aftur'; return; }
    page++; more = got.more && fresh.length > 0;
    const from = items.length; items = items.concat(fresh);
    end.insertAdjacentHTML('beforebegin', fresh.map((n, i) => this.row(n, from + i)).join(''));
    end.dataset.i = items.length; end.textContent = this.end();
    focus(); this.pics();
  }, key(k, rep) {
    if (k === 'left' || k === 'right') {
      const n = cat + (k === 'left' ? -1 : 1);
      if (n < 0 || n >= src.cats.length) return;
      cat = n; items = null; busy = false; this.sel = 0; this.y = 0; run++; this.tabs(); message('Sæki fréttir…', '◀ ▶ skipta um flokk');
      clearTimeout(pending); pending = setTimeout(() => { if (screen === this) this.draw(); }, 350); return;   // bíður meðan flett er hratt
    }
    if (!items) { if (k === 'ok') this.draw(); return; }
    if (k === 'ok') return this.sel < items.length ? show(reading(items[this.sel]), 1) : this.next();
    if (move(this, k, rep, items.length + 1)) this.pics();
  } };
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
      '▲ ▼ lesa  ·  haltu inni til að renna  ·  Til baka: fréttalisti');
    view.querySelectorAll('img').forEach(i => { i.onerror = () => i.remove(); });
  }, key(k, rep) {
    if (state === 'fail' && k === 'ok') return Box.page(n.url);
    if (state === 'ok' && (k === 'up' || k === 'down')) read(this, k, rep);
  } };
}

// --- Veður ------------------------------------------------------------------
const skyOf = w => { w = (w || '').toLowerCase(); return /heiðskírt/.test(w) ? 'clear' : /léttskýjað/.test(w) ? 'part' : /snjó|él|slydd|skafr|hagl/.test(w) ? 'snow' : /rign|skúr|súld/.test(w) ? 'rain' : 'cloud'; };
function sky(f) {
  const k = skyOf(f.W), bits = k === 'rain' ? 'drop' : k === 'snow' ? 'flake' : '';
  bg.innerHTML = `<div class="sky ${k}${isNight(f.at) ? ' night' : ''}">${bits ? Array.from({ length: 16 }, (_, i) => `<i class="${bits}" style="left:${(i * 37 % 100) + 3}%;animation-delay:${-(i * 1.7 % 9)}s"></i>`).join('') : ''}</div>`;
}
const feels = f => { const v = f.F * 3.6; return f.T <= 10 && v > 4.8 ? Math.round(13.12 + .6215 * f.T - 11.37 * Math.pow(v, .16) + .3965 * f.T * Math.pow(v, .16)) : f.T; };
const COLOR = { Yellow: 'Gul', Orange: 'Appelsínugul', Red: 'Rauð' };
const activeWarnings = (list, p) => (Array.isArray(list) ? list : []).filter(w => (w.category || []).indexOf('Met') >= 0 && new Date(w.expires) > now())
  .map(w => ({ w, color: ((w.parameter || {}).Color || ['Yellow'])[0], area: Object.keys(w.geocode_is || {}).map(k => w.geocode_is[k].join(', ')).join(', '), here: !!p && (w.polygon || []).some(q => inside(q, p.lat, p.lon)) })).sort((a, b) => b.here - a.here);
const when = s => { const d = new Date(s); return DAYS[d.getUTCDay()].slice(0, 3) + '. kl. ' + clock(d); };
function weather() {
  let at = 0;
  return { async draw() {
    const all = places(); at = Math.min(at, all.length - 1);
    const p = all[at], mine = run;
    if (!cache['f' + p.id]) message('Sæki veðrið…');
    const [f, warn, t1, t2] = await Promise.all([forecast(p.id), warnings(), textForecast(2), textForecast(5)]);
    if (mine !== run) return;
    if (!f) return message('Náði ekki í veðrið fyrir ' + p.name + '. Reyndu aftur síðar.', '◀ ▶ skipta um stað  ·  OK: velja staði');
    const n = nearest(f), today = now().toISOString().slice(0, 10), days = {};
    f.forEach(x => { const k = x.at.toISOString().slice(0, 10); (days[k] = days[k] || []).push(x); });
    const next = []; let l = n.at; f.forEach(x => { if (next.length < 10 && x.at - l >= 2 * 3600e3) { next.push(x); l = x.at; } });
    const rows = Object.keys(days).filter(k => k > today).slice(0, 7).map(k => { const d = days[k], T = d.map(x => x.T); return { noon: d.reduce((a, b) => Math.abs(b.at.getUTCHours() - 12) < Math.abs(a.at.getUTCHours() - 12) ? b : a), lo: Math.min(...T), hi: Math.max(...T) }; });
    const min = Math.min(...rows.map(r => r.lo)), span = Math.max(1, Math.max(...rows.map(r => r.hi)) - min);
    const t = (days[today] || [n]).map(x => x.T), met = activeWarnings(warn, p), fl = feels(n);
    sky(n);
    put(`<div class="wx"><div class="hero"><div><div class="pl">${esc(p.name)}</div><div class="big">${deg(n.T)}</div><div class="cond">${esc(n.W)}</div><div class="hl">Hæst ${deg(Math.max(...t))}  ·  Lægst ${deg(Math.min(...t))}</div><div class="dots">${all.length > 1 ? all.map((_, i) => `<i${i === at ? ' class="sel"' : ''}></i>`).join('') : ''}</div></div>` +
      `<div class="side">${icon(n.W, n.at)}<div class="facts"><div class="fact"><small>Vindur</small>${wind(n)}</div>${fl !== n.T ? `<div class="fact"><small>Finnst eins og</small>${deg(fl)}</div>` : ''}</div></div></div>` +
      (warn ? '' : '<div class="alert"><b>Náði ekki í viðvaranir.</b> Athugaðu vedur.is</div>') +
      (met.length ? `<div class="alert ${esc(met[0].color)}"><b>${COLOR[met[0].color] || ''} viðvörun: ${esc(met[0].w.headline_is)}</b>  ${esc(met[0].here ? 'hér' : met[0].area)}${met.length > 1 ? ` (+${met.length - 1})` : ''}</div>` : '') +
      `<div class="card"><h4>Næstu klukkutímar</h4><div class="hours">${next.map(x => `<div class="hour">${two(x.at.getUTCHours())}${icon(x.W, x.at)}<b>${deg(x.T)}</b><span class="wind">${wind(x).replace(' m/s', '')}</span></div>`).join('')}</div></div>` +
      `<div class="card"><h4>Næstu dagar</h4>${rows.map(r => `<div class="day"><div class="n">${dateLine(r.noon.at).split(' ')[0]} ${r.noon.at.getUTCDate()}.</div>${icon(r.noon.W, r.noon.at)}${wind(r.noon)}<div class="lo">${deg(r.lo)}</div><div class="bar"><i style="left:${(r.lo - min) / span * 100}%;width:${Math.max(4, (r.hi - r.lo) / span * 100)}%"></i></div><div class="hi">${deg(r.hi)}</div></div>`).join('')}</div>` +
      [t1, t2].filter(Boolean).map(x => `<div class="card txt"><h4>${esc(x.title)}</h4>${x.lines.map(s => `<p>${esc(s)}</p>`).join('')}</div>`).join('') +
      '<div class="src">Gögn: Veðurstofa Íslands, vedur.is</div></div>',
    (all.length > 1 ? '◀ ▶ næsti staður  ·  ' : '') + '▲ ▼ sjá meira  ·  OK: staðir' + (met.length ? ' og viðvaranir' : ''));
  }, key(k, rep) {
    if (k === 'up' || k === 'down') return read(this, k, rep);
    if (k === 'ok') return show(placeMenu(), 1);
    if (rep) return;
    const n = at + (k === 'left' ? -1 : 1);
    if (n >= 0 && n < places().length) { at = n; this.y = 0; run++; this.draw(); }
  }, go(i) { at = i; this.y = 0; } };
}
const placeMenu = () => menu('Staðir og viðvaranir', () => {
  const all = places(), met = activeWarnings((cache.w || {}).v, null);
  return (met.length ? [{ label: 'Viðvaranir', small: met.length + ' í gildi', go() { show(warningScreen(), 1); } }] : [])
    .concat({ label: 'Bæta við stað', go: findPlace })
    .concat(all.map((p, i) => ({ star: 1, label: p.name, small: '▶ breyta', go() { const w = stack.pop(); w.go(i); show(w); }, side() { show(placeEdit(p), 1); } })));
}, '▲ ▼ velja  ·  OK opnar  ·  ▶ færa eða taka út');
const placeEdit = p => menu(p.name, () => [
  { label: 'Setja fremst', go() { save('places', [p].concat(places().filter(x => x.id !== p.id))); App.back(); } },
].concat(places().length > 1 ? { label: 'Taka út', go() { save('places', places().filter(x => x.id !== p.id)); App.back(); } } : []));
const warningScreen = () => ({ draw() {
  put('<h1>Viðvaranir</h1>' + activeWarnings((cache.w || {}).v, null).map(x => `<div class="alert ${esc(x.color)}"><b>${COLOR[x.color] || ''} viðvörun: ${esc(x.w.headline_is)}</b><span>${esc(x.area)}</span><span>${when(x.w.onset)} til ${when(x.w.expires)}</span><span>${esc(clean(x.w.description_is))}</span></div>`).join(''), '▲ ▼ sjá meira  ·  Til baka: fyrri skjár');
}, key(k, rep) { if (k === 'up' || k === 'down') read(this, k, rep); } });
/** Bíður eftir svari og sýnir skilaboð á meðan; skilar null ef notandinn fór annað. */
async function busyScreen(text, work) {
  const s = { draw() { message(text); }, key() {} };
  show(s, 1); const mine = run, v = await work();
  if (mine !== run) return { left: true };
  stack.pop(); return { v };
}
const tell = t => show({ draw() { message(t, 'OK eða til baka'); }, key(k) { if (k === 'ok') App.back(); } }, 1);
async function findPlace() {
  const me = screen, text = clean(await ask('input', 'Nafn á stað'));
  if (!text || screen !== me) return;
  const r = await busyScreen('Leita að „' + text + '“…', async () => {
    const all = await stations(); if (!all) return null;
    const q = fold(text), have = {}; places().forEach(p => { have[p.id] = 1; });
    const hits = all.filter(s => fold(s.name).indexOf(q) >= 0 && !have[s.station]).sort((a, b) => fold(a.name).indexOf(q) - fold(b.name).indexOf(q) || a.name.length - b.name.length).slice(0, 10);
    const ok = await Promise.all(hits.map(s => forecast(s.station)));
    return hits.filter((_, i) => ok[i]);
  });
  if (r.left) return;
  screen = me;
  if (!r.v) return tell('Náði ekki sambandi við Veðurstofuna. Reyndu aftur.');
  if (!r.v.length) return tell('Fann enga spá fyrir „' + text + '“. Prófaðu stað í nágrenninu.');
  show(menu('Veldu stað', () => r.v.map(s => ({ label: s.name, go() { save('places', places().concat({ id: s.station, name: s.name, lat: s.lat, lon: s.lon })); App.back(); } })), '▲ ▼ velja  ·  OK bætir staðnum við'), 1);
}

// --- Jarðskjálftar ----------------------------------------------------------
const K = 1000 / 12.6, project = (lon, lat) => [(lon + 25.4) * K, (67.4 - lat) * K / Math.cos(65 * Math.PI / 180)];
function quakeScreen() {
  let sort = 0, list = null, data = null; const SORTS = ['Nýjustu', 'Stærstu'];
  const color = q => { const h = (now() - q.at) / 3600e3; return h < 4 ? '#ff4d3d' : h < 24 ? '#ff9f2e' : '#ffe08a'; }, r = m => Math.max(4, 4 + Math.max(0, m) * 6);
  return { async draw() {
    setHead(`<div class="tabs"><div class="tab name">Jarðskjálftar</div>${SORTS.map((s, i) => `<div class="tab${i === sort ? ' sel' : ''}">${s}</div>`).join('')}</div>`);
    view.style.top = '0';
    if (!data) message('Sæki jarðskjálfta…');
    const mine = run; data = await quakes();
    if (mine !== run) return;
    if (!data) return message('Náði ekki í jarðskjálftana. Ýttu á OK til að reyna aftur.');
    list = data.list.filter(q => q.m >= 1); if (!list.length) list = data.list.slice();
    if (sort) list.sort((a, b) => b.m - a.m);
    list = list.slice(0, 80);
    view.innerHTML = `<div class="qmap"><svg viewBox="0 0 1000 850"><path d="${COAST}" fill="#34476a" stroke="#6d84ad" stroke-width="2"/>${data.list.slice().reverse().map(q => { const [x, y] = project(q.lon, q.lat); return x < 0 || x > 1000 || y < 0 || y > 850 ? '' : `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r(q.m).toFixed(0)}" fill="${color(q)}" fill-opacity=".75" stroke="#101826"/>`; }).join('')}<g id="ring"></g>` +
      `<g font-size="25" fill="#b9c5d6"><circle cx="20" cy="800" r="9" fill="#ff4d3d"/><text x="38" y="809">4 tímar</text><circle cx="165" cy="800" r="9" fill="#ff9f2e"/><text x="183" y="809">24 tímar</text><circle cx="325" cy="800" r="9" fill="#ffe08a"/><text x="343" y="809">48 tímar</text></g></svg></div>` +
      `<div class="qlist"><div>${list.map((q, i) => `<div class="q" data-i="${i}"><div class="m" style="color:${color(q)}">${is(q.m, 1)}</div><div><b>${esc(q.where || 'Óþekktur staður')}</b><span>${ago(q.at)}${typeof q.depth === 'number' ? '  ·  ' + is(q.depth, 0) + ' km dýpi' : ''}${q.auto ? '  ·  óyfirfarið' : ''}</span></div></div>`).join('') || '<div class="q">Engir skjálftar mældir</div>'}</div></div>`;
    hintEl.textContent = `${data.list.length} skjálftar síðustu 48 tíma  ·  ▲ ▼ velja  ·  ◀ ▶ nýjustu eða stærstu  ·  Gögn: Veðurstofa Íslands`;
    scroller = view.querySelector('.qlist').firstElementChild; this.sel = Math.min(this.sel, Math.max(0, list.length - 1));
    scroll(this.y, true); focus(true); this.ring();
  }, ring() {
    const q = list[this.sel]; if (!q) return; const [x, y] = project(q.lon, q.lat);
    $('ring').innerHTML = `<circle cx="${x}" cy="${y}" r="${r(q.m) + 9}" fill="none" stroke="#fff" stroke-width="5"/>`;
  }, key(k, rep) {
    if (!data) { if (k === 'ok') { run++; this.draw(); } return; }
    if (k === 'left' || k === 'right') { const n = k === 'left' ? 0 : 1; if (n !== sort) { sort = n; this.sel = 0; this.y = 0; run++; this.draw(); } return; }
    if (k !== 'ok' && move(this, k, rep, list.length)) this.ring();
  } };
}

// --- Skip -------------------------------------------------------------------
const shipName = s => clean(s.replace(/_/g, ' ')).toLowerCase().replace(/(^|[\s.\-])([^\s.\-])/g, (m, a, b) => a + b.toUpperCase());
const shipMenu = () => menu('Skip', () => [
  { label: 'Kort: allt landið', go() { Box.map('land'); } }, { label: 'Kort: Hornafjörður', go() { Box.map('horn'); } }, { label: 'Leita að skipi', go: findShip },
].concat(ships().map(s => ({ star: 1, label: s.name, small: '▶ taka út', go() { Box.ship(s.mmsi, s.name); }, side() { show(shipEdit(s), 1); } }))), '▲ ▼ velja  ·  OK opnar' + (ships().length ? '  ·  ▶ taka skip út' : ''));
const shipEdit = s => menu('Taka ' + s.name + ' úr uppáhaldi?', () => [{ label: 'Nei, hætta við', go() { App.back(); } }, { label: 'Já, taka út', go() { save('ships', ships().filter(x => x.mmsi !== s.mmsi)); App.back(); } }]);
function saveShip(s) { const all = ships(); if (!all.some(x => x.mmsi === s.mmsi)) save('ships', all.concat({ mmsi: s.mmsi, name: shipName(s.name) })); }
async function findShip() {
  const me = screen, text = clean(await ask('input', 'Nafn á skipi'));
  if (!text || screen !== me) return;
  const r = await busyScreen('Leita að „' + text + '“… Þetta getur tekið hálfa mínútu.', async () => json(await ask('ships', fold(text))));
  if (r.left) { Box.cancel(); return; }
  screen = me;
  if (!r.v || r.v.error) return tell(r.v && r.v.error === 'old' ? 'Leitin þarf nýrra „Android System WebView“. Opnaðu kortið til að uppfæra.' : 'MarineTraffic svaraði ekki. Reyndu aftur eftir smástund.');
  if (!r.v.length) return tell('Fann ekkert skip með nafninu „' + text + '“.');
  show(menu('Veldu skip', () => r.v.map(s => ({ label: shipName(s.name), small: s.type, go: () => openShip(s) })), '▲ ▼ velja  ·  OK sýnir skipið'), 1);
}
async function openShip(s) {
  const me = screen, r = await busyScreen('Finn ' + shipName(s.name) + '…', async () => json(await ask('mmsi', s.id)));
  if (r.left) { Box.cancel(); return; }
  screen = me;
  if (!r.v || !r.v.mmsi) return tell('Náði ekki í staðsetningu skipsins. Reyndu aftur eftir smástund.');
  const ship = { mmsi: r.v.mmsi, name: s.name }, saved = ships().some(x => x.mmsi === ship.mmsi);
  show(menu(shipName(s.name), () => [{ label: 'Sýna á korti', go() { Box.ship(ship.mmsi, shipName(s.name)); } }]
    .concat(saved ? [] : { star: 1, label: 'Setja í uppáhald', go() { saveShip(ship); while (stack.length > 1) stack.pop(); show(shipMenu()); } })), 1);
}

setInterval(() => { const c = view.querySelector('.clock'); if (c) c.textContent = clock(now()); }, 5000);
const App = window.App = {
  key(k, rep) { screen.key(k, !!rep); },
  back() { if (!stack.length) return false; show(stack.pop()); return true; },
  answer(id, v) { const f = waiting[id]; delete waiting[id]; if (f) f(v); },
  resume() { if (screen === home) home.draw(); },
  saveShip(s) { saveShip(s); },
  shown() { if (screen && screen.o) show(screen); },   // kortinu lokað: listinn gæti hafa breyst
};
show(home);
