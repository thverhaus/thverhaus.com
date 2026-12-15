// Hafið Staff Photos (thverhaus.com/hafid/photos) – eitt Durable Object geymir myndir, innskráningar og kóða.
// Ekkert sést nema með innskráningu. Uppsetningarlykillinn sjálfur er aldrei í kóða, bara hashið.
import { DurableObject } from "cloudflare:workers";

const SETUP_HASH = "089fd90fc4e11c8014071ddb7eae1406f68a8253e22d4ef79fbfa35fa86b2736";
const CHUNK = 1024 * 1024; // SQLite-röð má mest vera 2 MB
const MAX_FULL = 6 * 1024 * 1024;
const MAX_THUMB = 300 * 1024;
const MAX_STORE = 4 * 1024 * 1024 * 1024; // ókeypis hámark Cloudflare er 5 GB fyrir allt saman
const PAGE = 60;
const ID_RE = /^[0-9a-f-]{36}$/;
const COOKIE = "hafid_s";
const FAIL_WINDOW = 10 * 60 * 1000;

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
const random = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
async function sha256(text) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

const cookie = (value, age) => `${COOKIE}=${value}; Path=/api/hafid/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
const clean = (v, max) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
const isJpeg = (b) => b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

export function handleHafid(request, env) {
  return env.HAFID.get(env.HAFID.idFromName("main")).fetch(request);
}

export class HafidPhotos extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.fails = new Map();
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, uid TEXT NOT NULL, name TEXT NOT NULL, owner INTEGER NOT NULL, created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, uid TEXT NOT NULL, name TEXT NOT NULL, taken INTEGER NOT NULL, w INTEGER NOT NULL, h INTEGER NOT NULL, size INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS photos_taken ON photos (taken DESC, id DESC);
      CREATE TABLE IF NOT EXISTS blobs (id TEXT NOT NULL, kind TEXT NOT NULL, n INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (id, kind, n));
    `);
  }

  get(k) { return this.sql.exec("SELECT v FROM meta WHERE k = ?", k).toArray()[0]?.v ?? null; }
  put(k, v) { this.sql.exec("INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)", k, v); }
  async codeHash(code) { return sha256(`${this.get("salt")}:${code}`); }

  // Of margar rangar tilraunir: læst tímabundið á þeirri nettengingu (og í heild ef reynt er víða að).
  locked(ip) {
    const now = Date.now();
    const count = (key) => (this.fails.get(key) || []).filter((t) => now - t < FAIL_WINDOW).length;
    return count(ip) >= 10 || count("*") >= 100;
  }
  fail(ip) {
    const now = Date.now();
    if (this.fails.size > 2000) this.fails.clear();
    for (const key of [ip, "*"]) {
      this.fails.set(key, [...(this.fails.get(key) || []).filter((t) => now - t < FAIL_WINDOW), now].slice(-100));
    }
  }

  async session(request) {
    const token = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)hafid_s=([0-9a-f]{64})/)?.[1];
    if (!token) return null;
    return this.sql.exec("SELECT hash, uid, name, owner FROM sessions WHERE hash = ?", await sha256(token)).toArray()[0] || null;
  }

  async startSession(name, owner) {
    const token = random(32);
    const uid = random(8);
    this.sql.exec("INSERT INTO sessions (hash, uid, name, owner, created) VALUES (?, ?, ?, ?, ?)", await sha256(token), uid, name, owner ? 1 : 0, Date.now());
    return json({ ok: true, me: { uid, name, owner: !!owner } }, 200, { "Set-Cookie": cookie(token, 400 * 86400) });
  }

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api\/hafid/, "");
    const method = request.method;
    // Sérhaus + SameSite-kaka: aðrar vefsíður geta ekki sent neitt í nafni innskráðs notanda.
    if (method !== "GET" && request.headers.get("X-Hafid") !== "1") return json({ error: "forbidden" }, 403);

    if (path === "/setup" && method === "POST") return this.setup(request);
    if (path === "/login" && method === "POST") return this.login(request);

    const me = await this.session(request);
    if (path === "/me" && method === "GET") {
      return json({ ready: !!this.get("staff"), me: me && { uid: me.uid, name: me.name, owner: !!me.owner } });
    }
    if (!me) return json({ error: "login" }, 401);

    if (path === "/logout" && method === "POST") {
      this.sql.exec("DELETE FROM sessions WHERE hash = ?", me.hash);
      return json({ ok: true }, 200, { "Set-Cookie": cookie("", 0) });
    }
    if (path === "/photos" && method === "GET") return this.list(url);
    if (path === "/photos" && method === "POST") return this.upload(request, me);

    const m = path.match(/^\/photos\/([^/]+)(?:\/(full|thumb))?$/);
    if (m && ID_RE.test(m[1])) {
      if (m[2] && method === "GET") return this.image(m[1], m[2]);
      if (!m[2] && method === "DELETE") return this.remove(m[1], me);
    }

    if (path === "/admin" && method === "GET") {
      if (!me.owner) return json({ error: "owner" }, 403);
      const { n } = this.sql.exec("SELECT COUNT(*) AS n FROM photos").one();
      return json({ photos: n, used: this.sql.databaseSize, max: MAX_STORE });
    }
    if (path === "/admin/code" && method === "POST") {
      if (!me.owner) return json({ error: "owner" }, 403);
      const code = clean((await request.json().catch(() => ({}))).code, 64);
      if (code.length < 6) return json({ error: "short" }, 400);
      const hash = await this.codeHash(code);
      if (hash === this.get("owner")) return json({ error: "same" }, 400);
      this.put("staff", hash);
      this.sql.exec("DELETE FROM sessions WHERE owner = 0"); // allt staff þarf nýja kóðann
      return json({ ok: true });
    }
    return json({ error: "not_found" }, 404);
  }

  async setup(request) {
    const ip = request.headers.get("CF-Connecting-IP") || "?";
    if (this.locked(ip)) return json({ error: "locked" }, 429);
    const body = await request.json().catch(() => ({}));
    if ((await sha256(`hafid-setup:${body.key}`)) !== SETUP_HASH) { this.fail(ip); return json({ error: "key" }, 403); }
    if (this.get("staff")) return json({ error: "done" }, 409);
    const staff = clean(body.staff, 64), owner = clean(body.owner, 64), name = clean(body.name, 30);
    if (staff.length < 6 || owner.length < 8) return json({ error: "short" }, 400);
    if (staff === owner) return json({ error: "same" }, 400);
    if (!name) return json({ error: "name" }, 400);
    this.put("salt", random(16));
    const [s, o] = [await this.codeHash(staff), await this.codeHash(owner)];
    this.put("staff", s);
    this.put("owner", o);
    return this.startSession(name, true);
  }

  async login(request) {
    const ip = request.headers.get("CF-Connecting-IP") || "?";
    if (this.locked(ip)) return json({ error: "locked" }, 429);
    if (!this.get("staff")) return json({ error: "not_ready" }, 409);
    const body = await request.json().catch(() => ({}));
    const name = clean(body.name, 30);
    if (!name) return json({ error: "name" }, 400);
    const hash = await this.codeHash(clean(body.code, 64));
    const owner = hash === this.get("owner");
    if (!owner && hash !== this.get("staff")) { this.fail(ip); return json({ error: "code" }, 403); }
    return this.startSession(name, owner);
  }

  list(url) {
    const [t, id] = (url.searchParams.get("before") || "").split("_");
    const rows = /^\d+$/.test(t) && ID_RE.test(id || "")
      ? this.sql.exec("SELECT id, uid, name, taken, w, h FROM photos WHERE taken < ? OR (taken = ? AND id < ?) ORDER BY taken DESC, id DESC LIMIT ?", +t, +t, id, PAGE + 1).toArray()
      : this.sql.exec("SELECT id, uid, name, taken, w, h FROM photos ORDER BY taken DESC, id DESC LIMIT ?", PAGE + 1).toArray();
    return json({ photos: rows.slice(0, PAGE), more: rows.length > PAGE });
  }

  async upload(request, me) {
    if (+(request.headers.get("Content-Length") || 0) > MAX_FULL + MAX_THUMB + 10000) return json({ error: "too_large" }, 413);
    const form = await request.formData().catch(() => null);
    const id = form?.get("id"), full = form?.get("full"), thumb = form?.get("thumb");
    if (!ID_RE.test(id || "") || typeof full !== "object" || typeof thumb !== "object" || !full || !thumb) return json({ error: "invalid" }, 400);
    if (full.size > MAX_FULL || thumb.size > MAX_THUMB) return json({ error: "too_large" }, 413);
    // Sama mynd send aftur eftir sambandsleysi: telst móttekin, ekki tvítekin.
    if (this.sql.exec("SELECT 1 FROM photos WHERE id = ?", id).toArray().length) return json({ ok: true });
    if (this.sql.databaseSize > MAX_STORE) return json({ error: "full" }, 507);
    const a = new Uint8Array(await full.arrayBuffer()), b = new Uint8Array(await thumb.arrayBuffer());
    if (!isJpeg(a) || !isJpeg(b)) return json({ error: "invalid" }, 400);
    const num = (k, max) => Math.min(max, Math.max(1, Math.round(+form.get(k)) || 1));
    const now = Date.now();
    const sent = Math.round(+form.get("taken")) || now;
    const taken = sent > now || sent < now - 60 * 86400000 ? now : sent;
    this.ctx.storage.transactionSync(() => {
      this.sql.exec("INSERT INTO photos (id, uid, name, taken, w, h, size) VALUES (?, ?, ?, ?, ?, ?, ?)", id, me.uid, me.name, taken, num("w", 9999), num("h", 9999), a.length + b.length);
      for (const [kind, bytes] of [["full", a], ["thumb", b]]) {
        for (let i = 0, n = 0; i < bytes.length; i += CHUNK, n++) {
          this.sql.exec("INSERT INTO blobs (id, kind, n, data) VALUES (?, ?, ?, ?)", id, kind, n, bytes.slice(i, i + CHUNK).buffer);
        }
      }
    });
    return json({ ok: true }, 201);
  }

  image(id, kind) {
    const parts = this.sql.exec("SELECT data FROM blobs WHERE id = ? AND kind = ? ORDER BY n", id, kind).toArray().map((r) => r.data);
    if (!parts.length) return json({ error: "not_found" }, 404);
    return new Response(new Blob(parts), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" },
    });
  }

  remove(id, me) {
    const row = this.sql.exec("SELECT uid FROM photos WHERE id = ?", id).toArray()[0];
    if (!row) return json({ ok: true });
    if (!me.owner && row.uid !== me.uid) return json({ error: "owner" }, 403);
    this.ctx.storage.transactionSync(() => {
      this.sql.exec("DELETE FROM photos WHERE id = ?", id);
      this.sql.exec("DELETE FROM blobs WHERE id = ?", id);
    });
    return json({ ok: true });
  }
}
