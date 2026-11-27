// Hafið MTV: listar fyrir Android TV appið og stjórnborð á thverhaus.com/mtv/stjorn/.
// Ein Durable Object („main“) geymir allt. Hver listi er ein lína (JSON) svo skrif haldist fá.
import { DurableObject } from "cloudflare:workers";

const UPSTREAM_URL = "https://wantmymtv.org/public/mtv-playlists.json";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const VID = /^[A-Za-z0-9_-]{11}$/;
const PLAYLIST = /^[A-Za-z0-9_-]{10,128}$/;
const SESSION_DAYS = 60;
const CHECK_BATCH = 40;          // oEmbed-athuganir í hverju alarm (undir 50 subrequest-mörkum)
const ALARM_GAP_MS = 2000;
const MAX_LIST = 20000;
const SYNC_EVERY_MS = 24 * 3600e3;

// Upphafsuppsetning, ákveðin með Júlla 27. nóv 2026.
const SEED_UPSTREAM = [
  ["120minutes", "120 Minutes", "📺"], ["club", "Club MTV", "🪩"], ["country", "Country", "🤠"],
  ["eurovision", "Eurovision 2026", "🎤"], ["familyfriendly", "Family Friendly", "👪"],
  ["gcs", "Guitar Center Sessions", "🎸"], ["metal", "Headbangers Ball", "🤘"], ["kpop", "K-Pop", "🇰🇷"],
  ["kexp", "KEXP", "📻"], ["Kepx", "KEXP Seattle", "📻"], ["rage", "Rage", "🇦🇺"],
  ["jools", "Later... Jools Holland", "🎹"], ["liveaid", "Live Aid 1985", "🌍"],
  ["metalblade", "Metal Blade Records", "⚔️"], ["1stday", "MTV 1st Day", "🚀"],
  ["70s", "MTV 70s", "🕺"], ["80s", "MTV 80s", "📼"], ["90s", "MTV 90s", "💿"],
  ["2000s", "MTV 2000s", "📀"], ["2010s", "MTV 2010s", "📱"], ["2020s", "MTV 2020s", "🎧"],
  ["fuse", "MTV Fuse", "⚡"], ["jams", "MTV Jams", "🎶"], ["springbreak", "MTV Spring Break", "🏖️"],
  ["mtvuk", "MTV UK", "🇬🇧"], ["mtv2", "MTV2", "2️⃣"], ["newwave", "New Wave", "🌊"],
  ["subpop", "Sub Pop Records", "💿"], ["beatles", "The Beatles", "🪲"],
  ["topofthepops", "Top of the Pops", "🏆"], ["unplugged", "Unplugged + Live Sessions", "🔌"],
  ["popupvideo", "VH1 Pop-Up Video", "💬"], ["vh1smooth", "VH1 Smooth", "🍸"],
  ["yachtrock", "Yacht Rock", "⛵"], ["raps", "Yo! MTV Raps", "🎤"], ["hairmetal", "Hair Metal", "💇"],
  ["britpop", "Britpop", "🇬🇧"], ["disco", "Disco", "🪩"], ["funk", "Funk", "🎷"], ["jazz", "Jazz", "🎺"],
  ["blues", "Blues", "🎸"], ["acl", "Austin City Limits", "🤠"], ["commercials", "Commercials", "📺"],
];
// Lifandi frá wantmymtv (breytast eftir degi), ekki afrituð.
const SEED_LIVE = ["thisday"];
const SEED_YOUTUBE = [["90s-alternative", "90s Alternative", "💿", "PLQw-AwSCH8G3Dhw4vAu0R7OfxDWdUbhaR"]];
const GRUNGE_BANDS = ["Nirvana", "Pearl Jam", "Soundgarden", "Alice in Chains", "Stone Temple Pilots", "Mudhoney",
  "Screaming Trees", "Temple of the Dog", "Mother Love Bone", "Mad Season", "Melvins", "Hole", "L7", "Silverchair",
  "Bush", "Candlebox"];

