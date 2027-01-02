import { Readability } from '@mozilla/readability';

const clean = s => (s || '').replace(/\u00AD/g, '').replace(/\s+/g, ' ').trim();
const abs = u => { try { const x = new URL(u, document.baseURI); return /^https?:$/.test(x.protocol) ? x.href.replace(/^http:/, 'https:') : ''; } catch (e) { return ''; } };
const meta = n => { const m = document.querySelector(`meta[property="${n}"],meta[name="${n}"]`); return m ? clean(m.getAttribute('content')) : ''; };
const picture = el => {
  const i = el.querySelector('img');
  if (!i) return '';
  const set = (i.getAttribute('srcset') || i.getAttribute('data-srcset') || '').split(',')[0].trim().split(' ')[0];
  const src = [i.getAttribute('data-src'), i.getAttribute('src'), set].find(u => u && !/^data:/.test(u));
  return src ? abs(src) : '';
};

function visirList() {
  const seen = {}, out = [];
  document.querySelectorAll('article').forEach(a => {
    const links = [...a.querySelectorAll('a[href*="/g/"]')];
    const link = links.find(l => clean(l.textContent).length > 3);
    if (!link) return;
    const url = abs(link.getAttribute('href'));
    const id = (/\/g\/(\d+)/.exec(url) || [])[1];
    const title = clean(link.textContent);
    if (!id || seen[id] || !/^https:\/\/(www\.)?visir\.is\//.test(url)) return;
    seen[id] = 1;
    let tag = '';
    a.querySelectorAll('*').forEach(e => { if (!e.children.length && !link.contains(e)) { const t = clean(e.textContent); if (t && t.length < 28 && t !== title && !/:$/.test(t)) tag = t; } });
    out.push({ title, url, img: picture(a), tag });
  });
  return out.length > 4 ? out.slice(0, 40) : null;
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
