import raw from "../data/sanity.json";

export interface SImage {
  alt?: string | null;
  hotspot?: { x: number; y: number } | null;
  url: string;
  width?: number;
  height?: number;
}
interface Block { _type: string; children: { text: string }[] }

export interface CMS {
  settings: {
    stem: { heading: string; body: Block[]; parts: { title: string; text: string }[] };
    story: { heading: string; body: Block[]; image?: SImage };
    tiger: { heading: string; body: Block[]; image?: SImage; credit?: string };
    outreach: { heading: string; showUpcoming: boolean; upcomingImage?: SImage; upcomingDate?: string; upcomingTitle?: string; upcomingText?: string };
    socials: { links: { label: string; url: string }[] };
    team: { heading: string; groupPhoto?: SImage };
    sponsors: { heading: string };
    contact: { intro: string; email: string; instagramHandle?: string; instagramUrl?: string };
    footer: { text: string };
  };
  team: { name: string; role: string; description: string; portrait?: SImage }[];
  events: { title: string; date?: string; description: string; photo?: SImage }[];
  sponsors: { name: string; url: string; tier?: string; order: number; logo: SImage & { ground?: "light" | "dark" | "clear" } }[];
}

export const cms = raw as unknown as CMS;

/** Sanity image URL at a width, in a modern format. */
export const imgUrl = (i: SImage, w: number) => `${i.url}?w=${w}&auto=format`;

/** Focal point set in the Studio, as a CSS object-position. */
export const focal = (i?: SImage) => (i?.hotspot ? `${i.hotspot.x * 100}% ${i.hotspot.y * 100}%` : undefined);

/** Plain paragraphs from Portable Text, text untouched. */
export const paragraphs = (blocks: Block[] = []) =>
  blocks.filter((b) => b._type === "block").map((b) => b.children.map((c) => c.text).join(""));

/** Long body followed by a short closing line (the tagline); the closing line is split off. */
export const withTagline = (blocks: Block[] = []) => {
  const p = paragraphs(blocks);
  const last = p[p.length - 1];
  return last && last.length < 60 && p.length > 1 ? { body: p.slice(0, -1), tagline: last } : { body: p, tagline: "" };
};

export const longDate = (iso: string) =>
  new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

const TIERS = ["platinum", "gold", "silver", "bronze"];
export const sponsorTiers = () => {
  const groups = new Map<string, CMS["sponsors"]>();
  for (const s of cms.sponsors) {
    const k = s.tier ?? "";
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (TIERS.indexOf(a) + 1 || 99) - (TIERS.indexOf(b) + 1 || 99))
    .map(([tier, items]) => ({ tier, items: items.sort((a, b) => a.order - b.order) }));
};
