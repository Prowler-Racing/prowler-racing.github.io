// Pulls published content from the Prowler Racing Sanity project into src/data/sanity.json.
// Runs before `dev` and `build`. If the network is down it keeps the last copy instead of failing.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";

const PROJECT = process.env.SANITY_PROJECT_ID || "4ste5ykk";
const DATASET = process.env.SANITY_DATASET || "production";
const OUT = new URL("../src/data/sanity.json", import.meta.url);

const IMG = `{alt,hotspot,"url":asset->url,"width":asset->metadata.dimensions.width,"height":asset->metadata.dimensions.height}`;
const QUERIES = {
  settings: `*[_id=="siteSettings"][0]{
    site, nav, stem, socials, sponsors, contact, footer,
    hero{..., image${IMG}},
    story{..., image${IMG}},
    tiger{..., image${IMG}},
    outreach{..., upcomingImage${IMG}},
    team{..., groupPhoto${IMG}}
  }`,
  team: `*[_type=="teamMember"]|order(order asc){name,role,description,order,portrait${IMG}}`,
  events: `*[_type=="outreachEvent"]|order(date desc){title,date,description,photo${IMG}}`,
  sponsors: `*[_type=="sponsor"]|order(order asc){name,url,tier,order,logo${IMG}}`,
};

async function query(groq) {
  const url = `https://${PROJECT}.apicdn.sanity.io/v2025-01-01/data/query/${DATASET}?query=${encodeURIComponent(groq)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Sanity query failed: ${res.status} ${await res.text()}`);
  return (await res.json()).result;
}

/** What a logo sits on, "light", "dark" or "clear" (see-through), read from one pixel near its corner. The page needs it to turn every logo white. */
async function logoGround(url) {
  if (url.endsWith(".svg")) return "clear";
  const res = await fetch(`${url}?rect=3,3,4,4&w=1&h=1&fit=crop&fm=png`);
  if (!res.ok) throw new Error(`could not read the logo ${url}: ${res.status}`);
  const png = Buffer.from(await res.arrayBuffer());
  const chunks = {};
  for (let at = 8; at < png.length; ) {
    const size = png.readUInt32BE(at), type = png.toString("latin1", at + 4, at + 8);
    chunks[type] = Buffer.concat([chunks[type] ?? Buffer.alloc(0), png.subarray(at + 8, at + 8 + size)]);
    at += size + 12;
  }
  const kind = chunks.IHDR[9]; // 0 grey, 2 colour, 3 palette, 4 grey + alpha, 6 colour + alpha
  let px = [...inflateSync(chunks.IDAT).subarray(1)];
  let alpha = 255;
  if (kind === 3) {
    alpha = chunks.tRNS?.[0] ?? 255; // a 1 x 1 image has a single palette entry
    px = [...chunks.PLTE.subarray(0, 3)];
  } else if (kind === 4) alpha = px[1];
  else if (kind === 6) alpha = px[3];
  if (alpha < 128) return "clear";
  const [red, green, blue] = kind === 0 || kind === 4 ? [px[0], px[0], px[0]] : px;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue > 128 ? "light" : "dark";
}

try {
  const entries = await Promise.all(Object.entries(QUERIES).map(async ([k, q]) => [k, await query(q)]));
  const data = Object.fromEntries(entries);
  if (!data.settings?.stem?.parts?.length) throw new Error('Sanity "Site Content" is missing or has no stem.parts');
  await Promise.all(data.sponsors.map(async (s) => { if (s.logo?.url) s.logo.ground = await logoGround(s.logo.url); }));
  mkdirSync(new URL("../src/data/", import.meta.url), { recursive: true });
  writeFileSync(OUT, JSON.stringify(data, null, 2));
  console.log(`sanity: wrote ${data.team.length} members, ${data.events.length} events, ${data.sponsors.length} sponsors`);
} catch (err) {
  if (existsSync(OUT)) {
    console.warn(`sanity: ${err.message}\nsanity: keeping the previous src/data/sanity.json`);
  } else {
    console.error(`sanity: ${err.message}`);
    process.exit(1);
  }
}
