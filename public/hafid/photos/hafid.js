"use strict";
const $ = (id) => document.getElementById(id);
const MAX_SIDE = 2048, THUMB_SIDE = 480;
let me = null;

const setupKey = (location.hash.match(/^#setup=([0-9a-f]{32})$/) || [])[1] || "";

async function api(path, { method = "GET", body, raw } = {}) {
  const headers = method === "GET" ? {} : { "X-Hafid": "1" };
  if (body) headers["Content-Type"] = "application/json";
  const r = await fetch("/api/hafid" + path, { method, headers, body: raw || (body && JSON.stringify(body)), credentials: "same-origin" });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && me) { me = null; show("login"); }
  if (!r.ok) throw Object.assign(new Error(data.error || "server"), { status: r.status });
  return data;
}

/* ---------- Skjáir ---------- */
function show(view) {
  for (const id of ["login", "camera", "photos"]) $(id).hidden = id !== view;
  if (view === "camera") startCamera(); else { cancelCountdown(); stopCamera(); }
  if (view === "photos") { scrollTo(0, 0); loadPhotos(); }
}
function route() {
  if (!me) return show("login");
  show(location.hash === "#photos" ? "photos" : "camera");
}
addEventListener("hashchange", route);
$("openPhotos").onclick = () => { location.hash = "photos"; };
$("openCamera").onclick = () => { location.hash = "camera"; };

let toastTimer;
function toast(text, action, fn) {
  $("toastText").textContent = text;
  $("toastAction").hidden = !action;
  $("toastAction").textContent = action || "";
  $("toastAction").onclick = () => { $("toast").hidden = true; fn?.(); };
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("toast").hidden = true; }, action ? 6000 : 3500);
}
function ask(text) {
  $("askText").textContent = text;
  $("ask").showModal();
  return new Promise((done) => {
    $("askYes").onclick = () => { done(true); $("ask").close(); };
    $("askNo").onclick = () => $("ask").close();
    $("ask").onclose = () => done(false);
  });
}

/* ---------- Innskráning ---------- */
const ERRORS = {
  code: "That code is not right.", locked: "Too many tries. Wait 10 minutes.", not_ready: "The app has not been set up yet.",
  short: "The code is too short.", same: "The two codes must be different.", name: "Write your name.", key: "This setup link is not valid.", done: "Already set up. Sign in with a code.",
};
$("loginForm").onsubmit = async (e) => {
  e.preventDefault();
  $("loginError").textContent = "";
  $("loginButton").disabled = true;
  try {
    const setup = !$("setupRows").hidden;
    const r = setup
      ? await api("/setup", { method: "POST", body: { key: setupKey, name: $("name").value, staff: $("newStaff").value, owner: $("newOwner").value } })
      : await api("/login", { method: "POST", body: { name: $("name").value, code: $("code").value } });
    me = r.me;
    $("code").value = $("newStaff").value = $("newOwner").value = "";
    if (setupKey) history.replaceState(null, "", location.pathname);
    route(); sendQueue();
  } catch (err) {
    if (err.message === "done") setupMode(false);
    $("loginError").textContent = ERRORS[err.message] || "No connection. Try again.";
  }
  $("loginButton").disabled = false;
};
function setupMode(on) {
  $("setupRows").hidden = !on; $("codeRow").hidden = on;
  $("loginTitle").textContent = on ? "Set up staff photos" : "Staff photos";
  $("loginButton").textContent = on ? "Start" : "Sign in";
}

/* ---------- Myndavél ---------- */
const video = document.createElement("video");
video.muted = true; video.playsInline = true; video.setAttribute("playsinline", "");
const opt = { effect: "none", zoom: 1, light: 0, frame: "none" };
const logo = new Image(); logo.src = "logo.png";
let renderer, stream = null, starting = 0, facing = "environment", still = null, raf = 0, torch = false, flash = false, seconds = 0, countdown = 0, busy = false;

const source = () => still || (stream && video.readyState >= 2 ? video : null);
const sizeOf = (s) => [s.videoWidth || s.width, s.videoHeight || s.height];
const fit = (w, h, max) => { const k = Math.min(1, max / Math.max(w, h)); return [Math.round(w * k), Math.round(h * k)]; };

