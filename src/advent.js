// Falið jóladagatal á /advent-r69qrb/ (enginn linkur á það og noindex).
//
// Textarnir í advent-data.json eru dulkóðaðir (AES-GCM). Lykillinn er aldrei
// í kóðanum; hann er bara í linknum (#lykill), sem vafrinn sendir aldrei á server.
// Server-inn lætur dulkóðaðan texta dags ekki af hendi fyrr en glugginn opnast,
// svo það hjálpar ekkert að breyta klukkunni í símanum.
//
// Tilkynningar: síðan sendir "ping" þegar hún er opnuð og þegar gluggi er opnaður.
// Ef það kemur utan Íslands fær Júlli push í ntfy-appið. ntfy-topic-ið er leitt af
// lyklinum, svo það er hvergi í repo-inu og enginn án lykilsins getur sent eða lesið.
//
// Nýjum degi er bætt við með: node advent-src/encrypt.mjs <lykill> <dagur> "<texti>"
import DATA from "./advent-data.json";

const SLUG = "r69qrb";
const YEAR = 2026;
export const FIRST_DAY = 14;
export const LAST_DAY = 25;
// sha256(lykill). Staðfestir að ping komi frá einhverjum með linkinn (svo enginn geti spammað).
const KEY_HASH = "0c2a089a6a2b11bac09adc3d2914894ec2f32924b512acdb64fcea0ae2539885";
const HOME_COUNTRY = "IS";

// Kl. 9:00 í Nashville (America/Chicago). Í desember er CST = UTC−6
// (enginn sumartími), svo 9:00 þar er 15:00 UTC.
// Júlli bað um að gluggi 25 opnaðist strax að morgni jóladags (kl. 11:00 UTC).
const EARLY = { 25: Date.UTC(YEAR, 11, 25, 11, 0, 0) };
export const unlockAt = (day) => EARLY[day] ?? Date.UTC(YEAR, 11, day, 15, 0, 0);

const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
};

const notFound = () => new Response('{"error":"not found"}', { status: 404, headers: HEADERS });
const noContent = () => new Response(null, { status: 204, headers: HEADERS });

async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function deviceName(ua = "") {
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? "Android sími" : "Android spjaldtölva";
  if (/Macintosh/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows tölva";
  if (/CrOS/.test(ua)) return "Chromebook";
  return "óþekkt tæki";
}

function countryName(code) {
  if (!code) return "óþekkt land";
  try {
    return new Intl.DisplayNames(["is"], { type: "region" }).of(code) || code;
  } catch {
    return code;
  }
}

async function handlePing(request, ctx) {
  const raw = await request.text();
  if (raw.length > 512) return noContent();
  let body;
  try { body = JSON.parse(raw); } catch { return noContent(); }
  const key = typeof body.k === "string" ? body.k : "";
  if (!key || (await sha256(key)) !== KEY_HASH) return noContent();

  const kind = body.kind;
  const day = Number(body.day);
  const country = request.cf?.country || "";
  const isTest = kind === "test";
  if (!isTest && country === HOME_COUNTRY) return noContent();

  let title;
  if (isTest) title = "✅ Prufa: tilkynningar virka";
  else if (kind === "open" && day >= FIRST_DAY && day <= LAST_DAY) title = `🎁 Gluggi ${day} opnaður`;
  else if (kind === "visit") title = "🎄 Dagatalið skoðað";
  else return noContent();

  const message = `${deviceName(request.headers.get("User-Agent") || "")} · ${countryName(country)}`;
  const topic = "thv-" + (await sha256("ntfy-topic:" + key)).slice(0, 20);

  const send = fetch("https://ntfy.sh/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ topic, title, message, priority: 4 }),
  });

  // Prufa: bíða eftir ntfy og segja síðunni hvernig fór, svo hægt sé að sjá villur.
  if (isTest) {
    try {
      const res = await send;
      const detail = res.ok ? "" : (await res.text()).slice(0, 200);
      return new Response(JSON.stringify({ sent: res.ok, status: res.status, detail }), { headers: HEADERS });
    } catch (e) {
      return new Response(JSON.stringify({ sent: false, status: 0, detail: String(e).slice(0, 200) }), { headers: HEADERS });
    }
  }

  const quiet = send.catch(() => {});
  if (ctx && ctx.waitUntil) ctx.waitUntil(quiet);
  else await quiet;
  return noContent();
}

export async function handleAdvent(request, ctx, now = Date.now()) {
  const { pathname } = new URL(request.url);
  const base = `/api/advent/${SLUG}`;

  if (pathname === `${base}/ping`) {
    return request.method === "POST" ? handlePing(request, ctx) : notFound();
  }
  if (request.method !== "GET" || pathname !== base) return notFound();

  const days = {};
  for (let day = FIRST_DAY; day <= LAST_DAY; day++) {
    if (now >= unlockAt(day)) days[day] = DATA[day] ?? null;
  }
  return new Response(JSON.stringify({ now, days }), { headers: HEADERS });
}
