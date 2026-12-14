// Falið jóladagatal á /advent-r69qrb/ (enginn linkur á það og noindex).
//
// Textarnir í advent-data.json eru dulkóðaðir (AES-GCM). Lykillinn er aldrei
// í kóðanum; hann er bara í linknum (#lykill), sem vafrinn sendir aldrei á server.
// Server-inn lætur dulkóðaðan texta dags ekki af hendi fyrr en glugginn opnast,
// svo það hjálpar ekkert að breyta klukkunni í símanum.
//
// Nýjum degi er bætt við með: node advent-src/encrypt.mjs <lykill> <dagur> "<texti>"
import DATA from "./advent-data.json";

const SLUG = "r69qrb";
const YEAR = 2026;
export const FIRST_DAY = 14;
export const LAST_DAY = 25;

// Kl. 9:00 í Nashville (America/Chicago). Í desember er CST = UTC−6
// (enginn sumartími), svo 9:00 þar er 15:00 UTC.
export const unlockAt = (day) => Date.UTC(YEAR, 11, day, 15, 0, 0);

const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
};

export function handleAdvent(request, now = Date.now()) {
  const { pathname } = new URL(request.url);
  if (request.method !== "GET" || pathname !== `/api/advent/${SLUG}`) {
    return new Response('{"error":"not found"}', { status: 404, headers: HEADERS });
  }
  const days = {};
  for (let day = FIRST_DAY; day <= LAST_DAY; day++) {
    if (now >= unlockAt(day)) days[day] = DATA[day] ?? null;
  }
  return new Response(JSON.stringify({ now, days }), { headers: HEADERS });
}