// Eurovision-listi (27. nóv 2026): íslensku lögin, stærstu smellirnir og valin forkeppnislög.
const EUROVISION_SONGS = [
  ["Icy", "Gleðibankinn"], ["Halla Margrét", "Hægt og hljótt"], ["Beathoven", "Þú og þeir"], ["Daníel Ágúst", "Það sem enginn sér"],
  ["Stjórnin", "Eitt lag enn"], ["Stefán og Eyfi", "Nína"], ["Heart 2 Heart", "Nei eða já"], ["Inga", "Þá veistu svarið"],
  ["Sigga", "Nætur"], ["Björgvin Halldórsson", "Núna"], ["Anna Mjöll", "Sjúbídú"], ["Paul Oscar", "Minn hinsti dans"],
  ["Selma", "All Out of Luck"], ["Einar Ágúst Telma", "Tell Me"], ["Two Tricky", "Angel"], ["Birgitta", "Open Your Heart"],
  ["Jónsi", "Heaven"], ["Selma", "If I Had Your Love"], ["Silvía Night", "Congratulations"], ["Eiríkur Hauksson", "Valentine Lost"],
  ["Euroband", "This Is My Life"], ["Yohanna", "Is It True"], ["Hera Björk", "Je ne sais quoi"], ["Sjonni's Friends", "Coming Home"],
  ["Greta Salóme Jónsi", "Never Forget"], ["Eyþór Ingi", "Ég á líf"], ["Pollapönk", "No Prejudice"], ["María Ólafs", "Unbroken"],
  ["Greta Salóme", "Hear Them Calling"], ["Svala", "Paper"], ["Ari Ólafsson", "Our Choice"], ["Hatari", "Hatrið mun sigra"],
  ["Daði og Gagnamagnið", "Think About Things"], ["Daði og Gagnamagnið", "10 Years"], ["Systur", "Með hækkandi sól"],
  ["Diljá", "Power"], ["Hera Björk", "Scared of Heights"], ["VÆB", "Róa"],
  ["Domenico Modugno", "Nel blu dipinto di blu"], ["Sandie Shaw", "Puppet on a String"], ["Cliff Richard", "Congratulations"],
  ["Lulu", "Boom Bang-a-Bang"], ["Dana", "All Kinds of Everything"], ["Vicky Leandros", "Après toi"], ["ABBA", "Waterloo"],
  ["Teach-In", "Ding-a-dong"], ["Brotherhood of Man", "Save Your Kisses for Me"], ["Johnny Logan", "What's Another Year"],
  ["Bucks Fizz", "Making Your Mind Up"], ["Nicole", "Ein bißchen Frieden"], ["Herreys", "Diggi-Loo Diggi-Ley"],
  ["Bobbysocks", "La det swinge"], ["Johnny Logan", "Hold Me Now"], ["Datner Kushnir", "Shir Habatlanim"],
  ["Céline Dion", "Ne partez pas sans moi"], ["Riva", "Rock Me"], ["Toto Cutugno", "Insieme 1992"],
  ["Carola", "Fångad av en stormvind"], ["Linda Martin", "Why Me"], ["Niamh Kavanagh", "In Your Eyes"],
  ["Secret Garden", "Nocturne"], ["Gina G", "Ooh Aah Just a Little Bit"], ["Katrina and the Waves", "Love Shine a Light"],
  ["Dana International", "Diva"], ["Charlotte Nilsson", "Take Me to Your Heaven"], ["Olsen Brothers", "Fly on the Wings of Love"],
  ["Tanel Padar Dave Benton", "Everybody"], ["Sertab Erener", "Everyway That I Can"], ["Ruslana", "Wild Dances"],
  ["Helena Paparizou", "My Number One"], ["Lordi", "Hard Rock Hallelujah"], ["Verka Serduchka", "Dancing Lasha Tumbai"],
  ["Dima Bilan", "Believe"], ["Alexander Rybak", "Fairytale"], ["Lena", "Satellite"], ["SunStroke Project", "Run Away"],
  ["Loreen", "Euphoria"], ["Emmelie de Forest", "Only Teardrops"], ["Conchita Wurst", "Rise Like a Phoenix"],
  ["Måns Zelmerlöw", "Heroes"], ["Salvador Sobral", "Amar pelos dois"], ["Netta", "Toy"], ["Duncan Laurence", "Arcade"],
  ["Måneskin", "Zitti e buoni"], ["Kalush Orchestra", "Stefania"], ["Käärijä", "Cha Cha Cha"], ["Loreen", "Tattoo"],
  ["Baby Lasagna", "Rim Tim Tagi Dim"],
  ["Dr. Spock", "Hvar ertu nú"], ["Haffi Haff", "The Wiggle Wiggle Song"], ["Friðrik Dór", "Í síðasta skipti"],
  ["Daði og Gagnamagnið", "Hvað með það"], ["Heimilistónar", "Kúst og fæjó"], ["Friðrik Ómar", "Hvað ef ég get ekki elskað"],
  ["Langi Seli og Skuggarnir", "OK"], ["Björgvin Halldórsson", "Ég lifi í draumi"], ["Ellen Kristjánsdóttir Mannakorn", "Línudans"],
];

// Velur besta myndbandið fyrir eitt lag úr leitarniðurstöðum, eða null.
export function pickSong(artist, song, results) {
  const s = norm(song), firstArtist = norm(artist).split(" ")[0];
  let best = null, bestScore = 0;
  for (const r of results) {
    const t = norm(r.title), a = norm(r.author || "");
    if (!t.includes(s)) continue;
    if (/\b(reaction|reacts?|karaoke|cover|instrumental|tutorial|lesson|piano|guitar|drum|8d|slowed|nightcore|parody|remix)\b/.test(t)) continue;
    let score = 1;
    if (t.includes(firstArtist) || a.includes(firstArtist)) score += 2;
    if (/eurovision/.test(a)) score += 3;
    if (/\bofficial\b/.test(t) || /vevo/.test(a)) score += 2;
    if (/\b(ruv|songvakeppnin)\b/.test(a)) score += 2;
    if (/\blyrics?\b/.test(t)) score -= 1;
    if (score > bestScore) { best = r; bestScore = score; }
  }
  return best;
}

