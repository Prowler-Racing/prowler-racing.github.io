// Builds the site into _site/ from src/template.html and Sanity content.
// Usage: node scripts/build.mjs   (fails loudly if Sanity content is missing)
import {cpSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs'

const PROJECT = process.env.SANITY_PROJECT_ID || '4ste5ykk'
const DATASET = process.env.SANITY_DATASET || 'production'
const OUT = '_site'

const curly = (s) => s.replace(/(\w)'(\w)/g, '$1\u2019$2')
const esc = (s = '') => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

async function query(groq) {
  const url = `https://${PROJECT}.apicdn.sanity.io/v2025-01-01/data/query/${DATASET}?query=${encodeURIComponent(groq)}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Sanity query failed: ${res.status} ${await res.text()}`)
  return (await res.json()).result
}

// ---- GROQ ----
const IMG = `{alt,"url":asset->url,"width":asset->metadata.dimensions.width,"height":asset->metadata.dimensions.height}`
const SETTINGS = `*[_id=="siteSettings"][0]{
  site, nav, stem,
  hero{..., image${IMG}},
  story{..., image${IMG}},
  tiger{..., image${IMG}},
  outreach{..., upcomingImage${IMG}},
  socials, sponsors, contact, footer,
  team{..., groupPhoto${IMG}}
}`
const TEAM = `*[_type=="teamMember"]|order(order asc){name,role,description,portrait${IMG}}`
const EVENTS = `*[_type=="outreachEvent"]|order(date desc){title,date,description,photo${IMG}}`
const SPONSORS = `*[_type=="sponsor"]|order(order asc){name,url,tier,logo${IMG}}`

// ---- renderers ----
const img = (i, {w = 1200, cls = '', lazy = true, fallbackAlt = '', sizes = ''} = {}) => {
  if (!i?.url) return ''
  const dims = i.width && i.height ? ` width="${i.width}" height="${i.height}"` : ''
  const set = sizes ? ` srcset="${[640, 1024, 1600, 2400].filter((x) => !i.width || x <= i.width * 1.5).map((x) => `${i.url}?w=${x}&auto=format ${x}w`).join(', ')}" sizes="${sizes}"` : ''
  return `<img${cls ? ` class="${cls}"` : ''} src="${i.url}?w=${w}&auto=format"${set} alt="${esc(i.alt || fallbackAlt)}"${dims}${lazy ? ' loading="lazy"' : ' fetchpriority="high"'}>`
}

const spans = (children = [], defs = []) =>
  children.map((c) => {
    let t = curly(esc(c.text))
    for (const m of c.marks || []) {
      if (m === 'strong') t = `<strong>${t}</strong>`
      else if (m === 'em') t = `<em>${t}</em>`
      else {
        const d = defs.find((x) => x._key === m)
        if (d?.href) t = `<a href="${esc(d.href)}">${t}</a>`
      }
    }
    return t
  }).join('')

const paragraphs = (blocks = [], cls = 'lead') =>
  blocks.filter((b) => b._type === 'block').map((b) => `<p${cls ? ` class="${cls}"` : ''}>${spans(b.children, b.markDefs)}</p>`).join('\n      ')

const inline = (s) => curly(esc(s)).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')

const fmtDate = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', {year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC'})

