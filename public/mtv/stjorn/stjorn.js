"use strict";
// Stjórnborð fyrir lista Hafið MTV appsins. Allur texti frá YouTube er settur inn sem texti, aldrei HTML.
const API = "/api/mtv/admin/";
const app = document.getElementById("app");
const busy = document.getElementById("busy");
const OWN = [["iceland", "🇮🇸 Íslenskt"], ["christmas", "🎅 Jólin"], ["afterdark", "🌙 Hafið after Dark"]];
const LIVE_NAMES = { thisday: "This Day in MTV History" };
const PAGE = 150;

function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "on") for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
    else if (k === "class") e.className = v;
    else if (v !== undefined && v !== null && v !== false) e[k] = v;
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) e.append(kid.nodeType ? kid : String(kid));
  return e;
}

async function call(action, body, method) {
  busy.textContent = "…";
  try {
    const r = await fetch(API + action, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { method: method || "GET" });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && j.error === "auth") { start(); throw new Error("Þú ert ekki skráður inn."); }
    if (!r.ok) throw new Error(j.error && j.error.length > 12 ? j.error : ({ wrong: "Rangt lykilorð.", locked: `Of margar tilraunir. Reyndu aftur eftir ${j.seconds} sek.`, short: "Lykilorðið þarf að vera minnst 8 stafir.", exists: "Lykilorð er þegar til." }[j.error] || "Villa: " + (j.error || r.status)));
    return j;
  } finally { busy.textContent = ""; }
}

function flash(text, err) {
  const m = el("div", { class: "msg" + (err ? " err" : ""), textContent: text });
  app.prepend(m); setTimeout(() => m.remove(), 5000);
}

async function start() {
  const s = await (await fetch(API + "status")).json();
  document.getElementById("logout").hidden = !s.authed;
  if (s.authed) return home();
  app.replaceChildren();
  const pw = el("input", { type: "password", placeholder: "Lykilorð", autocomplete: s.setup ? "current-password" : "new-password" });
  const form = el("form", { class: "card", on: { submit: async (e) => {
    e.preventDefault();
    try { await call(s.setup ? "login" : "setup", { password: pw.value }); start(); } catch (err) { flash(err.message, true); }
  } } },
    el("h2", { textContent: s.setup ? "Skrá inn" : "Búa til lykilorð" }),
    s.setup ? null : el("p", { class: "muted", textContent: "Þetta er í fyrsta sinn. Veldu lykilorð (minnst 8 stafir). Það er bara hægt einu sinni." }),
    el("div", { class: "row" }, pw, el("button", { textContent: s.setup ? "Skrá inn" : "Vista" })));
  app.append(form); pw.focus();
}

document.getElementById("logout").addEventListener("click", async () => { await call("logout", {}); start(); });

