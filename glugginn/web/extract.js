import { Readability } from '@mozilla/readability';

const clean = s => (s || '').replace(/\u00AD/g, '').replace(/\s+/g, ' ').trim();
const abs = u => { try { const x = new URL(u, document.baseURI); return /^https?:$/.test(x.protocol) ? x.href.replace(/^http:/, 'https:') : ''; } catch (e) { return ''; } };
const meta = n => { const m = document.querySelector(`meta[property="${n}"],meta[name="${n}"]`); return m ? clean(m.getAttribute('content')) : ''; };
const picture = el => {
  const i = el.querySelector('img');
  if (i) {
    const set = (i.getAttribute('srcset') || i.getAttribute('data-srcset') || '').split(',')[0].trim().split(' ')[0];
    const src = [i.getAttribute('data-src'), i.getAttribute('src'), set].find(u => u && !/^data:/.test(u));
    if (src) return abs(src);
  }
  // Mynd sem bakgrunnur eða í data-eigind
  const all = [el, ...el.querySelectorAll('*')];
  for (const e of all) {
    const bg = /url\(\s*["']?([^"')]+)/.exec(e.getAttribute('style') || '');
    if (bg && !/^data:/.test(bg[1])) return abs(bg[1]);
    for (const a of [...e.attributes]) if (/^data-/.test(a.name) && /^(https?:)?\/[^\s]*\.(jpe?g|png|webp)/i.test(a.value)) return abs(a.value);
  }
  return '';
};
const stamp = s => { const m = /(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(\d{1,2}):(\d{2})/.exec(s || ''); return m ? new Date(Date.UTC(+m[3], m[2] - 1, +m[1], +m[4], +m[5])).toISOString() : ''; };

function visirList() {
  const seen = {}, out = [];
  let arts = [...document.querySelectorAll('article')].map(a => ({ a, time: a.querySelector('time') }));
  // Flokkasíður: fréttirnar í tímaröð eru með tíma, „Mest lesið“ til hliðar ekki
  if (arts.filter(x => x.time).length > 4) arts = arts.filter(x => x.time);
  arts.forEach(({ a, time }) => {
    const links = [...a.querySelectorAll('a[href*="/g/"]')];
    const link = links.find(l => l.closest('h1,h2,h3,h4') && clean(l.textContent)) || links.find(l => clean(l.textContent).length > 3 && !/^Fréttamynd/.test(clean(l.textContent)));
    if (!link) return;
    const url = abs(link.getAttribute('href'));
    const id = (/\/g\/(\d+)/.exec(url) || [])[1];
    const title = clean(link.textContent);
    if (!id || seen[id] || !/^https:\/\/(www\.)?visir\.is\//.test(url)) return;
    seen[id] = 1;
    let tag = '';
    const cat = [...a.querySelectorAll('a[href*="/f/"],a[href*="/p/"]')].pop();
    if (cat) tag = clean(cat.textContent);
    else a.querySelectorAll('*').forEach(e => { if (!e.children.length && !link.contains(e) && !(time && time.contains(e))) { const t = clean(e.textContent); if (t && t.length < 28 && t !== title && !/:$|^Fréttamynd|^\d+$/.test(t)) tag = t; } });
    out.push({ title, url, img: picture(a), tag, date: time ? stamp(time.textContent) || time.getAttribute('datetime') || '' : '' });
  });
  return out.length > 4 ? out.slice(0, 60) : null;
}
function mblList() {
  const seen = {}, out = [];
  document.querySelectorAll('a[href]').forEach(l => {
    const url = abs(l.getAttribute('href')), title = clean(l.textContent);
    if (!/^https:\/\/www\.mbl\.is\/.+\/20\d\d\/\d\d\/\d\d\//.test(url) || title.length < 12 || title.length > 160 || seen[url]) return;
    seen[url] = 1;
    out.push({ title, url, img: picture(l.parentElement || l), tag: '' });
  });
  return out.length > 4 ? out.slice(0, 40) : null;
}
function article() {
  const lead = abs(meta('og:image')), ogTitle = meta('og:title');
  const r = new Readability(document.cloneNode(true), { charThreshold: 200 }).parse();
  if (!r || !r.content) return null;
  const body = new DOMParser().parseFromString(r.content, 'text/html').body;
  const blocks = [], name = u => u.split('?')[0].split('/').pop(), pics = { [name(lead)]: 1 };
  let chars = 0;
  const add = (t, s) => { s = clean(s); if (s && !/^auglýsing(ar)?\.?$/i.test(s)) { blocks.push({ t, s }); if (t === 'p') chars += s.length; } };
  const walk = el => {
    for (const n of [...el.childNodes]) {
      if (n.nodeType === 3) { add('p', n.textContent); continue; }
      if (n.nodeType !== 1) continue;
      const k = n.tagName;
      if (/^(SCRIPT|STYLE|IFRAME|FORM|BUTTON|ASIDE|NAV)$/.test(k)) continue;
      if (k === 'IMG') { const u = picture(n.parentElement); if (u && !pics[name(u)]) { pics[name(u)] = 1; blocks.push({ t: 'img', s: u }); } continue; }
      if (k === 'FIGCAPTION') { add('cap', n.textContent); continue; }
      if (/^H[1-6]$/.test(k)) { add('h', n.textContent); continue; }
      if (/^(P|LI|BLOCKQUOTE)$/.test(k) && !n.querySelector('img,p')) { add(k === 'BLOCKQUOTE' ? 'q' : 'p', n.textContent); continue; }
      if (n.querySelector('p,img,h1,h2,h3,h4,li,blockquote,div,figure')) walk(n); else add('p', n.textContent);
    }
  };
  walk(body);
  if (chars < 120) return null;
  return { title: clean(ogTitle || r.title), by: clean(r.byline).slice(0, 80), img: lead, blocks };
}
window.GluggiExtract = kind => {
  let v = null;
  try { v = kind === 'visir' ? visirList() : kind === 'mbl' ? mblList() : article(); } catch (e) { console.log('extract', e); }
  return v ? JSON.stringify(v) : '';
};