function render(tpl, data) {
  const get = (path) => path.split('.').reduce((o, k) => o?.[k], data.settings)
  const special = {
    jsonld: () => JSON.stringify({'@context': 'https://schema.org', '@type': 'SportsTeam', name: get('site.name'), description: get('site.metaDescription'), sport: 'STEM Racing'}),
    // Hero falls back to the team group photo until a hero image is uploaded in the Studio.
    'hero.image': () => img(get('hero.image')?.url ? get('hero.image') : get('team.groupPhoto'), {w: 2400, lazy: false, sizes: '(min-width: 90rem) 1312px, 100vw'}),
    'stem.body': () => {
      if (!get('stem.body')?.length) throw new Error('Missing content for "stem.body" in Site Content')
      return paragraphs(get('stem.body'), '')
    },
    'stem.parts': () => {
      const parts = get('stem.parts') || []
      if (!parts.length) throw new Error('Missing content for "stem.parts" in Site Content')
      return parts.map((x, n) => `      <li class="part" data-m="card">
        <span class="part__num">${String(n + 1).padStart(2, '0')}</span>
        <h3>${esc(x.title)}</h3>
        <p>${inline(x.text)}</p>
      </li>`).join('\n')
    },
    'story.body': () => paragraphs(get('story.body'), ''),
    'story.image': () => img(get('story.image'), {w: 800}),
    'tiger.body': () => paragraphs(get('tiger.body'), ''),
    'tiger.image': () => img(get('tiger.image'), {w: 1400, sizes: '(min-width: 90rem) 1312px, 100vw'}),
    'tiger.credit': () => (get('tiger.credit') ? `<figcaption class="caption">${esc(get('tiger.credit'))}</figcaption>` : ''),
    events: () =>
      data.events.map((e) => `      <li class="frame" data-m="card">
        <figure class="frame__pic" data-slot="event">${img(e.photo, {w: 800, fallbackAlt: e.title})}${e.date ? `<time class="imprint" datetime="${esc(e.date)}" data-keep>${esc(e.date)}</time>` : ''}</figure>
        <h3>${esc(e.title)}</h3>
        ${e.date ? `<time class="frame__date" datetime="${esc(e.date)}">${fmtDate(e.date)}</time>` : '<time class="frame__date">Date to be added</time>'}
        <p>${inline(e.description)}</p>
      </li>`).join('\n'),
    upcoming: () => {
      const o = get('outreach')
      if (!o?.showUpcoming) return ''
      return `      <li class="frame frame--next" data-m="card">
        <figure class="frame__pic frame__pic--next">${img(o.upcomingImage, {w: 800})}</figure>
        <h3>${esc(o.upcomingTitle)}</h3>
        <time class="frame__date">${esc(o.upcomingDate)}</time>
        <p>${esc(o.upcomingText)}</p>
      </li>`
    },
    'socials.links': () =>
      (get('socials.links') || []).map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a></li>`).join(''),
    'team.photo': () => {
      // Shown here only when the hero has its own image; otherwise the hero already carries it.
      const p = get('team.groupPhoto')
      return p?.url && get('hero.image')?.url ? `<figure class="photo team__photo" data-slot="team">${img(p, {w: 1800})}</figure>` : ''
    },
    roster: () =>
      data.team.map((p) => `      <li class="member" data-m="card">
        <figure class="photo member__portrait" data-slot="portrait">${img(p.portrait, {w: 700, fallbackAlt: p.name})}</figure>
        <h3>${esc(p.name)}</h3>
        <p class="member__role">${esc(p.role)}</p>
        <p class="member__note">${inline(p.description)}</p>
      </li>`).join('\n'),
    sponsors: () =>
      data.sponsors.length
        ? `    <ul class="sponsor-list">\n${data.sponsors.map((s) => `      <li><a class="sponsor" href="${esc(s.url)}" target="_blank" rel="noopener">
        ${img(s.logo, {w: 400, cls: 'sponsor__logo', fallbackAlt: s.name})}
      </a></li>`).join('\n')}\n    </ul>`
        : `    <p class="pending">Coming soon</p>`,
    'contact.links': () => {
      const c = get('contact') || {}
      const lines = []
      if (c.email) lines.push(`<div><dt>Email</dt><dd><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></dd></div>`)
      if (c.instagramUrl) lines.push(`<div><dt>Instagram</dt><dd><a href="${esc(c.instagramUrl)}" target="_blank" rel="noopener">${esc(c.instagramHandle || c.instagramUrl)}</a></dd></div>`)
      return lines.length ? `<dl class="reach">${lines.join('')}</dl>` : ''
    },
  }
  return tpl
    .replace(/\{\{@([\w.]+)\}\}/g, (_, k) => {
      if (!special[k]) throw new Error(`Template slot {{@${k}}} has no renderer`)
      return special[k]()
    })
    .replace(/\{\{([\w.]+)\}\}/g, (_, k) => {
      if (k === 'year') return String(new Date().getFullYear())
      const v = get(k)
      if (k === 'nav.sponsors' && (v == null || v === '')) return 'Sponsors' // default for optional sponsors nav
      if (k === 'sponsors.heading' && (v == null || v === '')) return 'Our Sponsors' // default for sponsors heading
      if (v == null || v === '') throw new Error(`Missing content for "${k}" in Site Content`)
      return esc(v)
    })
}

const [settings, team, events, sponsors] = await Promise.all([query(SETTINGS), query(TEAM), query(EVENTS), query(SPONSORS)])
if (!settings) throw new Error('No siteSettings document found in Sanity (is it published?)')

rmSync(OUT, {recursive: true, force: true})
mkdirSync(OUT)
for (const d of ['css', 'js', 'assets']) cpSync(d, `${OUT}/${d}`, {recursive: true})
writeFileSync(`${OUT}/index.html`, render(readFileSync('src/template.html', 'utf8'), {settings, team, events, sponsors}))
writeFileSync(`${OUT}/.nojekyll`, '')
console.log(`Built ${OUT}/ — ${team.length} team members, ${events.length} events, ${sponsors.length} sponsors`)
