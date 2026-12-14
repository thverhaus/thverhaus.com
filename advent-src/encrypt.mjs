// Dulkóðar texta eins glugga í jóladagatalinu og skrifar hann í src/advent-data.json.
//
//   node advent-src/encrypt.mjs <lykill> <dagur> "<texti>"
//
// <lykill> er það sem kemur á eftir # í linknum á dagatalið. Hann má aldrei fara í repo-ið.
// Sama dulkóðun (AES-GCM, additionalData "advent-<dagur>") og síðan notar til að lesa.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [keyArg, dayArg, ...rest] = process.argv.slice(2);
const message = rest.join(" ");
const day = Number(dayArg);
if (!keyArg || !Number.isInteger(day) || day < 14 || day > 25 || !message) {
  console.error('Notkun: node advent-src/encrypt.mjs <lykill> <dagur 14-25> "<texti>"');
  process.exit(1);
}

const fromB64u = (s) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
const toB64u = (buf) => Buffer.from(buf).toString("base64url");

const raw = fromB64u(keyArg);
if (raw.length !== 16) {
  console.error("Lykillinn á að vera 16 bæti (22 stafir).");
  process.exit(1);
}

const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
const iv = crypto.getRandomValues(new Uint8Array(12));
const additionalData = new TextEncoder().encode(`advent-${day}`);
const ct = await crypto.subtle.encrypt(
  { name: "AES-GCM", iv, additionalData },
  key,
  new TextEncoder().encode(message.normalize("NFC")),
);

// Staðfesta að það sé hægt að lesa þetta aftur áður en vistað er.
const back = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData }, key, ct);
if (new TextDecoder().decode(back) !== message.normalize("NFC")) throw new Error("Dulkóðun stóðst ekki prófun");

const file = fileURLToPath(new URL("../src/advent-data.json", import.meta.url));
const data = JSON.parse(readFileSync(file, "utf8"));
data[day] = { iv: toB64u(iv), ct: toB64u(ct) };
const sorted = Object.fromEntries(Object.keys(data).sort((a, b) => a - b).map((k) => [k, data[k]]));
writeFileSync(file, JSON.stringify(sorted, null, 2) + "\n");
console.log(`Dagur ${day} vistaður (${message.length} stafir).`);
