// Pulls published content from the Prowler Racing Sanity project into src/data/sanity.json.
// Runs before `dev` and `build`. If the network is down it keeps the last copy instead of failing.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";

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

try {
  const entries = await Promise.all(Object.entries(QUERIES).map(async ([k, q]) => [k, await query(q)]));
  const data = Object.fromEntries(entries);
  if (!data.settings?.stem?.parts?.length) throw new Error('Sanity "Site Content" is missing or has no stem.parts');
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
