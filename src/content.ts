export const CAR_NAME = "TT-27N";

export const NAV = [
  { label: "The car", href: "#car" },
  { label: "Our story", href: "#story" },
  { label: "Outreach", href: "#outreach" },
  { label: "Team", href: "#team" },
  { label: "Sponsors", href: "#sponsors" },
  { label: "Contact", href: "#contact" },
];

export const HERO = {
  heading: "Racing for the Bengal tiger",
  lede: "New Jersey state champions, engineering speed and building opportunity.",
  action: "Meet the team",
};

export const HONORS = {
  heading: "Results",
  items: [
    { title: "NJ State Champions", scope: "New Jersey" },
    { title: "NJ Fastest Car", scope: "New Jersey" },
    { title: "Best Verbal Presentation", scope: "Eastern Region" },
  ],
};

// Lightly tightened tiger copy for the story row. **marks** render as bold.
export const TIGER_BODY = [
  "Inspired by the strength and resilience of the **Bengal tiger**, Prowler Racing has a mission beyond racing. We support **conservation** by raising **awareness**, encouraging **community** involvement, and helping fund work that protects the animals and their environment.",
  "Through **STEM Racing**, we want to turn our engineering into a route for change, working with sponsors and the community toward a future where these tigers are no longer endangered.",
];

export const STORY_KEYS = ["STEM Racing", "engineering", "innovative design", "aerodynamics", "CAD modeling", "manufacturing", "physical race car"];

export const TEAM_KEYS: Record<string, string[]> = {
  "Ved Jhunjhunwala": ["team", "department", "goals"],
  "Ved Patel": ["CAD", "CFD", "aerodynamics", "engineering design"],
  "Sumedh Malladi": ["materials", "equipment", "resources"],
  "Nikita Brahma": ["digital designs", "physical race car", "manufacturing", "testing"],
  "Saketh Vemula": ["visual identity", "branding", "graphics", "creative design"],
  "Anwesha Pati": ["partnerships", "sponsorships", "mission"],
};

/** Wrap key phrases in ** so Rich can bold them. Leaves copy that is already marked alone. */
export function withBold(text: string, phrases: string[] = []) {
  if (text.includes("**")) return text;
  return phrases.reduce((out, phrase) => out.replace(phrase, `**${phrase}**`), text);
}

// Camera view of the car shown beside each story row.
export const STEP_VIEWS = [
  { view: "front" as const, label: "Front view of the car" },
  { view: "side" as const, label: "Side view of the car" },
  { view: "rear" as const, label: "Rear view of the car" },
  { view: "top" as const, label: "Top-down view of the car" },
];