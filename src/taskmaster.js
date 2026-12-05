// Taskmaster-stigatafla (thverhaus.com/taskmaster) – eitt Durable Object geymir allt.
// Allir geta séð stigatöfluna; bara þeir sem kunna PIN sjá tasks og geta breytt.
import { DurableObject } from "cloudflare:workers";
import SEED from "./taskmaster-seed.json";

// sha256("tm-import:" + token). Tokeninn sjálfur er aldrei í kóða.
const IMPORT_HASH = "a771b2c650c3a50618788f109b9ccd1bc662f1ec0d1e7fb0d18681b0020251d3";
const COLS = ["players", "points", "tasks", "screen"];
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_BYTES = 900 * 1024;

const enc = new TextEncoder();
async function sha256Bytes(text) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}
async function sha256Hex(text) {
  return [...(await sha256Bytes(text))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
function deepMerge(base, patch) {
  const out = { ...base };
  for (const [k, v] of Object.entries(patch)) out[k] = isObj(v) && isObj(base[k]) ? deepMerge(base[k], v) : v;
  return out;
}

export async function handleTaskmaster(request, env) {
  const stub = env.TM.get(env.TM.idFromName("main2"));
  return stub.fetch(request);
}

export class TaskmasterStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.fails = 0;
    this.lockUntil = 0;
    ctx.blockConcurrencyWhile(async () => {
      this.data = (await ctx.storage.get("data")) || { players: {}, points: {}, tasks: {} };
      this.pinHash = (await ctx.storage.get("pinHash")) || null;
      this.rev = (await ctx.storage.get("rev")) || 0;
      if (!this.data.screen) this.data.screen = {};
      // Einu sinni: Spotify Wrapped-taskið bætt við (kemur ekki aftur ef því er eytt)
      if (!(await ctx.storage.get("m_t6")) && Object.keys(this.data.tasks).length) {
        this.data.tasks.t6 = {
          kind: "solo", order: 6, title: "Task 6: Spotify Wrapped", timer: 10, endsAt: 0,
          desc: "Everyone sent their most-played song of 2026 (Spotify Wrapped).\n\nYou'll hear 10 seconds of each song. Write down who you think each song belongs to.\n\n1 point for every correct guess.",
          list: ["Lorelei – Scorpions", "Hero Too – Kyoka Jiro", "WAP – The Claypool Lennon Delirium", "Efemía – Papar", "IRIS OUT – Kenshi Yonezu", "White Foxes – Susanne Sundfør", "Tall Warm Glass of Milk – Oct", "Sunrise – Uriah Heep", "Return to Bhibo – Barry Can't Swim"],
        };
        await ctx.storage.put({ data: this.data, m_t6: true });
      }
      if (!(await ctx.storage.get("m_t6b")) && this.data.tasks.t6 && !this.data.tasks.t6.clips) {
        const L = this.data.tasks.t6.list || [];
        this.data.tasks.t6.clips = L.map((x) => (/IRIS OUT/.test(x) ? { yt: "LmZD-TU96q4", start: 0 } : /White Foxes/.test(x) ? { yt: "MCIaj-oLi28", start: 0 } : { yt: "", start: 0 }));
        await ctx.storage.put({ data: this.data, m_t6b: true });
      }
      // YouTube-hlekkir og ágiskaður upphafstími (fyllir bara í það sem er autt)
      if (!(await ctx.storage.get("m_t6c")) && this.data.tasks.t6) {
        const Y = [[/Lorelei/, "8qDK2E57V7M", 30], [/Hero Too/i, "booT23k7w_g", 48], [/WAP/, "ANiAuYKaMB4", 30], [/Efem/, "aBFxefx2F4Y", 15],
          [/IRIS OUT/, "LmZD-TU96q4", 20], [/White Foxes/, "MCIaj-oLi28", 40], [/Milk/, "GL5sBp5qHOE", 15], [/Sunrise/, "JfyBjgXpPtY", 65], [/Bhibo/, "NWvEXzQngz8", 45]];
        const t = this.data.tasks.t6, L = t.list || [], C = t.clips || [];
        t.clips = L.map((x, i) => {
          const c = C[i] || { yt: "", start: 0 }, m = Y.find(([re]) => re.test(x));
          if (!m) return c;
          return { yt: c.yt || m[1], start: c.start || m[2] };
        });
        await ctx.storage.put({ data: this.data, m_t6c: true });
      }
    });
  }

  async checkPin(pin) {
    if (!this.pinHash || typeof pin !== "string" || !pin) return false;
    if (Date.now() < this.lockUntil) return false;
    const ok = (await sha256Hex("tm-pin:" + pin)) === this.pinHash;
    if (!ok && ++this.fails >= 15) {
      this.fails = 0;
      this.lockUntil = Date.now() + 5 * 60 * 1000;
    }
    if (ok) this.fails = 0;
    return ok;
  }

  view(admin) {
    const d = this.data;
    if (admin) return { type: "state", admin: true, pinSet: true, rev: this.rev, data: d };
    // Áhorfendur: bara nöfn, lið og stig – engin tasks (svo enginn sjái þrautirnar fyrirfram)
    const players = {};
    for (const [id, p] of Object.entries(d.players)) players[id] = { name: p.name, team: p.team || "", created: p.created || 0 };
    const points = {};
    for (const [id, q] of Object.entries(d.points)) points[id] = { c: q.c || "", team: q.team || "", n: q.n, task: q.task || "" };
    return { type: "state", admin: false, pinSet: !!this.pinHash, rev: this.rev, data: { players, points, tasks: {}, screen: d.screen || {} } };
  }

  broadcast() {
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() || {};
      try { ws.send(JSON.stringify(this.view(!!a.admin))); } catch {}
    }
  }

  async save() {
    this.rev++;
    await this.ctx.storage.put({ data: this.data, rev: this.rev });
    this.broadcast();
  }

  applyOps(ops) {
    if (!Array.isArray(ops) || ops.length > 200) return "bad_ops";
    const next = { players: { ...this.data.players }, points: { ...this.data.points }, tasks: { ...this.data.tasks }, screen: { ...(this.data.screen || {}) } };
    for (const o of ops) {
      if (!o || !COLS.includes(o.col) || typeof o.id !== "string" || !ID_RE.test(o.id)) return "bad_op";
      const col = next[o.col];
      if (o.op === "delete") delete col[o.id];
      else if (o.op === "set") { if (!isObj(o.data)) return "bad_data"; col[o.id] = o.data; }
      else if (o.op === "update") { if (!isObj(o.data)) return "bad_data"; if (col[o.id]) col[o.id] = deepMerge(col[o.id], o.data); }
      else return "bad_op";
    }
    if (JSON.stringify(next).length > MAX_BYTES) return "too_big";
    this.data = next;
    return null;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api\/tm/, "");

    if (path === "/ws") {
      if (request.headers.get("Upgrade") !== "websocket") return json({ error: "upgrade" }, 426);
      const [client, server] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ admin: false });
      return new Response(null, { status: 101, webSocket: client });
    }

    if (path === "/state" && request.method === "GET") {
      const admin = await this.checkPin(request.headers.get("X-PIN") || "");
      return json(this.view(admin));
    }

    if (path === "/pin" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const pin = typeof body.pin === "string" ? body.pin.trim() : "";
      if (!this.pinHash) {
        if (pin.length < 4 || pin.length > 40) return json({ ok: false, error: "short" }, 400);
        this.pinHash = await sha256Hex("tm-pin:" + pin);
        await this.ctx.storage.put("pinHash", this.pinHash);
        return json({ ok: true, created: true });
      }
      if (Date.now() < this.lockUntil) return json({ ok: false, error: "locked" }, 429);
      return json({ ok: await this.checkPin(pin) });
    }

    if (path === "/ops" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      if (!(await this.checkPin(body.pin))) return json({ ok: false, error: "pin" }, 401);
      const err = this.applyOps(body.ops);
      if (err) return json({ ok: false, error: err }, 400);
      await this.save();
      return json({ ok: true, rev: this.rev });
    }

    // Einnota innflutningur á gögnum (bara ef allt er tómt)
    if (path === "/import" && request.method === "GET") {
      const token = url.searchParams.get("token") || "";
      if ((await sha256Hex("tm-import:" + token)) !== IMPORT_HASH) return json({ ok: false }, 403);
      if (Object.keys(this.data.players).length || Object.keys(this.data.tasks).length) return json({ ok: false, error: "not_empty" });
      const key = await crypto.subtle.importKey("raw", await sha256Bytes("tm-key:" + token), "AES-GCM", false, ["decrypt"]);
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(SEED.iv) }, key, b64(SEED.ct));
      const seed = JSON.parse(new TextDecoder().decode(plain));
      this.data = { players: seed.players || {}, points: seed.points || {}, tasks: seed.tasks || {}, screen: seed.screen || {} };
      await this.ctx.storage.put({ m_t6: true, m_t6b: true, m_t6c: true });
      await this.save();
      return json({ ok: true, players: Object.keys(this.data.players).length, tasks: Object.keys(this.data.tasks).length });
    }

    return json({ error: "not_found" }, 404);
  }

  async webSocketMessage(ws, message) {
    let msg = {};
    try { msg = JSON.parse(message); } catch { return; }
    if (msg.type === "auth") {
      const admin = await this.checkPin(msg.pin || "");
      ws.serializeAttachment({ admin });
      ws.send(JSON.stringify(this.view(admin)));
    } else if (msg.type === "hello") {
      ws.send(JSON.stringify(this.view(false)));
    } else if (msg.type === "ping") {
      ws.send('{"type":"pong"}');
    }
  }

  async webSocketClose(ws, code) {
    try { ws.close(code, "bye"); } catch {}
  }
}
