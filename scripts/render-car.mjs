// Renders the car's 3D model to the videos and images the site uses, in public/car/.
//   node scripts/render-car.mjs /path/outside/the/repo/car.glb
// The model itself must never be committed or published. Needs ffmpeg, and Playwright with Chromium.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createReadStream, existsSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { createServer } from 'vite'

const model = process.argv[2] && resolve(process.argv[2])
if (!model || !existsSync(model)) {
  console.error('Usage: node scripts/render-car.mjs /path/to/car.glb')
  process.exit(1)
}
const root = resolve(import.meta.dirname, '..')
const out = resolve(root, 'public/car')
mkdirSync(out, { recursive: true })
const { chromium } = createRequire(import.meta.url)('playwright')

const FPS = 20
const WORKERS = 4
const FRAME = { width: 1680, height: 1200 } // 7:5, the shape the car views are fitted to
// `crop` ([x, y, width, height] in pixels) trims the empty part of the frame, and has to hold the car at every angle.
// Keep crop and speed in step with ORBITS in src/lib/car.tsx.
const ORBITS = [
  { name: 'hero', speed: 4, elevation: 12, lift: 0.38, crop: [120, 120, 1440, 608] },
  { name: 'bleed', speed: -6, elevation: 8, lift: 0, crop: [120, 408, 1440, 528] },
]
const STILLS = [
  { view: 'top', width: 2400, height: 1350 },
  { view: 'front', width: 1200, height: 900 },
  { view: 'side', width: 1200, height: 900 },
  { view: 'rear', width: 1200, height: 900 },
]

const frames = new Map() // page id -> latest frame
const server = await createServer({
  root,
  logLevel: 'warn',
  server: { port: 0, host: '127.0.0.1' },
  plugins: [{
    name: 'render-car',
    configureServer(s) {
      s.middlewares.use('/__model.glb', (_req, res) => createReadStream(model).pipe(res))
      s.middlewares.use('/__frame', async (req, res) => {
        const chunks = []
        for await (const c of req) chunks.push(c)
        frames.set(new URL(req.headers.referer).searchParams.get('id'), Buffer.concat(chunks))
        res.end()
      })
    },
  }],
})
await server.listen()
const base = `http://127.0.0.1:${server.httpServer.address().port}/tools/render-car/index.html`

const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] })
const pages = await Promise.all(Array.from({ length: WORKERS }, async (_, id) => {
  const page = await browser.newPage()
  page.on('pageerror', e => console.error(e))
  await page.goto(`${base}?id=${id}`)
  await page.waitForFunction(() => 'shoot' in window, null, { timeout: 180_000 })
  await page.waitForTimeout(3000) // the lighting environment settles
  return { id: String(id), page }
}))

async function shoot({ id, page }, shot) {
  const [w, h] = await page.evaluate(s => window.shoot(s), shot)
  return { w, h, data: frames.get(id) }
}

function ffmpeg(args) {
  const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: ['pipe', 'inherit', 'inherit'] })
  const done = once(p, 'close').then(([code]) => { if (code) throw new Error(`ffmpeg exited with ${code}`) })
  return { write: async b => { if (!p.stdin.write(b)) await once(p.stdin, 'drain') }, end: () => { p.stdin.end(); return done } }
}
const raw = (w, h) => ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`]

// The canvas holds premultiplied colour, bottom row first.
async function image(name, { w, h, data }) {
  const f = ffmpeg([...raw(w, h), '-i', '-', '-vf', 'vflip,format=gbrap,unpremultiply=inplace=1,format=rgba', '-frames:v', '1', '-c:v', 'libwebp', '-quality', '88', resolve(out, `${name}.webp`)])
  await f.write(data)
  await f.end()
}

for (const { view, width, height } of STILLS) await image(view, await shoot(pages[0], { kind: 'still', view, width, height }))

const orbits = ORBITS.map(o => ({ ...o, frames: Math.round(360 / Math.abs(o.speed) * FPS) }))
const shotOf = ({ elevation, lift, speed, crop: [x, y, w, h] }, i) => ({
  ...FRAME, kind: 'orbit', elevation, lift, azimuth: -35 + (i / FPS) * speed,
  crop: [x / FRAME.width, y / FRAME.height, w / FRAME.width, h / FRAME.height],
})
for (const o of orbits) await image(`${o.name}-poster`, await shoot(pages[0], shotOf(o, 0)))
console.log('stills done')

// Video has no portable transparency, so each frame carries the colour on top and its alpha as grey underneath.
for (const o of orbits) {
  const f = ffmpeg([
    ...raw(o.crop[2], o.crop[3]), '-r', String(FPS), '-i', '-',
    '-filter_complex', '[0]vflip,split[c][m];[c]format=rgb24[c];[m]alphaextract,format=rgb24[a];[c][a]vstack,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-g', '20', // short GOP: dragging seeks to any frame
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-movflags', '+faststart', '-an', resolve(out, `${o.name}.mp4`),
  ])
  for (let i = 0; i < o.frames; i += WORKERS) {
    const batch = await Promise.all(pages.slice(0, o.frames - i).map((p, k) => shoot(p, shotOf(o, i + k))))
    for (const { data } of batch) await f.write(data)
    if (i % 200 === 0) console.log(o.name, i, '/', o.frames)
  }
  await f.end()
}
await browser.close()
await server.close()