function notice(text, button) {
  $("notice").hidden = !text;
  $("noticeText").textContent = text || "";
  $("noticeButton").textContent = button || "Start camera";
}
async function startCamera() {
  if (still || stream) return loop();
  const turn = ++starting;
  if (!navigator.mediaDevices?.getUserMedia) return notice("This browser cannot open the camera here. Use Phone cam at the top instead.", "Phone cam");
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
    if (turn !== starting || $("camera").hidden || document.hidden) { s.getTracks().forEach((t) => t.stop()); return; }
    stream = s;
    const track = s.getVideoTracks()[0];
    track.onended = () => { if (stream === s) { stopCamera(); notice("The camera stopped."); } };
    const real = track.getSettings?.().facingMode;
    if (real === "user" || real === "environment") facing = real;
    torch = !!track.getCapabilities?.().torch;
    video.srcObject = s;
    await video.play();
    notice(""); loop();
  } catch (err) {
    if (turn !== starting) return;
    stopCamera();
    notice(err.name === "NotAllowedError" ? "The camera is blocked. Allow the camera for this site in your phone's settings, then try again." : "The camera could not start. Close other apps that use it and try again.", "Try again");
  }
}
function stopCamera() {
  starting++;
  cancelAnimationFrame(raf); raf = 0;
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null; video.srcObject = null;
}
function loop() {
  cancelAnimationFrame(raf);
  const step = () => {
    raf = requestAnimationFrame(step);
    const s = source();
    if (!s || busy) return;
    const [w, h] = sizeOf(s);
    if (!w) return;
    const box = $("stage").getBoundingClientRect();
    const [rw, rh] = fit(w, h, 1080), l = layout(rw, rh, opt.frame);
    const k = Math.min(box.width / l.W, box.height / l.H);
    const cw = Math.round(l.W * k), ch = Math.round(l.H * k), key = [cw, ch, opt.frame, opt.effect, logo.complete].join();
    if (key !== loop.key) {
      loop.key = key;
      $("shot").style.width = cw + "px"; $("shot").style.height = ch + "px";
      const g = $("gl").style;
      g.left = (l.x / l.W) * 100 + "%"; g.top = (l.y / l.H) * 100 + "%"; g.width = (l.w / l.W) * 100 + "%"; g.height = (l.h / l.H) * 100 + "%";
      const o = $("overlay"), d = Math.min(2, devicePixelRatio || 1);
      o.width = cw * d; o.height = ch * d;
      drawFrame(o.getContext("2d"), o.width, o.height, opt.frame, logo, opt.effect);
    }
    $("shot").classList.toggle("mirror", !still && facing === "user");
    renderer.draw(s, l.w, l.h, opt);
  };
  step();
}

const jpeg = (canvas, q) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("jpeg"))), "image/jpeg", q));
async function capture() {
  const s = source();
  if (!s) return;
  busy = true;
  try {
    const l = layout(...fit(...sizeOf(s), MAX_SIDE), opt.frame), w = l.W, h = l.H;
    renderer.draw(s, l.w, l.h, opt);
    const out = document.createElement("canvas");
    out.width = w; out.height = h;
    const ctx = out.getContext("2d");
    ctx.drawImage(renderer.canvas, l.x, l.y);
    busy = false;
    drawFrame(ctx, w, h, opt.frame, logo, opt.effect);
    const small = document.createElement("canvas");
    [small.width, small.height] = fit(w, h, THUMB_SIDE);
    small.getContext("2d").drawImage(out, 0, 0, small.width, small.height);
    const [full, thumb] = [await jpeg(out, 0.86), await jpeg(small, 0.78)];
    await enqueue({ id: newId(), taken: Date.now(), w, h, full: await full.arrayBuffer(), thumb: await thumb.arrayBuffer() });
  } finally { busy = false; }
}
function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const x = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  return [x.slice(0, 8), x.slice(8, 12), x.slice(12, 16), x.slice(16, 20), x.slice(20)].join("-");
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function cancelCountdown() { countdown++; $("count").textContent = ""; $("white").hidden = true; }
let shooting = false;
$("shutter").onclick = async () => {
  if (shooting) { cancelCountdown(); return; }
  if (!source()) return;
  shooting = true;
  const turn = ++countdown, live = !still;
  const track = stream?.getVideoTracks()[0];
  const light = live && flash;
  try {
    if (live) for (let i = seconds; i > 0; i--) { $("count").textContent = i; await wait(1000); if (turn !== countdown) return; }
    $("count").textContent = "";
    if (light) {
      if (torch && facing === "environment") await track.applyConstraints({ advanced: [{ torch: true }] }).catch(() => {});
      else $("white").hidden = false;
      await wait(650); // myndavélin þarf tíma til að aðlagast ljósinu
      if (turn !== countdown) return;
    }
    await capture();
    navigator.vibrate?.(30);
    if (!live) endStill();
  } catch { toast("The photo could not be saved. Try again."); }
  finally {
    shooting = false; $("white").hidden = true;
    if (light && torch) track?.applyConstraints({ advanced: [{ torch: false }] }).catch(() => {});
  }
};
$("flip").onclick = () => {
  if (still) return endStill();
  cancelCountdown(); stopCamera();
  facing = facing === "user" ? "environment" : "user";
  setZoom(1); startCamera();
};
$("noticeButton").onclick = () => ($("noticeButton").textContent === "Phone cam" ? $("native").click() : startCamera());