async function home() {
  const [d, jobs] = await Promise.all([call("lists"), call("jobs")]);
  app.replaceChildren();
  if (jobs.unchecked || jobs.jobs.length) {
    app.append(el("div", { class: "msg", textContent: jobs.unchecked
      ? `⏳ Er að fara yfir lögin: ${jobs.unchecked.toLocaleString("is")} af ${jobs.total.toLocaleString("is")} eftir. Dauð myndbönd og augljóst drasl fara sjálfkrafa út. Þú getur samt byrjað.`
      : "⏳ Er að vinna (" + jobs.jobs.join(", ") + ")…" }));
  }
  if (jobs.lastError) app.append(el("div", { class: "msg err", textContent: `Síðasta villa (${jobs.lastError.job}): ${jobs.lastError.error}` }));

  app.append(el("h2", { textContent: "Þínir listar" }));
  const ul = el("ul", { class: "lists" });
  d.lists.forEach((l, i) => {
    ul.append(el("li", { class: l.hidden ? "hidden" : "" },
      el("span", { textContent: l.icon }),
      el("span", { class: "name", on: { click: () => openList(l.id) } }, l.name,
        el("small", { textContent: `${l.count.toLocaleString("is")} lög` + (l.removed ? ` · ${l.removed} fjarlægð` : "") + (l.source.startsWith("youtube:") ? " · YouTube" : l.source.startsWith("upstream:") ? " · afrit frá wantmymtv" : "") })),
      el("button", { class: "secondary", textContent: "▲", title: "Færa upp", disabled: i === 0, on: { click: () => upd({ id: l.id, move: -1 }) } }),
      el("button", { class: "secondary", textContent: "▼", title: "Færa niður", disabled: i === d.lists.length - 1, on: { click: () => upd({ id: l.id, move: 1 }) } }),
      el("button", { class: "toggle" + (l.hidden ? " off" : ""), textContent: l.hidden ? "Falinn" : "Sýnilegur", on: { click: () => upd({ id: l.id, hidden: !l.hidden }) } }),
      el("button", { textContent: "Opna", on: { click: () => openList(l.id) } })));
  });
  app.append(ul);

  app.append(el("h2", { textContent: "Í appinu sjálfu" }));
  const own = el("ul", { class: "lists" });
  for (const [k, label] of OWN) {
    const hidden = d.hideOwn.includes(k);
    own.append(el("li", { class: hidden ? "hidden" : "" }, el("span", { class: "name", textContent: label }),
      el("button", { class: "toggle" + (hidden ? " off" : ""), textContent: hidden ? "Falinn" : "Sýnilegur", on: { click: () => settings({ hideOwn: hidden ? d.hideOwn.filter((x) => x !== k) : [...d.hideOwn, k] }) } })));
  }
  for (const k of new Set([...Object.keys(LIVE_NAMES), ...d.liveUpstream])) {
    const on = d.liveUpstream.includes(k);
    own.append(el("li", { class: on ? "" : "hidden" }, el("span", { class: "name" }, LIVE_NAMES[k] || k, el("small", { textContent: "lifandi frá wantmymtv" })),
      el("button", { class: "toggle" + (on ? "" : " off"), textContent: on ? "Sýnilegur" : "Falinn", on: { click: () => settings({ liveUpstream: on ? d.liveUpstream.filter((x) => x !== k) : [...d.liveUpstream, k] }) } })));
  }
  own.append(el("li", {}, el("span", { class: "name" }, "Auglýsingar á milli laga", el("small", { textContent: "sjálfgefið á nýjum boxum; hægt að breyta í appinu" })),
    el("button", { class: "toggle" + (d.adsDefault ? "" : " off"), textContent: d.adsDefault ? "Á" : "Af", on: { click: () => settings({ adsDefault: !d.adsDefault }) } })));
  app.append(own);

  app.append(el("h2", { textContent: "Nýr listi" }));
  const name = el("input", { placeholder: "Nafn, t.d. Rólegt á sunnudögum" });
  const yt = el("input", { placeholder: "YouTube playlist-link (má sleppa)" });
  app.append(el("form", { class: "card", on: { submit: async (e) => {
    e.preventDefault();
    try {
      const r = await call("create", { name: name.value, youtube: yt.value || undefined });
      if (r.pending) { flash("Sæki playlistann frá YouTube. Hann birtist eftir smá stund."); setTimeout(home, 4000); }
      else openList(r.id);
    } catch (err) { flash(err.message, true); }
  } } }, el("div", { class: "row" }, name), el("div", { class: "row mt" }, yt, el("button", { textContent: "Búa til" }))));

  const copyBox = el("div", { class: "card" }, el("button", { class: "secondary", textContent: "Afrita stöð frá wantmymtv…", on: { click: async () => {
    const u = await call("upstream");
    const sel = el("select", {}, u.keys.map((k) => el("option", { value: k.key, textContent: `${k.key} (${k.count})` })));
    const nm = el("input", { placeholder: "Nafn í appinu" });
    copyBox.replaceChildren(el("div", { class: "row" }, sel, nm, el("button", { textContent: "Afrita", on: { click: async () => {
      try { const r = await call("copy", { key: sel.value, name: nm.value || sel.value }); openList(r.id); } catch (err) { flash(err.message, true); }
    } } })));
  } } }));
  app.append(copyBox);
}

async function upd(body) { try { await call("update", body); home(); } catch (e) { flash(e.message, true); } }
async function settings(body) { try { await call("settings", body); home(); } catch (e) { flash(e.message, true); } }

function thumb(vid) { return el("img", { loading: "lazy", alt: "", src: `https://i.ytimg.com/vi/${vid}/mqdefault.jpg` }); }
function itemRow(it, button) {
  return el("li", {}, thumb(it.vid), el("div", { class: "t" },
    el("a", { href: "https://www.youtube.com/watch?v=" + it.vid, target: "_blank", rel: "noopener", textContent: it.title || it.vid }),
    el("small", { textContent: [it.author, it.status === "?" ? "ekki athugað enn" : it.status === "dead" ? "⚠️ ekki spilanlegt" : "", it.why].filter(Boolean).join(" · ") })), button);
}

