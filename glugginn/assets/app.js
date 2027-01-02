(() => {
  // app.js
  var Box = window.Box, view = document.getElementById("view"), hintEl = document.getElementById("hint"), esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";"), clean = (s) => (s || "").replace(/\u00AD/g, "").replace(/\s+/g, " ").trim(), DAYS = ["sunnudagur", "m\xE1nudagur", "\xFEri\xF0judagur", "mi\xF0vikudagur", "fimmtudagur", "f\xF6studagur", "laugardagur"], MONTHS = ["jan\xFAar", "febr\xFAar", "mars", "apr\xEDl", "ma\xED", "j\xFAn\xED", "j\xFAl\xED", "\xE1g\xFAst", "september", "okt\xF3ber", "n\xF3vember", "desember"], two = (n) => (n < 10 ? "0" : "") + n, now = () => /* @__PURE__ */ new Date(), utc = (s) => /* @__PURE__ */ new Date(s.replace(" ", "T") + "Z"), PLACES = [
    [5544, "H\xF6fn \xED Hornafir\xF0i", 64.27, -15.21],
    [1, "Reykjav\xEDk", 64.13, -21.9],
    [3471, "Akureyri", 65.68, -18.1],
    [571, "Egilssta\xF0ir", 65.28, -14.4],
    [2644, "\xCDsafj\xF6r\xF0ur", 66.06, -23.2],
    [6015, "Vestmannaeyjar", 63.44, -20.27]
  ], seq = 0, waiting = {}, ask = (fn, ...a) => new Promise((ok) => {
    let id = ++seq;
    waiting[id] = ok, Box[fn](id, ...a);
  }), cache = {};
  async function cached(key, minutes, load) {
    let c = cache[key];
    if (c && Date.now() - c.at < minutes * 6e4) return c.v;
    let v = await load();
    return v && (cache[key] = { v, at: Date.now() }), v || c && c.v || null;
  }
  var json = (s) => {
    try {
      return s ? JSON.parse(s) : null;
    } catch (e) {
      return null;
    }
  }, xml = (s) => {
    if (!s) return null;
    let d = new DOMParser().parseFromString(s, "text/xml");
    return d.querySelector("parsererror") ? null : d;
  }, tag = (n, t) => {
    let e = n.getElementsByTagName(t)[0];
    return e ? e.textContent.trim() : "";
  }, ago = (d) => {
    let m = Math.round((now() - d) / 6e4);
    if (isNaN(m)) return "";
    if (m < 2) return "r\xE9tt \xED \xFEessu";
    let one = (x) => x % 10 === 1 && x !== 11;
    if (m < 60) return "fyrir " + m + (one(m) ? " m\xEDn\xFAtu" : " m\xEDn\xFAtum");
    let h = Math.round(m / 60);
    return h === 1 ? "fyrir klukkut\xEDma" : h < 24 ? "fyrir " + h + (one(h) ? " klukkut\xEDma" : " klukkut\xEDmum") : d.getUTCDate() + ". " + MONTHS[d.getUTCMonth()];
  }, news = {
    mbl: { name: "mbl.is", load: async () => {
      let d = xml(await ask("fetch", "https://www.mbl.is/feeds/fp/")), list = d ? [...d.getElementsByTagName("item")].map((i) => {
        let desc = tag(i, "description"), img = (/<img[^>]+src=["']([^"']+)/i.exec(desc) || [])[1] || "";
        return { title: clean(tag(i, "title")), url: tag(i, "link").replace(/^http:/, "https:"), img: img.replace(/^http:/, "https:"), tag: tag(i, "category"), date: tag(i, "pubDate") };
      }).filter((i) => i.title && /^https:\/\//.test(i.url)) : [];
      return list.length ? list : json(await ask("read", "https://www.mbl.is/frettir/", "mbl"));
    } },
    visir: { name: "V\xEDsir", load: async () => json(await ask("read", "https://www.visir.is/", "visir")) }
  }, forecast = (id) => cached("f" + id, 20, async () => {
    let d = xml(await ask("fetch", "https://xmlweather.vedur.is/?op_w=xml&type=forec&lang=is&view=xml&ids=" + id)), list = d ? [...d.getElementsByTagName("forecast")].map((f) => ({ at: utc(tag(f, "ftime")), F: +tag(f, "F"), D: tag(f, "D"), T: +tag(f, "T"), W: tag(f, "W") })).filter((f) => !isNaN(f.at) && !isNaN(f.T)) : [];
    return list.length ? list : null;
  }), textForecast = (id) => cached("t" + id, 20, async () => {
    let d = xml(await ask("fetch", "https://xmlweather.vedur.is/?op_w=xml&type=txt&lang=is&view=xml&ids=" + id)), c = d && d.getElementsByTagName("content")[0];
    if (!c) return null;
    let html = new XMLSerializer().serializeToString(c).replace(/<br\s*\/?>/gi, `
`).replace(/&lt;br\s*\/?&gt;/gi, `
`).replace(/<[^>]+>/g, ""), t = document.createElement("textarea");
    return t.innerHTML = html, { title: tag(d, "title"), lines: t.value.split(`
`).map(clean).filter(Boolean) };
  }), warnings = () => cached("w", 5, async () => json(await ask("fetch", "https://api.vedur.is/cap/v1/capbroker/active/detailed/all"))), inside = (poly, lat, lon) => {
    let p = poly.trim().split(/\s+/).map((c) => c.split(",").map(Number)), hit = !1;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++)
      p[i][1] > lon != p[j][1] > lon && lat < (p[j][0] - p[i][0]) * (lon - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0] && (hit = !hit);
    return hit;
  }, svg = (b, x) => `<svg viewBox="0 0 64 64" ${x || ""}>${b}</svg>`, SUN = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffc93c"/>` + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M${x} ${y - r - 3}v-${r * 0.38}" stroke="#ffc93c" stroke-width="3.5" stroke-linecap="round" transform="rotate(${a} ${x} ${y})"/>`).join(""), MOON = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M6-15A16 16 0 1 0 15 6 13 13 0 0 1 6-15z" fill="#e6dcff"/>`, CLOUD = (y, c) => `<path transform="translate(0 ${y})" d="M17 44a10 10 0 0 1 0-20 15 15 0 0 1 28-3 11.5 11.5 0 0 1 2 23z" fill="${c}"/>`;
  function icon(w, at) {
    w = (w || "").toLowerCase();
    let h = at.getUTCHours(), m = at.getUTCMonth(), night = m < 2 || m > 9 ? h < 9 || h >= 17 : m > 3 && m < 8 ? h < 4 || h >= 23 : h < 7 || h >= 20, sky = (x, y, r) => night ? MOON(x, y, r / 13) : SUN(x, y, r);
    if (/heiðskírt/.test(w)) return svg(sky(32, 32, 15));
    if (/léttskýjað/.test(w)) return svg(sky(42, 20, 10) + CLOUD(8, "#dfe8f3"));
    if (/^skýjað/.test(w)) return svg(sky(46, 18, 8) + CLOUD(4, "#dfe8f3"));
    let drop = "#6cb8ff", rain = [20, 31, 42].map((x) => `<path d="M${x} 46l-4 11" stroke="${drop}" stroke-width="4" stroke-linecap="round"/>`).join(""), flakes = [18, 31, 44].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 57 : 50}" r="3.4" fill="#fff"/>`).join(""), cloud = CLOUD(-5, "#c3cedd"), some = /skúr|él/.test(w) ? sky(48, 14, 7) : "";
    return /slydd/.test(w) ? svg(some + cloud + `<path d="M21 46l-4 11M43 46l-4 11" stroke="${drop}" stroke-width="4" stroke-linecap="round"/><circle cx="31" cy="53" r="3.6" fill="#fff"/>`) : /snjó|él|skafr|hagl/.test(w) ? svg(some + cloud + flakes) : /rign|skúr|súld|úrkom/.test(w) ? svg(some + cloud + rain) : /þok|mist/.test(w) ? svg('<path d="M10 22h44M16 32h38M10 42h40" stroke="#c3cedd" stroke-width="5" stroke-linecap="round"/>') : svg(CLOUD(0, "#c3cedd"));
  }
  var DIR = ["N", "NNA", "NA", "ANA", "A", "ASA", "SA", "SSA", "S", "SSV", "SV", "VSV", "V", "VNV", "NV", "NNV"], DIRNAME = { N: "nor\xF0an", NNA: "nor\xF0nor\xF0austan", NA: "nor\xF0austan", ANA: "austnor\xF0austan", A: "austan", ASA: "austsu\xF0austan", SA: "su\xF0austan", SSA: "su\xF0su\xF0austan", S: "sunnan", SSV: "su\xF0su\xF0vestan", SV: "su\xF0vestan", VSV: "vestsu\xF0vestan", V: "vestan", VNV: "vestnor\xF0vestan", NV: "nor\xF0vestan", NNV: "nor\xF0nor\xF0vestan" }, wind = (f) => {
    let i = DIR.indexOf(f.D);
    return '<span class="wind">' + (i < 0 ? "" : svg('<path d="M32 4v50M14 38l18 20 18-20" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>', `style="transform:rotate(${i * 22.5}deg)"`)) + f.F + " m/s</span>";
  }, deg = (t) => (t < 0 ? "\u2212" + -t : t) + "\xB0", ICON = {
    paper: svg('<path d="M8 12h38v40H14a6 6 0 0 1-6-6z" fill="#fff"/><path d="M46 22h10v24a6 6 0 0 1-10 4z" fill="#c9d8ee"/><path d="M15 21h24M15 30h10M15 38h10M15 45h24" stroke="#1d4f91" stroke-width="4"/><path d="M29 28h10v12H29z" fill="#1d4f91"/>'),
    globe: svg('<circle cx="32" cy="32" r="24" fill="#fff"/><path d="M8 32h48M32 8c-16 14-16 34 0 48M32 8c16 14 16 34 0 48M13 19h38M13 45h38" fill="none" stroke="#8a2f3c" stroke-width="3.5"/>'),
    sun: svg(SUN(42, 20, 10) + CLOUD(8, "#fff")),
    ship: svg('<path d="M6 38h52l-7 16H14z" fill="#fff"/><path d="M16 24h26v12H16zM22 12h8v11h-8z" fill="#ffd23f"/><path d="M44 27h7v9h-7z" fill="#fff"/>')
  }, screen = null, run = 0, stack = [], big = () => Box.get("big") !== "nei";
  function show(s, push) {
    push && screen && stack.push(screen), screen = s, run++, view.className = big() ? "big" : "", s.y = s.y || 0, s.sel = s.sel || 0, s.draw();
  }
  function put(html, hint) {
    view.innerHTML = '<div class="inner">' + html + "</div>", hintEl.textContent = hint || "", scroll(screen.y, !0);
  }
  var message = (t, hint) => put(`<div class="msg">${esc(t)}</div>`, hint || "Til baka: fyrri skj\xE1r");
  function scroll(y, jump) {
    let el = view.firstElementChild;
    el && (screen.y = Math.max(0, Math.min(y, el.offsetHeight - view.clientHeight)), el.style.transition = jump ? "none" : "transform .22s ease-out", el.style.transform = `translate3d(0,${-screen.y}px,0)`);
  }
  function focus(jump) {
    view.querySelectorAll("[data-i]").forEach((e) => e.classList.toggle("on", +e.dataset.i === screen.sel));
    let el = view.querySelector(`[data-i="${screen.sel}"]`);
    if (!el || screen.fixed) return;
    let top = el.offsetTop, room = (view.clientHeight - el.offsetHeight) / 2;
    scroll(screen.sel === 0 ? 0 : top - room, jump);
  }
  var listKeys = (count) => function(k) {
    if (k === "up" || k === "down") {
      let n = Math.max(0, Math.min(count() - 1, this.sel + (k === "down" ? 1 : -1)));
      n !== this.sel && (this.sel = n, focus());
    } else k === "ok" && this.open();
  }, dateLine = (d) => {
    let s = DAYS[d.getUTCDay()];
    return s[0].toUpperCase() + s.slice(1) + " " + d.getUTCDate() + ". " + MONTHS[d.getUTCMonth()];
  }, clock = (d) => d.getUTCHours() + ":" + two(d.getUTCMinutes()), place = () => PLACES.find((p) => String(p[0]) === Box.get("place")) || PLACES[0], nearest = (list) => list.reduce((a, b) => Math.abs(b.at - now()) < Math.abs(a.at - now()) ? b : a), home = { fixed: !0, draw() {
    let d = now(), t = (i, c, ic, n, s, id) => `<div class="tile ${c}" data-i="${i}">${ic}<div><b>${n}</b><span${id ? ' id="' + id + '"' : ""}>${s}</span></div></div>`;
    put(
      `<div class="top"><div class="date">${dateLine(d)}</div><div class="clock">${clock(d)}</div></div><div class="tiles">` + t(0, "mbl", ICON.paper, "mbl.is", "Fr\xE9ttir") + t(1, "visir", ICON.globe, "V\xEDsir", "Fr\xE9ttir") + t(2, "vedur", ICON.sun, "Ve\xF0ur", esc(place()[1]), "wx") + t(3, "skip", ICON.ship, "Skip", "MarineTraffic") + `</div><div class="row"><div class="btn" data-i="4">Letur: ${big() ? "mj\xF6g st\xF3rt" : "st\xF3rt"}</div><div class="btn" data-i="5">Leita a\xF0 uppf\xE6rslu</div></div>`,
      "\xD6rvar velja  \xB7  OK opnar"
    ), focus(!0);
    let mine = run;
    forecast(place()[0]).then((f) => {
      let el = document.getElementById("wx");
      if (f && el && mine === run) {
        let n = nearest(f);
        el.textContent = deg(n.T) + "  " + n.W;
      }
    });
  }, key(k) {
    let s = this.sel;
    if (k === "ok") return [
      () => show(newsList("mbl"), 1),
      () => show(newsList("visir"), 1),
      () => show(weather(), 1),
      () => Box.map(),
      () => {
        Box.set("big", big() ? "nei" : "ja"), show(this);
      },
      () => Box.update()
    ][s]();
    let n = k === "left" ? s - s % 2 : k === "right" ? s - s % 2 + 1 : k === "up" ? s - 2 : s + 2;
    n >= 0 && n < 6 && (this.sel = n, focus());
  } };
  function newsList(id) {
    let src = news[id], items = null;
    return {
      async draw() {
        items || message("S\xE6ki fr\xE9ttir\u2026");
        let mine = run, got = await cached(id, 5, src.load);
        if (mine === run) {
          if (!got) return message("N\xE1\xF0i ekki \xED fr\xE9ttirnar. \xDDttu \xE1 OK til a\xF0 reyna aftur.");
          items = got, this.sel = Math.min(this.sel, items.length - 1), put(
            `<h1>${src.name}</h1>` + items.map((n, i) => `<div class="item" data-i="${i}"><div class="pic" data-img="${esc(n.img)}"></div><div><b>${esc(n.title)}</b><span>${esc([n.tag, n.date && ago(new Date(n.date))].filter(Boolean).join("  \xB7  "))}</span></div></div>`).join(""),
            "\u25B2 \u25BC velja fr\xE9tt  \xB7  OK opnar  \xB7  Til baka: fors\xED\xF0a"
          ), focus(!0), this.pics();
        }
      },
      pics() {
        view.querySelectorAll(".item").forEach((e, i) => {
          let p = e.firstElementChild;
          Math.abs(i - this.sel) < 6 && p.dataset.img && (p.style.backgroundImage = `url("${p.dataset.img}")`, p.dataset.img = "");
        });
      },
      key(k) {
        if (!items) {
          k === "ok" && this.draw();
          return;
        }
        listKeys(() => items.length).call(this, k), k !== "ok" && this.pics();
      },
      open() {
        show(reading(items[this.sel]), 1);
      }
    };
  }
  function reading(n) {
    let state = "load";
    return { async draw() {
      state = "load", message("Opna fr\xE9ttina\u2026");
      let mine = run, a = await cached("a" + n.url, 30, async () => json(await ask("read", n.url, "article")));
      if (mine !== run) return;
      if (!a)
        return state = "fail", message("\xDEessi fr\xE9tt opnast ekki \xED lesham. \xDDttu \xE1 OK til a\xF0 sj\xE1 vefs\xED\xF0una sj\xE1lfa.");
      state = "ok";
      let img = a.img || n.img, kind = { p: (s) => `<p>${esc(s)}</p>`, h: (s) => `<h2>${esc(s)}</h2>`, q: (s) => `<p class="q">${esc(s)}</p>`, cap: (s) => `<p class="cap">${esc(s)}</p>`, img: (s) => `<img src="${esc(s)}">` };
      put(
        `<div class="art"><h1>${esc(n.title || a.title)}</h1>${a.by ? `<div class="by">${esc(a.by)}</div>` : ""}${img ? `<img src="${esc(img)}">` : ""}${a.blocks.map((b) => kind[b.t](b.s)).join("")}<div class="end">Fr\xE9tt loki\xF0</div></div>`,
        "\u25B2 \u25BC lesa \xE1fram  \xB7  Til baka: fr\xE9ttalisti"
      ), view.querySelectorAll("img").forEach((i) => {
        i.onerror = () => i.remove();
      });
    }, key(k) {
      if (state === "fail" && k === "ok") return Box.page(n.url);
      state === "ok" && ((k === "down" || k === "ok") && scroll(this.y + view.clientHeight * 0.6), k === "up" && scroll(this.y - view.clientHeight * 0.6));
    } };
  }
  function weather() {
    return { async draw() {
      message("S\xE6ki ve\xF0ri\xF0\u2026");
      let p = place(), mine = run, [f, warn, t1, t2] = await Promise.all([forecast(p[0]), warnings(), textForecast(2), textForecast(5)]);
      if (mine !== run) return;
      if (!f) return message("N\xE1\xF0i ekki \xED ve\xF0ri\xF0. Far\xF0u til baka og reyndu aftur.");
      let n = nearest(f), start = now(), next = [];
      for (let x of f) x.at > n.at && x.at - (next.length ? next[next.length - 1].at : n.at) >= 3 * 36e5 && next.length < 6 && next.push(x);
      let days = {};
      f.forEach((x) => {
        let k = x.at.toISOString().slice(0, 10);
        (days[k] = days[k] || []).push(x);
      });
      let today = start.toISOString().slice(0, 10), met = (Array.isArray(warn) ? warn : []).filter((w) => (w.category || []).indexOf("Met") >= 0 && new Date(w.expires) > start).map((w) => ({ w, here: (w.polygon || []).some((q) => inside(q, p[2], p[3])) })).sort((a, b) => b.here - a.here), when = (s) => {
        let d = new Date(s);
        return DAYS[d.getUTCDay()].slice(0, 3) + ". kl. " + clock(d);
      }, COL = { Yellow: "Gul", Orange: "Appels\xEDnugul", Red: "Rau\xF0" };
      put(
        `<h1>${esc(p[1])}</h1><div class="now">${icon(n.W, n.at)}<div class="t">${deg(n.T)}</div><div class="d">${esc(n.W)}<br>${wind(n)} ${n.F ? DIRNAME[n.D] || "" : "logn"}</div></div>` + (warn ? "" : '<div class="warn"><b>N\xE1\xF0i ekki \xED vi\xF0varanir</b><span>Athuga\xF0u vedur.is</span></div>') + met.map(({ w, here }) => {
          let c = ((w.parameter || {}).Color || ["Yellow"])[0], area = Object.values(w.geocode_is || {}).map((a) => a.join(", ")).join(", ");
          return `<div class="warn ${esc(c)}"><b>${COL[c] || ""} vi\xF0v\xF6run: ${esc(w.headline_is)}</b><span>${esc(area)}${here ? " (h\xE9r)" : ""}  \xB7  ${when(w.onset)} til ${when(w.expires)}</span>${here ? `<span>${esc(clean(w.description_is))}</span>` : ""}</div>`;
        }).join("") + `<div class="hours">${next.map((x) => `<div class="hour">${clock(x.at)}${icon(x.W, x.at)}<b>${deg(x.T)}</b>${wind(x)}</div>`).join("")}</div><h3>N\xE6stu dagar</h3>` + Object.keys(days).filter((k) => k > today).slice(0, 7).map((k) => {
          let l = days[k], noon = l.reduce((a, b) => Math.abs(b.at.getUTCHours() - 12) < Math.abs(a.at.getUTCHours() - 12) ? b : a), T = l.map((x) => x.T), lo = Math.min(...T), hi = Math.max(...T);
          return `<div class="day"><div class="n">${dateLine(noon.at).replace(/ (\S+)$/, "")} ${MONTHS[noon.at.getUTCMonth()].slice(0, 3)}</div>${icon(noon.W, noon.at)}<div class="t">${lo === hi ? deg(lo) : deg(lo) + " til " + deg(hi)}</div>${wind(noon)}<div class="w">${esc(noon.W)}</div></div>`;
        }).join("") + [t1, t2].filter(Boolean).map((t) => `<div class="txt"><h3>${esc(t.title)}</h3>${t.lines.map((l) => `<p>${esc(l)}</p>`).join("")}</div>`).join("") + '<div class="src">G\xF6gn: Ve\xF0urstofa \xCDslands, vedur.is</div>',
        "\u25B2 \u25BC sj\xE1 meira  \xB7  OK: skipta um sta\xF0  \xB7  Til baka: fors\xED\xF0a"
      );
    }, key(k) {
      k === "down" && scroll(this.y + view.clientHeight * 0.6), k === "up" && scroll(this.y - view.clientHeight * 0.6), k === "ok" && show(places(), 1);
    } };
  }
  function places() {
    return { sel: PLACES.indexOf(place()), draw() {
      put("<h1>Veldu sta\xF0</h1>" + PLACES.map((p, i) => `<div class="place" data-i="${i}">${esc(p[1])}</div>`).join(""), "\u25B2 \u25BC velja  \xB7  OK sta\xF0festir"), focus(!0);
    }, key: listKeys(() => PLACES.length), open() {
      Box.set("place", String(PLACES[this.sel][0]));
      let w = stack.pop();
      w.y = 0, show(w);
    } };
  }
  setInterval(() => {
    let c = view.querySelector(".clock");
    c && (c.textContent = clock(now()));
  }, 5e3);
  window.App = {
    key(k) {
      screen.key(k);
    },
    back() {
      return stack.length ? (show(stack.pop()), !0) : !1;
    },
    answer(id, v) {
      let f = waiting[id];
      delete waiting[id], f && f(v);
    },
    resume() {
      screen === home && home.draw();
    }
  };
  show(home);
})();
