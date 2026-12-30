# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Marketing site for Prowler Racing, a student STEM racing team. All page content lives in Sanity (project `4ste5ykk`, dataset `production`, Studio in `studio/`). `src/template.html` holds only markup and `{{slots}}`; `scripts/build.mjs` fetches content and writes the finished site to `_site/`. `css/` and `js/` are static. There is no linter or test suite.

## Commands

- Preview: `node scripts/build.mjs && python3 -m http.server 8000 -d _site`, then open http://localhost:8000 (content comes from live Sanity, published documents only)
- Studio: `cd studio && npm run dev`; after schema changes run `npx sanity schema deploy`, and `npx sanity deploy` to publish the hosted Studio
- Deploy: push to `main`. `.github/workflows/pages.yml` runs `scripts/build.mjs` and publishes `_site/` to GitHub Pages. New top-level static folders must be added to the copy list in `build.mjs`.
- Target URL is `https://prowler-racing.github.io/`, which requires the repo to be named `prowler-racing.github.io` in the `prowler-racing` org. Keep all asset and link paths relative so it also works under a sub-path.

## The car (keep the model private)

- **Never commit, publish or serve the car's 3D model** (`car.glb` or any CAD export). The site shows only renders of it, in `public/car/`: `bleed.mp4` (one full turn) with its poster, and `top`, `iso-front` and `iso-rear` stills. `.gitignore` blocks model files.
- The hero is a separate film, `public/hero.mp4` with `public/hero-poster.webp` (its first frame), supplied by the owner and not produced by the render script.
- `src/lib/car.tsx` plays the videos on a canvas and turns drags into seeks. Each video frame holds colour on top and transparency as grey underneath, because no transparent video format works in every browser.
- To re-render after the car or the brand colours change: `node scripts/render-car.mjs /path/outside/repo/car.glb` (scene, lights and camera are in; colours come from the model's own materials `tools/render-car/main.tsx`; needs ffmpeg and Playwright; slow, around 20 minutes without a GPU). `three` and `@react-three/*` are dev dependencies for this only.

## Architecture

- **Single page, nine sections** in `src/template.html`, in order: hero (`#home`), stem (`#stem`, what STEM Racing is), story (`#story`), tiger (`#tiger`), outreach (`#outreach`), socials (`#socials`), team (`#team`), sponsors (`#sponsors`), contact (`#contact`). The nav links map to these ids. `js/main.js` has a `map` object that makes the nav highlight "Our Story" while the stem or tiger section is in view; update it if section ids change.
- **CSS is three files.** `css/tokens.css` holds every colour, font, space, size and motion token; `css/base.css` the element defaults; `css/styles.css` the page, opening with a Hallmark stamp comment (custom direction after the whenshot page, redesigned 2026-12). No colour or `font-family` literal goes outside `tokens.css`. Edit components in place; do not append override layers.
- **Palette** is black and orange, after the car livery: a black ground (`--color-paper`) with warm-white text, and the team orange `#FF8500` as `--color-field`, which fills the nav, the hero and the contact close (black text on it). On black, orange appears only on small things: member roles, the date imprints on outreach photos, the 2px progress line under the nav, hovers and focus. Purple and red were dropped at the owner's request. The logo PNG keeps its own colours.
- **Type:** Spline Sans Mono 600 for headings and the wordmark, Onest 400/600 for body (both Google Fonts). Labels are Onest, sentence case, never tracked capitals. No eyebrow/kicker lines above headings (the `kicker` fields stay in Sanity but are not rendered).
- **Motion** is kept to what carries the page's idea (a race from the orange start to the orange finish), on purpose: the owner found sliding everything in obnoxious, so body text, cards, photos and rules do not animate. Only these move: the orange line under the nav (`.nav__line`) fills with the scroll and is full at the finish line; the nav is orange while an orange field is under it (the hero, and from the finish line on) and black between; each section heading (`data-m="head"`) wipes open left to right once as you arrive; the hero plays its name then the car render (`data-m="media"`), and the car drifts toward its nose (left) as you scroll; the contact field (`data-m="field"`) sweeps in at the finish. Cards (`data-m="card"`: the four STEM Racing parts, outreach events, team members) only fade in, no movement, one after another along their row. The reading sections (`data-type`: the STEM Racing, story and tiger bodies) type themselves letter by letter as you scroll, tied to the scroll both ways, with an orange run at the typing edge as the cursor; one cursor per section, paragraphs in turn. main.js splits each paragraph into `.ch` letters (aria-hidden, with a `.visually-hidden` copy of the text for screen readers) and moves `--lit`; colours are `--color-unlit` → `--color-field` → the paragraph ink. Paragraphs containing a link are left unsplit. GSAP 3 (core, ScrollTrigger, CustomEase) is vendored in `js/vendor/` and loaded before `js/main.js`; there is no npm step. Reveals use `--ease-out`, `--dur-reveal` and `--stagger` from `tokens.css` (main.js reads them), play once, and finish on their own; anything already above the view after a jump or reload is shown at once. Hidden states live only under `html.motion`, which the `<head>` script sets unless reduced motion is asked for and drops after 4s if main.js never takes over; with reduced motion nothing is hidden, but the line and nav state still work.
- **Loading screen:** opens on black with only the car's orange livery drawing itself, stripes and halo from tail to nose and then the wheel rings, exactly where the car sits in the hero film's first frame; the black then fades to show the car under its own lines, and the film starts. No logo, bar or panels, on purpose (the owner found those generic). The shapes are an SVG in `index.html` traced from `public/hero-poster.webp`, so retrace them if the hero film changes. Critical styles are in `index.html` too, so black shows before the CSS and script. `src/lib/loader.ts` plays it, lining the SVG up with the film and holding the film on its first frame (waits at most 2.5s for it); `src/lib/motion.ts` starts the header and headline as it clears. Plays on every load, including reloads, which start from the top of the page. Skipped for `#section` links, the back button and reduced motion.
- **Hero image:** `hero.image` (currently the livery render). If it is ever emptied, the hero falls back to the team group photo, which then is not repeated in the team section.
- **Images and text come from Sanity**, not the repo. Site-wide copy is the single `siteSettings` document ("Site Content"); team members and outreach events are their own document types. The build fails loudly if `siteSettings` or a required field is missing, rather than shipping a blank page. Changing which fields exist means editing `studio/schemaTypes/`, the GROQ and renderers in `build.mjs`, and the slot in the template together.
- **Adding content:** do it in the Studio, then rebuild (Run workflow in Actions, or the optional Sanity webhook sending a `sanity-publish` repository_dispatch).

## Content rules (from the owner's brief)

- The story, tiger, outreach, and team text is supplied verbatim by the owner. Do not reword it.
- Do not invent team members, awards, sponsors, results, statistics, or outreach accomplishments. Missing info uses clearly labeled placeholders ("Date to be added", "Coming soon").
- Do not clone Team Nova UK's site (the stated design inspiration). Take structural ideas only; no copied text, assets, or branding.