// Venjulega Camera appið í símanum: full gæði, alvöru zoom og flass.
$("native").onclick = () => { $("file").value = ""; $("file").click(); };
$("file").onchange = async () => {
  const f = $("file").files[0];
  if (!f) return;
  const url = URL.createObjectURL(f);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const c = document.createElement("canvas");
    [c.width, c.height] = fit(img.naturalWidth, img.naturalHeight, MAX_SIDE);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    stopCamera(); still = c; setZoom(1); notice("");
    $("shutter").classList.add("send"); $("shutter").firstElementChild.textContent = "Send"; $("shutter").setAttribute("aria-label", "Send photo");
    $("flip").classList.add("cancel"); $("flip").setAttribute("aria-label", "Cancel this photo");
    loop();
  } catch { toast("This photo could not be opened."); }
  URL.revokeObjectURL(url);
};
function endStill() {
  still = null; setZoom(1);
  $("shutter").classList.remove("send"); $("shutter").firstElementChild.textContent = ""; $("shutter").setAttribute("aria-label", "Take photo");
  $("flip").classList.remove("cancel"); $("flip").setAttribute("aria-label", "Switch camera");
  if (!$("camera").hidden) startCamera();
}

for (const [id, label] of EFFECTS) {
  const b = document.createElement("button");
  b.textContent = label; b.dataset.fx = id; b.setAttribute("aria-pressed", id === "none");
  b.onclick = () => {
    // Polaroid kemur með hvíta rammanum; hann fer aftur þegar annar effect er valinn.
    if (id === "polaroid" && opt.frame === "none") { setFrame(FRAMES.findIndex((f) => f[0] === "polaroid")); autoFrame = true; }
    else if (id !== "polaroid" && autoFrame) setFrame(0);
    opt.effect = id;
    for (const x of $("effects").children) x.setAttribute("aria-pressed", x === b);
    b.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  };
  $("effects").append(b);
}
const label = (id, text, on) => { $(id).querySelector("span").textContent = text; $(id).classList.toggle("on", on); };
$("flash").onclick = () => { flash = !flash; $("flash").setAttribute("aria-pressed", flash); label("flash", flash ? "Flash on" : "Flash off", flash); };
$("timer").onclick = () => { seconds = { 0: 3, 3: 10, 10: 0 }[seconds]; label("timer", seconds ? `${seconds} sec` : "Timer off", !!seconds); };
$("light").onclick = () => { const open = $("lightRow").hidden; $("lightRow").hidden = !open; $("light").setAttribute("aria-expanded", open); };
$("lightRange").oninput = (e) => { opt.light = +e.target.value; if (Math.abs(opt.light) < 0.03) opt.light = 0; label("light", "Light", !!opt.light); };
let autoFrame = false;
function setFrame(i) { autoFrame = false; opt.frame = FRAMES[i][0]; label("frame", FRAMES[i][1], i > 0); }
$("frame").onclick = () => setFrame((FRAMES.findIndex((f) => f[0] === opt.frame) + 1) % FRAMES.length);
function setZoom(z) { opt.zoom = Math.min(5, Math.max(1, z)); $("zoomRange").value = opt.zoom; $("zoomOut").textContent = opt.zoom.toFixed(1) + "×"; }
$("zoomRange").oninput = (e) => setZoom(+e.target.value);
const fingers = new Map(); let pinch = null;
$("shot").onpointerdown = (e) => { fingers.set(e.pointerId, e); pinch = null; };
addEventListener("pointermove", (e) => {
  if (!fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, e);
  if (fingers.size !== 2) return;
  const [a, b] = [...fingers.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  pinch ||= { d, z: opt.zoom };
  setZoom(pinch.z * d / pinch.d);
});
for (const t of ["pointerup", "pointercancel"]) addEventListener(t, (e) => { fingers.delete(e.pointerId); pinch = null; });

document.addEventListener("visibilitychange", () => {
  if (document.hidden) { cancelCountdown(); stopCamera(); return; }
  if (!me) return;
  if (!$("camera").hidden) startCamera();
  if (!$("photos").hidden) loadPhotos();
  sendQueue();
});

/* ---------- Biðröð: mynd glatast ekki þótt netið detti út eða appinu sé lokað ---------- */
let memory = new Map(), dbp;
function db() {
  return dbp ||= new Promise((ok, no) => {
    const r = indexedDB.open("hafid", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("queue", { keyPath: "id" });
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
}
async function store(mode, fn) {
  const tx = (await db()).transaction("queue", mode), req = fn(tx.objectStore("queue"));
  return new Promise((ok, no) => { tx.oncomplete = () => ok(req.result); tx.onerror = tx.onabort = () => no(tx.error); });
}
async function queued() {
  const saved = await store("readonly", (s) => s.getAll()).catch(() => []);
  return [...saved, ...memory.values()].sort((a, b) => a.taken - b.taken);
}
async function unqueue(id) { memory.delete(id); await store("readwrite", (s) => s.delete(id)).catch(() => {}); }
async function enqueue(item) {
  await store("readwrite", (s) => s.put(item)).catch(() => memory.set(item.id, item));
  setLast(URL.createObjectURL(new Blob([item.thumb], { type: "image/jpeg" })));
  sendQueue();
}
function setLast(url) {
  if ($("last").src.startsWith("blob:")) URL.revokeObjectURL($("last").src);
  $("last").src = url; $("last").hidden = false;
}
function showPending(n) {
  $("pending").hidden = $("queueNote").hidden = !n;
  $("pending").textContent = n;
  $("queueNote").textContent = `${n} photo${n === 1 ? "" : "s"} waiting to upload. Keep the app open.`;
}
let sending = false, again = false, retry;
async function sendQueue() {
  if (sending) { again = true; return; }
  sending = true; clearTimeout(retry);
  let sent = null, failed = false;
  try {
    for (;;) {
      again = false;
      const list = await queued();
      showPending(list.length);
      if (!list.length || !me) { if (again) continue; break; }
      const p = list[0], form = new FormData();
      for (const k of ["id", "taken", "w", "h"]) form.append(k, p[k]);
      for (const k of ["full", "thumb"]) form.append(k, new Blob([p[k]], { type: "image/jpeg" }), k + ".jpg");
      try { await api("/photos", { method: "POST", raw: form }); }
      catch (err) {
        if (err.message === "invalid" || err.message === "too_large") { await unqueue(p.id); toast("One photo could not be uploaded."); continue; }
        if (err.message === "full") toast("Photo storage is full. Tell the owner.");
        failed = true; break;
      }
      await unqueue(p.id); sent = p.id;
    }
  } finally { sending = false; }
  if (sent) {
    const id = sent;
    toast("Photo uploaded", "Undo", async () => {
      try { await api("/photos/" + id, { method: "DELETE" }); $("last").hidden = true; toast("Photo deleted"); if (!$("photos").hidden) loadPhotos(); }
      catch { toast("Could not delete. Try again."); }
    });
    if (!$("photos").hidden) loadPhotos();
  }
  if (failed && me) retry = setTimeout(sendQueue, 15000);
}
addEventListener("online", sendQueue);

/* ---------- Myndasíða ---------- */
let photos = [], more = false, at = -1, loadTurn = 0;
const night = (t) => { const d = new Date(t - 6 * 3600e3); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }; // nóttin telst með kvöldinu
const src = (p, kind) => `/api/hafid/photos/${p.id}/${kind}`;

async function loadPhotos(older) {
  const turn = ++loadTurn, l = photos.at(-1);
  try {
    const r = await api("/photos" + (older && l ? `?before=${l.taken}_${l.id}` : ""));
    if (turn !== loadTurn) return;
    photos = older ? [...photos, ...r.photos] : r.photos;
    more = r.more; drawGrid();
  } catch (err) { if (err.status !== 401) toast("No connection. Photos could not be loaded."); }
}
function drawGrid() {
  const grid = document.createDocumentFragment();
  let day, box, small, n = 0;
  photos.forEach((p, i) => {
    if (night(p.taken) !== day) {
      day = night(p.taken); n = 0;
      const h = document.createElement("h2");
      h.textContent = new Date(day).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
      small = document.createElement("small"); h.append(small);
      box = document.createElement("div"); box.className = "night";
      grid.append(h, box);
    }
    small.textContent = `${++n} photo${n === 1 ? "" : "s"}`;
    const b = document.createElement("button"), img = document.createElement("img");
    img.loading = "lazy"; img.src = src(p, "thumb"); img.alt = "Photo by " + p.name;
    b.append(img); b.onclick = () => view(i); box.append(b);
  });
  if (more && small) small.textContent = "";
  $("grid").replaceChildren(grid);
  $("empty").hidden = photos.length > 0; $("loadMore").hidden = !more;
}
$("loadMore").onclick = () => loadPhotos(true);

function view(i) {
  if (!photos[i]) return;
  at = i; const p = photos[i];
  $("big").src = src(p, "full"); $("big").alt = "Photo by " + p.name;
  $("info").textContent = `${p.name}, ${new Date(p.taken).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`;
  $("delete").hidden = !(me.owner || p.uid === me.uid);
  $("prev").disabled = i === 0; $("next").disabled = i === photos.length - 1;
  if (!$("viewer").open) $("viewer").showModal();
  if (more && i > photos.length - 5) loadPhotos(true);
}
$("prev").onclick = () => view(at - 1);
$("next").onclick = () => view(at + 1);
$("closeViewer").onclick = () => $("viewer").close();
$("viewer").onclose = () => $("big").removeAttribute("src");
$("viewer").onkeydown = (e) => { if (e.key === "ArrowLeft") view(at - 1); if (e.key === "ArrowRight") view(at + 1); };
let swipe = null;
$("big").ontouchstart = (e) => { swipe = e.touches.length === 1 ? e.touches[0] : null; };
$("big").ontouchend = (e) => {
  if (!swipe || (window.visualViewport?.scale || 1) > 1.05) return;
  const t = e.changedTouches[0], dx = t.clientX - swipe.clientX, dy = t.clientY - swipe.clientY;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) view(at + (dx < 0 ? 1 : -1));
};
$("save").onclick = async () => {
  const p = photos[at], d = new Date(p.taken), two = (n) => String(n).padStart(2, "0");
  const name = `Hafid-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.jpg`;
  try {
    const r = await fetch(src(p, "full"));
    if (!r.ok) throw 0;
    const blob = await r.blob(), file = new File([blob], name, { type: "image/jpeg" });
    if (matchMedia("(pointer:coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (err) { if (err.name === "AbortError") return; }
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  } catch { $("info").textContent = "Could not save. Check the connection."; }
};
$("delete").onclick = async () => {
  const p = photos[at];
  if (!(await ask("Delete this photo for everyone? It cannot be undone."))) return;
  try { await api("/photos/" + p.id, { method: "DELETE" }); $("viewer").close(); $("last").hidden = true; await loadPhotos(); toast("Photo deleted"); }
  catch { $("info").textContent = "Could not delete. Try again."; }
};

/* ---------- Stillingar ---------- */
$("more").onclick = async () => {
  $("who").textContent = `Signed in as ${me.name}${me.owner ? " (owner)" : ""}.`;
  $("owner").hidden = !me.owner; $("ownerNote").textContent = ""; $("usage").textContent = "";
  $("settings").showModal();
  if (me.owner) try {
    const a = await api("/admin");
    $("usage").textContent = `${a.photos} photos. ${(a.used / 1e9).toFixed(2)} GB of ${(a.max / 1e9).toFixed(1)} GB used.`;
  } catch {}
};
$("owner").onsubmit = async (e) => {
  e.preventDefault();
  try { await api("/admin/code", { method: "POST", body: { code: $("changeCode").value } }); $("changeCode").value = ""; $("ownerNote").textContent = "Staff code changed."; }
  catch (err) { $("ownerNote").textContent = err.message === "same" ? "This is your owner code. Pick another." : err.message === "short" ? "Use at least 6 characters." : "Could not change it. Try again."; }
};
$("closeSettings").onclick = () => $("settings").close();
$("logout").onclick = async () => {
  try { await api("/logout", { method: "POST" }); } catch { $("who").textContent = "No connection. Try again."; return; }
  me = null; photos = []; $("grid").replaceChildren(); $("last").hidden = true; $("settings").close(); show("login");
};

/* ---------- Ræsing ---------- */
(async function boot() {
  try { renderer = new Renderer($("gl")); }
  catch { document.body.textContent = "This phone's browser is too old for the camera effects. Update it and try again."; return; }
  try {
    const r = await api("/me");
    me = r.me; setupMode(!!setupKey && !r.ready); route(); sendQueue();
  } catch {
    show("login"); $("loginError").textContent = "No connection. Trying again…"; setTimeout(boot, 5000); return;
  }
  $("loginError").textContent = "";
})();