// Lög sem eru augljóslega ekki tónlistarmyndbönd. Haft þröngt; allt er hægt að setja aftur inn.
const JUNK = /\b(interview|reaction|reacts?|trailer|teaser|podcast|tutorial|lesson|unboxing|how to play|guitar cover|drum cover|karaoke|8d audio|slowed|nightcore)\b/i;
const NO_JUNK_CHECK = new Set(["commercials"]);

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const rand = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha256 = async (s) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra },
  });
}

async function pbkdf2(password, saltHex) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const salt = new Uint8Array(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 }, key, 256));
}

function slug(name) {
  const s = name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[þ]/g, "th")
    .replace(/[æ]/g, "ae").replace(/[ð]/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return (s || "listi").slice(0, 40);
}

export function videoId(input) {
  const s = String(input || "").trim();
  if (VID.test(s)) return s;
  try {
    const u = new URL(s);
    if (/(^|\.)youtu\.be$/.test(u.hostname)) return VID.test(u.pathname.slice(1, 12)) ? u.pathname.slice(1, 12) : null;
    if (/(^|\.)youtube(-nocookie)?\.com$/.test(u.hostname)) {
      const v = u.searchParams.get("v");
      if (v && VID.test(v)) return v;
      const m = u.pathname.match(/\/(embed|shorts|live|v)\/([A-Za-z0-9_-]{11})/);
      return m ? m[2] : null;
    }
  } catch {}
  return null;
}

export function playlistId(input) {
  const s = String(input || "").trim();
  if (PLAYLIST.test(s) && !VID.test(s)) return s;
  try {
    const p = new URL(s).searchParams.get("list");
    return p && PLAYLIST.test(p) ? p : null;
  } catch { return null; }
}

// ---------- YouTube (sama aðferð og PlaylistSync.java í appinu) ----------
function ytText(o) {
  if (!o) return "";
  if (typeof o.content === "string") return o.content;
  if (typeof o.simpleText === "string") return o.simpleText;
  return (o.runs || []).map((r) => r.text || "").join("");
}

function literalAfter(html, re) {
  const m = re.exec(html);
  if (!m) return null;
  let i = m.index + m[0].length, depth = 0, inStr = false, esc = false, start = i;
  while (html[i] === " ") i++;
  start = i;
  if (html[i] === '"') { // strengur
    i++;
    while (i < html.length) { if (html[i] === "\\") i += 2; else if (html[i] === '"') break; else i++; }
    return JSON.parse(html.slice(start, i + 1));
  }
  for (; i < html.length; i++) {
    const c = html[i];
    if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === "{" || c === "[") depth++;
    else if (c === "}" || c === "]") { depth--; if (depth === 0) return JSON.parse(html.slice(start, i + 1)); }
  }
  return null;
}

export function walkPlaylist(value, page) {
  if (Array.isArray(value)) { for (const v of value) walkPlaylist(v, page); return; }
  if (!value || typeof value !== "object") return;
  const old = value.playlistVideoRenderer;
  if (old) { if (VID.test(old.videoId)) page.videos.set(old.videoId, { title: ytText(old.title), author: ytText(old.shortBylineText) }); return; }
  const lock = value.lockupViewModel;
  if (lock && lock.contentType === "LOCKUP_CONTENT_TYPE_VIDEO") {
    if (VID.test(lock.contentId)) page.videos.set(lock.contentId, { title: ytText(lock.metadata?.lockupMetadataViewModel?.title), author: "" });
    return;
  }
  const vr = value.videoRenderer;
  if (vr) {
    if (VID.test(vr.videoId)) page.videos.set(vr.videoId, { title: ytText(vr.title), author: ytText(vr.ownerText || vr.longBylineText), length: ytText(vr.lengthText) });
    return;
  }
  if (value.continuationCommand?.token) page.continuation = value.continuationCommand.token;
  for (const k in value) walkPlaylist(value[k], page);
}

async function ytGet(url) {
  const r = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9", Cookie: "SOCS=CAI; CONSENT=YES+1" } });
  if (!r.ok) throw new Error("YouTube HTTP " + r.status);
  return r.text();
}

function ytConfig(html) {
  const key = literalAfter(html, /"INNERTUBE_API_KEY":/g);
  const version = literalAfter(html, /"INNERTUBE_CLIENT_VERSION":/g);
  if (!key || !version) throw new Error("YouTube síðan breyttist");
  return { key, context: { client: { clientName: "WEB", clientVersion: version, hl: "en", gl: "IS" } } };
}

