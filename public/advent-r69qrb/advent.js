(() => {
  "use strict";

  // Dulkóðun í vafranum virkar bara á https.
  if (location.protocol === "http:" && !/^(localhost|127\.)/.test(location.hostname)) {
    location.replace("https://" + location.host + location.pathname + location.search + location.hash);
    return;
  }

  const API = "/api/advent/r69qrb";
  const YEAR = 2026;
  const FIRST = 14;
  const LAST = 25;
  // 9:00 í Nashville = 15:00 UTC í desember. Server-inn ræður; þetta er bara fyrir niðurtalninguna.
  const unlockAt = (d) => Date.UTC(YEAR, 11, d, 15, 0, 0);
  const NO_KEY = "This calendar only opens with its special link 💌";

  // Röð í DOM (staðsetning kemur úr CSS grid-template-areas) og litur hverrar hurðar.
  const DOORS = [
    [17, "cream"], [22, "gold"], [14, "red"],
    [25, "gift"], [19, "cream"],
    [15, "gold"],
    [21, "gold"], [16, "cream"], [24, "red"],
    [18, "red"], [23, "gold"], [20, "cream"],
  ];

  const $ = (id) => document.getElementById(id);
  const board = $("board");
  const nextEl = $("next");
  const statusEl = $("status");
  const sheet = $("sheet");
  const cardDate = $("card-date");
  const cardMsg = $("card-msg");
  const toastEl = $("toast");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let offset = 0;        // tími server-sins mínus tími símans
  let days = {};         // opnir dagar frá server-num: dagur -> {iv, ct} eða null
  let loaded = false;
  let loading = false;
  let cryptoKey = null;
  const cache = {};      // dagur -> texti sem búið er að lesa
  const cells = {};

  // ---------- geymsla ----------
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* einkavafri */ } },
  };
  const opened = new Set(JSON.parse(store.get("advent-opened") || "[]"));
  const saveOpened = () => store.set("advent-opened", JSON.stringify([...opened]));

  // Linkurinn er #lykill. "#lykill!test" sendir prufutilkynningu til Júlla.
  let testRequested = false;
  (function readHash() {
    let h = location.hash.slice(1).trim();
    const q = new URLSearchParams(location.search);
    if (h.endsWith("!test") || q.has("test")) {
      testRequested = true;
      h = h.replace(/!test$/, "");
      try { history.replaceState(null, "", location.pathname + (h ? "#" + h : "")); } catch { /* */ }
    }
    if (h) store.set("advent-key", h);
  })();

  function keyString() {
    const fromLink = location.hash.slice(1).trim().replace(/!test$/, "");
    return fromLink || store.get("advent-key") || "";
  }

  function ping(kind, day) {
    const k = keyString();
    if (!k) return;
    try {
      fetch(API + "/ping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ k, kind, day }),
        keepalive: true,
      }).catch(() => {});
    } catch { /* */ }
  }

  // ---------- dulkóðun ----------
  function b64u(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function getKey() {
    if (cryptoKey) return cryptoKey;
    const k = keyString();
    if (!k) throw new Error("nokey");
    cryptoKey = await crypto.subtle.importKey("raw", b64u(k), "AES-GCM", false, ["decrypt"]);
    return cryptoKey;
  }

  async function readDay(day) {
    if (cache[day]) return cache[day];
    const item = days[day];
    if (!item) return null;
    const key = await getKey();
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b64u(item.iv), additionalData: new TextEncoder().encode("advent-" + day) },
      key,
      b64u(item.ct),
    );
    cache[day] = new TextDecoder().decode(plain);
    return cache[day];
  }

  // Prufa fyrir Júlla: sýnir hvað gerðist, svo hægt sé að sjá hvar vandinn er.
  async function runTest() {
    const k = keyString();
    if (!k) { toast("Prufa: vantar lykilinn í linkinn", 8000); return; }
    toast("Prufa: sendi…", 8000);
    try {
      const res = await fetch(API + "/ping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ k, kind: "test" }),
      });
      if (res.status === 204) { toast("Prufa: server hafnaði lyklinum", 8000); return; }
      const j = await res.json();
      toast(j.sent ? "Prufa send ✅" : `Prufa mistókst: ntfy ${j.status} ${j.detail || ""}`, 10000);
    } catch (e) {
      toast("Prufa: náði ekki í server", 8000);
    }
  }

  // ---------- útlit ----------
  const SVG_NS = "http://www.w3.org/2000/svg";
  function svg(viewBox, d, fill) {
    const el = document.createElementNS(SVG_NS, "svg");
    el.setAttribute("viewBox", viewBox);
    el.setAttribute("aria-hidden", "true");
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", d);
    p.setAttribute("fill", fill);
    el.appendChild(p);
    return el;
  }
  const HEART = "M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.6.7-1.4 2.2-2.6 4.3-2.6 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z";
  const LOCK = "M7 10V7a5 5 0 0 1 10 0v3h1.5a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V7a3 3 0 0 0-6 0z";

  function build() {
    for (const [day, color] of DOORS) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = `cell d${day} ${color} locked`;
      cell.dataset.day = day;

      const inside = document.createElement("span");
      inside.className = "inside";
      inside.appendChild(svg("0 0 24 24", HEART, "currentColor"));

      const door = document.createElement("span");
      door.className = "door";
      const num = document.createElement("span");
      num.className = "num";
      num.textContent = day;
      const lock = svg("0 0 24 24", LOCK, "currentColor");
      lock.classList.add("lock");
      door.append(num, lock);

      cell.append(inside, door);
      cell.addEventListener("click", () => onTap(day));
      board.appendChild(cell);
      cells[day] = cell;
    }
    label();
  }

  function label() {
    for (const [day] of DOORS) {
      const cell = cells[day];
      const state = cell.classList.contains("open") ? "opened" : cell.classList.contains("ready") ? "ready to open" : "locked";
      cell.setAttribute("aria-label", `December ${day}, ${state}`);
    }
  }

  function updateStates() {
    for (const [day] of DOORS) {
      const cell = cells[day];
      const unlocked = Object.prototype.hasOwnProperty.call(days, day);
      cell.classList.toggle("locked", !unlocked);
      cell.classList.toggle("open", unlocked && opened.has(day));
      cell.classList.toggle("ready", unlocked && !opened.has(day));
    }
    label();
    tick();
  }

  // ---------- smellir ----------
  function onTap(day) {
    const cell = cells[day];
    if (!loaded) { toast(loading ? "One moment…" : "Can't connect right now. Try again in a bit."); if (!loading) load(); return; }
    if (cell.classList.contains("locked")) {
      cell.classList.remove("shake");
      void cell.offsetWidth;
      cell.classList.add("shake");
      setTimeout(() => cell.classList.remove("shake"), 500);
      toast(`Opens December ${day} at 9 AM ✨`);
      return;
    }
    if (cell.classList.contains("ready")) {
      opened.add(day);
      saveOpened();
      ping("open", day);
      cell.classList.remove("ready");
      cell.classList.add("open");
      label();
      sparkle(cell);
      setTimeout(() => showNote(day), reduceMotion ? 150 : 650);
      return;
    }
    showNote(day);
  }

  let lastFocus = null;
  async function showNote(day) {
    cardDate.textContent = `December ${day}`;
    cardMsg.classList.remove("soft");
    cardMsg.textContent = "";
    lastFocus = document.activeElement;
    sheet.hidden = false;
    document.body.classList.add("locked-scroll");
    requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.add("show")));
    $("close").focus({ preventScroll: true });
    try {
      const text = await readDay(day);
      if (text === null) {
        cardMsg.classList.add("soft");
        cardMsg.textContent = "This surprise is still being wrapped. Check back a little later ✨";
      } else {
        cardMsg.textContent = text;
      }
    } catch (e) {
      cardMsg.classList.add("soft");
      cardMsg.textContent = e && e.message === "nokey"
        ? "This calendar only opens with its special link. Open the link you were sent 💌"
        : "Hmm, this link doesn't look quite right. Try opening the link you were sent again 💌";
    }
  }

  function closeNote() {
    if (sheet.hidden) return;
    sheet.classList.remove("show");
    document.body.classList.remove("locked-scroll");
    setTimeout(() => { sheet.hidden = true; }, 250);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  $("close").addEventListener("click", closeNote);
  sheet.addEventListener("click", (e) => { if (e.target === sheet) closeNote(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeNote(); });

  let toastTimer = 0;
  function toast(msg, ms = 2400) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), ms);
  }

  function sparkle(cell) {
    if (reduceMotion) return;
    const r = cell.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    for (let i = 0; i < 16; i++) {
      const s = document.createElement("span");
      s.className = "spark";
      const a = (Math.PI * 2 * i) / 16 + Math.random() * 0.4;
      const dist = 50 + Math.random() * 60;
      s.style.left = cx + "px";
      s.style.top = cy + "px";
      s.style.setProperty("--dx", Math.cos(a) * dist + "px");
      s.style.setProperty("--dy", Math.sin(a) * dist + "px");
      s.style.animationDelay = Math.random() * 120 + "ms";
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 1200);
    }
  }

  function snow() {
    if (reduceMotion) return;
    const box = document.querySelector(".snow");
    const count = window.innerWidth < 520 ? 22 : 36;
    for (let i = 0; i < count; i++) {
      const f = document.createElement("span");
      f.className = "flake";
      const size = 2 + Math.random() * 3.5;
      f.style.width = f.style.height = size + "px";
      f.style.left = Math.random() * 100 + "%";
      f.style.opacity = (0.35 + Math.random() * 0.5).toFixed(2);
      f.style.setProperty("--drift", (Math.random() * 60 - 30).toFixed(0) + "px");
      f.style.animationDuration = (9 + Math.random() * 10).toFixed(1) + "s";
      f.style.animationDelay = (-Math.random() * 18).toFixed(1) + "s";
      box.appendChild(f);
    }
  }

  // ---------- tími ----------
  const now = () => Date.now() + offset;

  function tick() {
    if (!loaded) return;
    const t = now();
    let next = null;
    for (let d = FIRST; d <= LAST; d++) {
      if (!Object.prototype.hasOwnProperty.call(days, d)) { next = d; break; }
    }
    if (next === null) {
      nextEl.textContent = "Merry Christmas ♥";
      return;
    }
    const ms = unlockAt(next) - t;
    if (ms <= 0) { load(); return; }
    const mins = Math.ceil(ms / 60000);
    if (mins > 24 * 60) {
      nextEl.textContent = `Next door opens December ${next} at 9 AM`;
    } else {
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      nextEl.textContent = "Next door opens in " + (h ? `${h} h ${m} min` : `${m} min`);
    }
  }

  async function load() {
    if (loading) return;
    loading = true;
    try {
      const t0 = Date.now();
      const res = await fetch(API, { cache: "no-store" });
      if (!res.ok) throw new Error("http " + res.status);
      const data = await res.json();
      const t1 = Date.now();
      offset = data.now - (t0 + t1) / 2;
      days = data.days || {};
      if (!loaded) {
        ping("visit");
        if (testRequested) runTest();
      }
      loaded = true;
      if (keyString()) statusEl.hidden = true;
      else { statusEl.textContent = NO_KEY; statusEl.hidden = false; }
      updateStates();
    } catch {
      if (!loaded) {
        statusEl.textContent = "Can't connect right now. Check your internet and reload.";
        statusEl.hidden = false;
      }
    } finally {
      loading = false;
    }
  }

  build();
  snow();
  load();
  if (!keyString()) {
    statusEl.textContent = NO_KEY;
    statusEl.hidden = false;
  }
  setInterval(tick, 20000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
  window.addEventListener("pageshow", (e) => { if (e.persisted) load(); });
})();