async function openList(id, tab = "items") {
  const l = await call("list?id=" + encodeURIComponent(id));
  app.replaceChildren();
  window.scrollTo(0, 0);
  const title = el("input", { value: l.name });
  app.append(el("div", { class: "back" }, el("button", { class: "link", textContent: "← Allir listar", on: { click: home } })),
    el("div", { class: "row" }, el("span", { class: "big", textContent: l.icon }), title,
      el("button", { class: "secondary", textContent: "Vista nafn", on: { click: async () => { await call("update", { id, name: title.value }); flash("Vistað."); } } }),
      l.source.startsWith("youtube:") ? el("button", { class: "secondary", textContent: "Sækja ný lög frá YouTube", on: { click: async () => { await call("sync", { id }); flash("Sæki… opnaðu listann aftur eftir smá stund."); } } }) : null,
      el("button", { class: "danger", textContent: "Eyða lista", on: { click: async () => { if (confirm(`Eyða listanum „${l.name}“ alveg?`)) { await call("delete", { id }); home(); } } } })));

  if (l.missing && l.missing.length) app.append(el("div", { class: "msg err" }, "Fann ekki á YouTube (bættu þeim við með leitinni hér fyrir neðan): ", l.missing.join(", ")));

  // Bæta við lagi: líma link eða leita
  const q = el("input", { placeholder: "Líma YouTube-link eða leita, t.d. Hjálmar Vagga Vagga" });
  const results = el("ul", { class: "items" });
  app.append(el("h2", { textContent: "Bæta við lagi" }), el("form", { class: "card", on: { submit: async (e) => {
    e.preventDefault();
    results.replaceChildren(el("li", { class: "muted", textContent: "Leita…" }));
    try {
      const r = await call("search?q=" + encodeURIComponent(q.value));
      results.replaceChildren(...(r.results.length ? r.results.map((it) => itemRow(it, el("button", { textContent: "Bæta við", on: { click: async (ev) => {
        try { await call("add", { id, video: it.vid }); ev.target.textContent = "✓ Komið"; ev.target.disabled = true; } catch (err) { flash(err.message, true); }
      } } }))) : [el("li", { class: "muted", textContent: r.error || "Ekkert fannst." })]));
    } catch (err) { results.replaceChildren(el("li", { class: "muted", textContent: err.message })); }
  } } }, el("div", { class: "row" }, q, el("button", { textContent: "Leita" })), results));

  const tabs = el("div", { class: "tabs" },
    el("button", { class: tab === "items" ? "on" : "", textContent: `Lög (${l.items.length.toLocaleString("is")})`, on: { click: () => openList(id, "items") } }),
    el("button", { class: tab === "removed" ? "on" : "", textContent: `Fjarlægð (${l.removed.length.toLocaleString("is")})`, on: { click: () => openList(id, "removed") } }));
  const filter = el("input", { placeholder: "Sía eftir nafni…" });
  const ul = el("ul", { class: "items" });
  const more = el("button", { class: "secondary", textContent: "Sýna fleiri" });
  app.append(tabs, el("div", { class: "row" }, filter), ul, more);

  const source = tab === "items" ? l.items : l.removed;
  let shown = 0, rows = source;
  function render(reset) {
    if (reset) { ul.replaceChildren(); shown = 0; const f = filter.value.trim().toLowerCase(); rows = f ? source.filter((it) => (it.title + " " + it.author).toLowerCase().includes(f)) : source; }
    for (const it of rows.slice(shown, shown + PAGE)) {
      const b = tab === "items"
        ? el("button", { class: "x", title: "Henda út", textContent: "✕", on: { click: async (ev) => {
            try { await call("remove", { id, vids: [it.vid] }); ev.target.closest("li").remove(); it.gone = true; } catch (err) { flash(err.message, true); }
          } } })
        : el("button", { class: "secondary", textContent: "Setja aftur inn", on: { click: async (ev) => {
            try { await call("restore", { id, vids: [it.vid] }); ev.target.closest("li").remove(); } catch (err) { flash(err.message, true); }
          } } });
      ul.append(itemRow(it, b));
    }
    shown += PAGE; more.hidden = shown >= rows.length;
  }
  more.addEventListener("click", () => render(false));
  let t; filter.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => render(true), 200); });
  render(true);
}

start().catch((e) => { app.replaceChildren(el("p", { textContent: "Villa: " + e.message })); });