async function ytPost(cfg, path, body) {
  const r = await fetch(`https://www.youtube.com/youtubei/v1/${path}?key=${encodeURIComponent(cfg.key)}&prettyPrint=false`, {
    method: "POST", headers: { "User-Agent": UA, "Content-Type": "application/json", "Accept-Language": "en-US,en;q=0.9" },
    body: JSON.stringify({ context: cfg.context, ...body }),
  });
  if (!r.ok) throw new Error("YouTube HTTP " + r.status);
  return r.json();
}

export async function fetchPlaylist(id) {
  const html = await ytGet("https://www.youtube.com/playlist?list=" + id);
  const initial = literalAfter(html, /(?:var\s+ytInitialData\s*=|window\["ytInitialData"\]\s*=)\s*/g);
  if (!initial?.contents) throw new Error("Playlistinn er ekki opinn");
  const page = { videos: new Map(), continuation: null };
  const title = ytText(initial.header?.playlistHeaderRenderer?.title) || initial.metadata?.playlistMetadataRenderer?.title || "";
  walkPlaylist(initial.contents, page);
  if (!page.videos.size) throw new Error("Engin myndbönd fundust");
  const cfg = ytConfig(html), seen = new Set();
  let pages = 0;
  while (page.continuation) {
    const token = page.continuation; page.continuation = null;
    if (++pages > 40 || seen.has(token) || page.videos.size > MAX_LIST) break;
    seen.add(token);
    const res = await ytPost(cfg, "browse", { continuation: token });
    walkPlaylist(res.onResponseReceivedActions || res.onResponseReceivedEndpoints || [], page);
  }
  return { title, videos: page.videos };
}

let searchCfg = null;
export async function search(q) {
  if (!searchCfg || searchCfg.at < Date.now() - 6 * 3600e3) {
    searchCfg = { ...ytConfig(await ytGet("https://www.youtube.com/results?search_query=music")), at: Date.now() };
  }
  // EgIQAQ%3D%3D = aðeins myndbönd
  const res = await ytPost(searchCfg, "search", { query: q, params: "EgIQAQ==" });
  const page = { videos: new Map(), continuation: null };
  walkPlaylist(res.contents || res, page);
  return [...page.videos].slice(0, 25).map(([vid, v]) => ({ vid, ...v }));
}

const norm = (s) => s.toLowerCase().replace(/þ/g, "th").replace(/ð/g, "d").replace(/æ/g, "ae").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

export function pickOfficial(band, results) {
  const b = norm(band);
  return results.filter((r) => {
    const t = norm(r.title), a = norm(r.author || "");
    if (!t.includes(b) && !a.includes(b)) return false;
    if (/\b(live|lyrics?|audio|cover|reaction|interview|full album|karaoke|remaster(ed)? audio|8d|tribute)\b/.test(t)) return false;
    return /\bofficial\b/.test(t) || /vevo/.test(a) || a === b || a === b + " official";
  });
}

