# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Marketing site for Prowler Racing, a student STEM racing team. All page content lives in Sanity (project `4ste5ykk`, dataset `production`, Studio in `studio/`). `src/template.html` holds only markup and `{{slots}}`; `scripts/build.mjs` fetches content and writes the finished site to `_site/`. `css/` and `js/` are static. There is no linter or test suite.

## Commands

- Preview: `node scripts/build.mjs && python3 -m http.server 8000 -d _site`, then open http://localhost:8000 (content comes from live Sanity, published documents only)
- Studio: `cd studio && npm run dev`; after schema changes run `npx sanity schema deploy`, and `npx sanity deploy` to publish the hosted Studio
- Deploy: push to `main`. `.github/workflows/pages.yml` runs `scripts/build.mjs` and publishes `_site/` to GitHub Pages. New top-level static folders must be added to the copy list in `build.mjs`.
- Target URL is `https://prowler-racing.github.io/`, which requires the repo to be named `prowler-racing.github.io` in the `prowler-racing` org. Keep all asset and link paths relative so it also works under a sub-path.

## Architecture

- **Single page, nine sections** in `src/template.html`, in order: hero (`#home`), stem (`#stem`, what STEM Racing is), story (`#story`), tiger (`#tiger`), outreach (`#outreach`), socials (`#socials`), team (`#team`), sponsors (`#sponsors`), contact (`#contact`). The nav links map to these ids. `js/main.js` has a `map` object that makes the nav highlight "Our Story" while the stem or tiger section is in view; update it if section ids change.
- **CSS is three files.** `css/tokens.css` holds every colour, font, space, size and motion token; `css/base.css` the element defaults; `css/styles.css` the page, opening with a Hallmark stamp comment (custom direction after the whenshot page, redesigned 2026-12). No colour or `font-family` literal goes outside `tokens.css`. Edit components in place; do not append override layers.
- **Palette** is black and orange, after the car livery: a black ground (`--color-paper`) with warm-white text, and the team orange `#FF8500` as `--color-field`, which fills the nav, the hero and the contact close (black text on it). On black, orange appears only on small things: member roles, the date imprints on outreach photos, hovers and focus. Purple and red were dropped at the owner's request. The logo PNG keeps its own colours.
- **Type:** Spline Sans Mono 600 for headings and the wordmark, Onest 400/600 for body (both Google Fonts). Labels are Onest, sentence case, never tracked capitals. No eyebrow/kicker lines above headings (the `kicker` fields stay in Sanity but are not rendered).
- **Motion** (after teamvelox.net's feel) is two kinds. *Triggered*: blocks with `data-reveal` rise and fade once via IntersectionObserver and then play through on their own; `main.js` splits the `h1`/`h2` inside them into `.w` word spans that come in one by one from a blur. All of it uses the no-bounce spring `--ease-spring` and the `--dur-reveal`/`--dur-word`/`--stagger-*` tokens. *Scroll-linked*: the hero render zooms out from 1.12 as you scroll through the first screen, and the tiger and team photos drift as they cross the viewport (CSS `animation-timeline`, inside `@supports`, so browsers without it show the photos still). The nav still turns from orange to black on scroll. `prefers-reduced-motion` disables all of it. The hidden state is scoped under `html.js` (set by an inline script in `<head>`), so content stays visible without JS.
- **Hero image:** `hero.image` (currently the livery render). If it is ever emptied, the hero falls back to the team group photo, which then is not repeated in the team section.
- **Images and text come from Sanity**, not the repo. Site-wide copy is the single `siteSettings` document ("Site Content"); team members and outreach events are their own document types. The build fails loudly if `siteSettings` or a required field is missing, rather than shipping a blank page. Changing which fields exist means editing `studio/schemaTypes/`, the GROQ and renderers in `build.mjs`, and the slot in the template together.
- **Adding content:** do it in the Studio, then rebuild (Run workflow in Actions, or the optional Sanity webhook sending a `sanity-publish` repository_dispatch).

## Content rules (from the owner's brief)

- The story, tiger, outreach, and team text is supplied verbatim by the owner. Do not reword it.
- Do not invent team members, awards, sponsors, results, statistics, or outreach accomplishments. Missing info uses clearly labeled placeholders ("Date to be added", "Coming soon").
- Do not clone Team Nova UK's site (the stated design inspiration). Take structural ideas only; no copied text, assets, or branding.