// ---------- Durable Object ----------
export class MtvStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS lists (id TEXT PRIMARY KEY, data TEXT)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS meta (b INTEGER PRIMARY KEY, data TEXT)");
    this.metaCache = null;
  }

  get(k, d = null) { const r = this.sql.exec("SELECT v FROM kv WHERE k=?", k).toArray()[0]; return r ? JSON.parse(r.v) : d; }
  put(k, v) { this.sql.exec("INSERT INTO kv (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, JSON.stringify(v)); }
  lists() { return this.sql.exec("SELECT id,data FROM lists").toArray().map((r) => ({ id: r.id, ...JSON.parse(r.data) })).sort((a, b) => a.pos - b.pos); }
  list(id) { const r = this.sql.exec("SELECT data FROM lists WHERE id=?", id).toArray()[0]; return r ? { id, ...JSON.parse(r.data) } : null; }
  save(l) {
    const { id, ...data } = l;
    this.sql.exec("INSERT INTO lists (id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data", id, JSON.stringify(data));
    this.dirty();
  }
  dirty() { this.put("pubVersion", (this.get("pubVersion", 0) || 0) + 1); }

  meta() {
    if (!this.metaCache) {
      this.metaCache = new Map();
      for (const r of this.sql.exec("SELECT data FROM meta ORDER BY b").toArray()) for (const [k, v] of Object.entries(JSON.parse(r.data))) this.metaCache.set(k, v);
    }
    return this.metaCache;
  }
  addMeta(entries) { // entries: {vid: [status, title, author]}
    if (!Object.keys(entries).length) return;
    const b = (this.get("metaSeq", 0) || 0) + 1; this.put("metaSeq", b);
    this.sql.exec("INSERT INTO meta (b,data) VALUES (?,?)", b, JSON.stringify(entries));
    if (this.metaCache) for (const [k, v] of Object.entries(entries)) this.metaCache.set(k, v);
  }

  newList(fields) {
    const all = this.lists();
    let id = fields.id || slug(fields.name), n = 2;
    while (all.some((l) => l.id === id)) id = slug(fields.name) + "-" + n++;
    const l = { id, name: fields.name, icon: fields.icon || "🎵", source: fields.source || "manual", pos: all.length ? Math.max(...all.map((x) => x.pos)) + 1 : 0,
      hidden: false, ids: [], removed: {}, created: Date.now(), synced: 0, checked: false };
    return l;
  }

  // Bætir við IDs sem eru ekki komin inn og ekki fjarlægð handvirkt.
  merge(l, ids) {
    const have = new Set(l.ids);
    for (const id of ids) if (VID.test(id) && !have.has(id) && !(id in l.removed) && l.ids.length < MAX_LIST) { l.ids.push(id); have.add(id); }
  }

  enqueue(job) { const q = this.get("jobs", []); q.push(job); this.put("jobs", q); return this.ctx.storage.setAlarm(Date.now() + 200); }

  async ensureSeed() {
    if (this.get("seeded")) return;
    this.put("seeded", true);
    this.put("liveUpstream", SEED_LIVE);
    this.put("hideOwn", []);
    this.put("adsDefault", false);
    this.put("jobs", [{ type: "seedUpstream" }, ...SEED_YOUTUBE.map(([id, name, icon, pl]) => ({ type: "seedYoutube", id, name, icon, pl })),
      { type: "seedGrunge", i: 0 }, { type: "check" }]);
    await this.ctx.storage.setAlarm(Date.now() + 100);
  }

  // Viðbætur eftir fyrstu uppsetningu: keyra einu sinni hver.
  async ensureExtras() {
    if (!this.get("extra:eurovision")) {
      this.put("extra:eurovision", true);
      await this.enqueue({ type: "seedSongs", id: "eurovision-allra-tima", name: "Eurovision allra tíma", icon: "🎤", i: 0 });
      await this.enqueue({ type: "check" });
    }
  }

  async alarm() {
    const q = this.get("jobs", []);
    if (!q.length) return;
    const job = q[0];
    let done = true;
    try {
      done = await this.run(job);
      job.errors = 0;
    } catch (e) {
      job.errors = (job.errors || 0) + 1;
      job.lastError = String(e.message || e);
      done = job.errors >= 5;
      if (done) this.put("lastJobError", { job: job.type, error: job.lastError, at: Date.now() });
    }
    const fresh = this.get("jobs", []);
    if (done) fresh.shift(); else fresh[0] = job;
    this.put("jobs", fresh);
    if (fresh.length) await this.ctx.storage.setAlarm(Date.now() + (done ? 200 : job.errors ? 30000 : ALARM_GAP_MS));
  }

  async run(job) {
    if (job.type === "seedUpstream") {
      const data = await (await fetch(UPSTREAM_URL, { headers: { "User-Agent": UA } })).json();
      for (const [key, name, icon] of SEED_UPSTREAM) {
        if (!Array.isArray(data[key])) continue;
        const l = this.newList({ id: slug(name), name, icon, source: "upstream:" + key });
        this.merge(l, data[key]); l.synced = Date.now();
        this.save(l);
      }
      return true;
    }
    if (job.type === "seedYoutube" || job.type === "sync") {
      let l = job.type === "sync" ? this.list(job.id) : null;
      if (job.type === "sync" && !l) return true;
      const pl = job.pl || (l && l.source.startsWith("youtube:") ? l.source.slice(8) : null);
      if (!pl) return true;
      const { title, videos } = await fetchPlaylist(pl);
      if (!l) l = this.newList({ id: job.id, name: job.name || title || "YouTube listi", icon: job.icon, source: "youtube:" + pl });
      this.merge(l, [...videos.keys()]); l.synced = Date.now(); l.checked = false;
      const m = {}, known = this.meta();
      for (const [vid, v] of videos) if (!known.has(vid) && v.title) m[vid] = ["?", v.title, v.author || ""];
      this.addMeta(m);
      this.save(l);
      return true;
    }
    if (job.type === "seedGrunge") { // eitt band í hverri umferð
      let l = this.list("grunge") || this.newList({ id: "grunge", name: "Grunge", icon: "🎸", source: "manual" });
      const band = GRUNGE_BANDS[job.i];
      if (!band) return true;
      const results = await search(band + " official music video");
      const picks = pickOfficial(band, results).slice(0, 12);
      this.merge(l, picks.map((p) => p.vid));
      const m = {}; for (const p of picks) m[p.vid] = ["?", p.title, p.author || ""]; this.addMeta(m);
      this.save(l);
      job.i++; job.errors = 0;
      return job.i >= GRUNGE_BANDS.length;
    }
    if (job.type === "seedSongs") { // 6 lög í hverri umferð
      let l = this.list(job.id) || this.newList({ id: job.id, name: job.name, icon: job.icon, source: "manual" });
      const missing = this.get("missing:" + job.id, []);
      const songs = EUROVISION_SONGS.slice(job.i, job.i + 6);
      for (const [artist, song] of songs) {
        const results = await search(artist + " " + song);
        const pick = pickSong(artist, song, results);
        if (pick) { this.merge(l, [pick.vid]); this.addMeta({ [pick.vid]: ["?", pick.title, pick.author || ""] }); }
        else missing.push(artist + " – " + song);
      }
      this.put("missing:" + job.id, missing);
      this.save(l);
      job.i += songs.length; job.errors = 0;
      return job.i >= EUROVISION_SONGS.length;
    }
    if (job.type === "check") return this.checkBatch();
    if (job.type === "dailySync") {
      for (const l of this.lists()) if (l.source.startsWith("youtube:")) await this.enqueue({ type: "sync", id: l.id });
      await this.enqueue({ type: "check" });
      return true;
    }
    return true;
  }

  // Athugar hvort myndbönd eru til og leyfa spilun í embed (oEmbed), sækir titla og hendir augljósu drasli.
  async checkBatch() {
    const known = this.meta(), lists = this.lists();
    const todo = [];
    for (const l of lists) {
      for (const vid of l.ids) { const m = known.get(vid); if (!m || m[0] === "?") { todo.push(vid); if (todo.length >= CHECK_BATCH) break; } }
      if (todo.length >= CHECK_BATCH) break;
    }
    const uniq = [...new Set(todo)];
    if (uniq.length) {
      const out = {};
      await Promise.all(uniq.map(async (vid) => {
        try {
          const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent("https://www.youtube.com/watch?v=" + vid)}`, { headers: { "User-Agent": UA } });
          if (r.ok) { const j = await r.json(); out[vid] = ["ok", j.title || "", j.author_name || ""]; }
          else if (r.status === 401 || r.status === 403 || r.status === 404 || r.status === 400) out[vid] = ["dead", (known.get(vid) || [])[1] || "", ""];
          // 429/5xx: reynt aftur síðar
        } catch {}
      }));
      if (!Object.keys(out).length) throw new Error("oEmbed svaraði ekki");
      this.addMeta(out);
      return false;
    }
    // Allt athugað: hreinsa hvern lista einu sinni (tvítekningar, dauð myndbönd, augljóst drasl).
    for (const l of lists) {
      if (l.checked) continue;
      const seen = new Set(), keep = [];
      for (const vid of l.ids) {
        const m = known.get(vid);
        let why = null;
        if (seen.has(vid)) why = "tvítekið";
        else if (m && m[0] === "dead") why = "ekki spilanlegt";
        else if (m && !NO_JUNK_CHECK.has(l.source.slice(9)) && JUNK.test(m[1])) why = "ekki tónlistarmyndband";
        if (why && why !== "tvítekið") l.removed[vid] = { why, auto: true, at: Date.now() };
        else if (!why) keep.push(vid);
        seen.add(vid);
      }
      l.ids = keep; l.checked = true;
      this.save(l);
    }
    return true;
  }

  publicJson() {
    const v = this.get("pubVersion", 0);
    const cached = this.get("pub");
    if (cached && cached.v === v) return cached;
    const lists = this.lists().filter((l) => !l.hidden && l.ids.length).map((l) => ({ id: l.id, name: l.name, icon: l.icon, ids: l.ids }));
    const body = JSON.stringify({ format: 1, version: v, generated: new Date().toISOString(), liveUpstream: this.get("liveUpstream", SEED_LIVE),
      hideOwn: this.get("hideOwn", []), adsDefault: this.get("adsDefault", false), lists });
    const out = { v, etag: '"' + v + "-" + body.length + '"', body };
    this.put("pub", out);
    return out;
  }

  // ---------- auth ----------
  async session(request) {
    const m = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)mtv_s=([0-9a-f]{64})/);
    if (!m) return false;
    const sessions = this.get("sessions", {}), h = await sha256(m[1]);
    return !!(sessions[h] && sessions[h] > Date.now());
  }
  async startSession() {
    const token = rand(), sessions = this.get("sessions", {}), now = Date.now();
    for (const k in sessions) if (sessions[k] < now) delete sessions[k];
    sessions[await sha256(token)] = now + SESSION_DAYS * 86400e3;
    this.put("sessions", sessions);
    return `mtv_s=${token}; Path=/api/mtv/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}`;
  }

  async fetch(request) {
    await this.ensureSeed();
    await this.ensureExtras();
    const url = new URL(request.url), p = url.pathname;
    if (p === "/api/mtv/lists.json") {
      const pub = this.publicJson();
      if (request.headers.get("If-None-Match") === pub.etag) return new Response(null, { status: 304, headers: { ETag: pub.etag } });
      return new Response(pub.body, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-cache", ETag: pub.etag } });
    }
    if (!p.startsWith("/api/mtv/admin/")) return json({ error: "not_found" }, 404);
    const action = p.slice("/api/mtv/admin/".length);
    if (request.method === "POST") {
      // Aðeins beiðnir frá síðunni sjálfri (vörn gegn CSRF ofan á SameSite).
      const origin = request.headers.get("Origin");
      if (origin && origin !== url.origin) return json({ error: "forbidden" }, 403);
    }
    let body = {};
    if (request.method === "POST") { try { body = await request.json(); } catch { body = {}; } }

    if (action === "status") return json({ setup: !!this.get("pw"), authed: await this.session(request) });
    if (action === "setup" && request.method === "POST") {
      if (this.get("pw")) return json({ error: "exists" }, 409);
      if (typeof body.password !== "string" || body.password.length < 8 || body.password.length > 200) return json({ error: "short" }, 400);
      const salt = rand(16); this.put("pw", { salt, hash: await pbkdf2(body.password, salt) });
      return json({ ok: true }, 200, { "Set-Cookie": await this.startSession() });
    }
    if (action === "login" && request.method === "POST") {
      const pw = this.get("pw"), lock = this.get("lock", { n: 0, until: 0 });
      if (!pw) return json({ error: "nosetup" }, 409);
      if (lock.until > Date.now()) return json({ error: "locked", seconds: Math.ceil((lock.until - Date.now()) / 1000) }, 429);
      if (typeof body.password === "string" && body.password.length <= 200 && await pbkdf2(body.password, pw.salt) === pw.hash) {
        this.put("lock", { n: 0, until: 0 });
        return json({ ok: true }, 200, { "Set-Cookie": await this.startSession() });
      }
      lock.n++; if (lock.n >= 5) { lock.until = Date.now() + Math.min(3600e3, 60e3 * 2 ** (lock.n - 5)); }
      this.put("lock", lock);
      return json({ error: "wrong" }, 401);
    }
    if (!(await this.session(request))) return json({ error: "auth" }, 401);
    if (request.method !== "POST" && !["lists", "list", "search", "jobs", "upstream"].includes(action)) return json({ error: "method" }, 405);

    if (action === "logout") {
      const m = (request.headers.get("Cookie") || "").match(/mtv_s=([0-9a-f]{64})/), s = this.get("sessions", {});
      if (m) delete s[await sha256(m[1])]; this.put("sessions", s);
      return json({ ok: true }, 200, { "Set-Cookie": "mtv_s=; Path=/api/mtv/admin; Max-Age=0; HttpOnly; Secure; SameSite=Strict" });
    }
    if (action === "jobs") {
      const q = this.get("jobs", []), known = this.meta();
      let unchecked = 0; const ids = new Set(); for (const l of this.lists()) for (const v of l.ids) ids.add(v);
      for (const v of ids) { const m = known.get(v); if (!m || m[0] === "?") unchecked++; }
      return json({ jobs: q.map((j) => j.type), unchecked, total: ids.size, lastError: this.get("lastJobError") });
    }
    if (action === "lists") {
      return json({
        lists: this.lists().map((l) => ({ id: l.id, name: l.name, icon: l.icon, source: l.source, hidden: l.hidden, count: l.ids.length,
          removed: Object.keys(l.removed).length, synced: l.synced })),
        hideOwn: this.get("hideOwn", []), liveUpstream: this.get("liveUpstream", SEED_LIVE), adsDefault: this.get("adsDefault", false),
      });
    }
    if (action === "list") {
      const l = this.list(url.searchParams.get("id"));
      if (!l) return json({ error: "not_found" }, 404);
      const known = this.meta(), info = (vid) => { const m = known.get(vid) || ["?", "", ""]; return { vid, status: m[0], title: m[1], author: m[2] }; };
      return json({ id: l.id, name: l.name, icon: l.icon, source: l.source, hidden: l.hidden, missing: this.get("missing:" + l.id, []),
        items: l.ids.map(info), removed: Object.entries(l.removed).map(([vid, r]) => ({ ...info(vid), why: r.why, auto: !!r.auto, at: r.at })).sort((a, b) => b.at - a.at) });
    }
    if (action === "search") {
      const q = (url.searchParams.get("q") || "").trim().slice(0, 120);
      if (!q) return json({ results: [] });
      const direct = videoId(q);
      if (direct) {
        const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent("https://www.youtube.com/watch?v=" + direct)}`, { headers: { "User-Agent": UA } });
        if (!r.ok) return json({ results: [], error: "Myndbandið finnst ekki eða má ekki spila utan YouTube." });
        const j = await r.json(); return json({ results: [{ vid: direct, title: j.title, author: j.author_name }] });
      }
      try { return json({ results: await search(q) }); } catch (e) { return json({ results: [], error: "Leit tókst ekki: " + e.message }, 502); }
    }
    if (action === "create") {
      const name = String(body.name || "").trim().slice(0, 60);
      const pl = body.youtube ? playlistId(body.youtube) : null;
      if (body.youtube && !pl) return json({ error: "Þetta er ekki YouTube playlist-link." }, 400);
      if (!name && !pl) return json({ error: "Vantar nafn." }, 400);
      if (pl) {
        const id = slug(name || "youtube-" + pl.slice(-6));
        await this.enqueue({ type: "seedYoutube", id: this.list(id) ? id + "-" + Date.now().toString(36) : id, name: name || null, icon: body.icon || "🎵", pl });
        await this.enqueue({ type: "check" });
        return json({ ok: true, pending: true });
      }
      const l = this.newList({ name, icon: String(body.icon || "🎵").slice(0, 8) }); this.save(l);
      return json({ ok: true, id: l.id });
    }
    if (action === "update") {
      const l = this.list(body.id); if (!l) return json({ error: "not_found" }, 404);
      if (typeof body.name === "string" && body.name.trim()) l.name = body.name.trim().slice(0, 60);
      if (typeof body.icon === "string" && body.icon.trim()) l.icon = body.icon.trim().slice(0, 8);
      if (typeof body.hidden === "boolean") l.hidden = body.hidden;
      if (body.move === -1 || body.move === 1) {
        const all = this.lists(), i = all.findIndex((x) => x.id === l.id), j = i + body.move;
        if (j >= 0 && j < all.length) { const other = all[j]; [l.pos, other.pos] = [other.pos, l.pos]; this.save(other); }
      }
      this.save(l); return json({ ok: true });
    }
    if (action === "delete") {
      if (!this.list(body.id)) return json({ error: "not_found" }, 404);
      this.sql.exec("DELETE FROM lists WHERE id=?", body.id); this.dirty(); return json({ ok: true });
    }
    if (action === "remove" || action === "restore") {
      const l = this.list(body.id); if (!l) return json({ error: "not_found" }, 404);
      const vids = (Array.isArray(body.vids) ? body.vids : []).filter((v) => VID.test(v));
      if (action === "remove") { const set = new Set(vids); l.ids = l.ids.filter((v) => !set.has(v)); for (const v of vids) l.removed[v] = { why: "þú hentir því út", auto: false, at: Date.now() }; }
      else { for (const v of vids) { delete l.removed[v]; if (!l.ids.includes(v)) l.ids.push(v); } }
      this.save(l); return json({ ok: true, count: l.ids.length });
    }
    if (action === "add") {
      const l = this.list(body.id); if (!l) return json({ error: "not_found" }, 404);
      const vid = videoId(body.video); if (!vid) return json({ error: "Þetta er ekki YouTube-link." }, 400);
      if (l.ids.includes(vid)) return json({ error: "Lagið er þegar í listanum." }, 409);
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent("https://www.youtube.com/watch?v=" + vid)}`, { headers: { "User-Agent": UA } });
      if (!r.ok) return json({ error: "Þetta myndband má ekki spila utan YouTube eða er ekki til." }, 400);
      const j = await r.json(); this.addMeta({ [vid]: ["ok", j.title || "", j.author_name || ""] });
      delete l.removed[vid]; l.ids.push(vid); this.save(l);
      return json({ ok: true, title: j.title });
    }
    if (action === "sync") {
      const l = this.list(body.id); if (!l || !l.source.startsWith("youtube:")) return json({ error: "not_found" }, 404);
      await this.enqueue({ type: "sync", id: l.id }); await this.enqueue({ type: "check" }); return json({ ok: true, pending: true });
    }
    if (action === "settings") {
      if (Array.isArray(body.hideOwn)) this.put("hideOwn", body.hideOwn.filter((x) => ["iceland", "christmas", "afterdark"].includes(x)));
      if (Array.isArray(body.liveUpstream)) this.put("liveUpstream", body.liveUpstream.filter((x) => typeof x === "string" && /^[A-Za-z0-9_]{1,40}$/.test(x)).slice(0, 100));
      if (typeof body.adsDefault === "boolean") this.put("adsDefault", body.adsDefault);
      this.dirty(); return json({ ok: true });
    }
    if (action === "upstream") { // stöðvar hjá wantmymtv sem eru ekki afritaðar
      const data = await (await fetch(UPSTREAM_URL, { headers: { "User-Agent": UA } })).json();
      return json({ keys: Object.keys(data).filter((k) => Array.isArray(data[k])).map((k) => ({ key: k, count: data[k].length })) });
    }
    if (action === "copy") { // afrita wantmymtv-stöð yfir í eigin lista
      const data = await (await fetch(UPSTREAM_URL, { headers: { "User-Agent": UA } })).json();
      if (!Array.isArray(data[body.key])) return json({ error: "not_found" }, 404);
      const l = this.newList({ name: String(body.name || body.key).slice(0, 60), source: "upstream:" + body.key });
      this.merge(l, data[body.key]); l.synced = Date.now(); this.save(l);
      await this.enqueue({ type: "check" });
      return json({ ok: true, id: l.id });
    }
    return json({ error: "not_found" }, 404);
  }

  async daily() { await this.ensureSeed(); await this.enqueue({ type: "dailySync" }); }
}

export async function handleMtv(request, env) {
  const stub = env.MTV.get(env.MTV.idFromName("main"));
  return stub.fetch(request);
}

export async function scheduledMtv(env) {
  await env.MTV.get(env.MTV.idFromName("main")).daily();
}
