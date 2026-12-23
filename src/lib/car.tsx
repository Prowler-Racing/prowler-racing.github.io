import { useEffect, useRef, useState, type CSSProperties } from 'react'

// The car is pre-rendered so its geometry never reaches the browser: see scripts/render-car.mjs.
const asset = (file: string) => `${import.meta.env.BASE_URL}car/${file}`

type Still = 'top' | 'front' | 'rear' | 'side'

export function CarStill({ view, label, className }: { view: Still; label: string; className?: string }) {
  return (
    <div className={className}>
      <img className="car-still" src={asset(`${view}.webp`)} alt={label} loading="lazy" decoding="async" draggable={false} />
    </div>
  )
}

// One full turn each. `speed` is degrees per second of video; `crop` ([x, y, width, height]) is where the video sits
// in the 1680 x 1200 frame it was rendered from. Both must match scripts/render-car.mjs.
const FRAME = { width: 1680, height: 1200 }
const ORBITS = {
  hero: { speed: 4, crop: [120, 120, 1440, 608] },
  bleed: { speed: -6, crop: [120, 408, 1440, 528] },
} as const

const VERT = `attribute vec2 p; varying vec2 uv;
void main() { uv = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`
// Each video frame holds the (premultiplied) colour in its top half and the transparency as grey in its bottom half.
const FRAG = `precision mediump float; varying vec2 uv; uniform sampler2D tex;
void main() {
  float a = clamp((texture2D(tex, vec2(uv.x, 0.5 + uv.y * 0.5)).g - 0.02) / 0.96, 0.0, 1.0);
  gl_FragColor = vec4(min(texture2D(tex, vec2(uv.x, uv.y * 0.5)).rgb, a), a);
}`

/** Returns a function that draws the video's current frame, or null without WebGL. */
function painter(canvas: HTMLCanvasElement, video: HTMLVideoElement) {
  const gl = canvas.getContext('webgl')
  if (!gl) return null
  const program = gl.createProgram()!
  for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.bindAttribLocation(program, 0, 'p')
  gl.linkProgram(program)
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  for (const [key, value] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
  ]) gl.texParameteri(gl.TEXTURE_2D, key, value)
  return () => {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
}

/** The car turning on the spot; drag to turn it by hand. With reduced motion it only moves when dragged. */
export function CarOrbit({ orbit, label, className }: { orbit: keyof typeof ORBITS; label: string; className?: string }) {
  const { speed, crop: [x, y, width, height] } = ORBITS[orbit]
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [live, setLive] = useState(false) // the canvas has a frame, so the poster can go

  useEffect(() => {
    const el = root.current!, cv = canvas.current!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const video = document.createElement('video')
    Object.assign(video, { muted: true, loop: true, playsInline: true, preload: 'auto', crossOrigin: 'anonymous' })

    let paint = painter(cv, video)
    if (!paint) return // the poster stays up
    let raf = 0, visible = false, drawn = -1
    let drag: { x: number; from: number } | null = null
    let target: number | null = null // where a drag wants the video, in seconds; unwrapped, so it can pass either end

    const play = () => { if (!still && visible) video.play().catch(() => {}) } // refused in low-power mode: stays still
    const frame = () => {
      raf = requestAnimationFrame(frame)
      if (video.readyState < 2 || video.seeking) return
      if (video.currentTime !== drawn) {
        paint?.()
        drawn = video.currentTime
        setLive(true)
      }
      if (target === null) return
      const turn = video.duration
      let gap = (target - drawn) % turn
      if (gap > turn / 2) gap -= turn
      if (gap < -turn / 2) gap += turn
      if (Math.abs(gap) > 0.06) video.currentTime = (drawn + gap * 0.5 + turn) % turn
      else if (!drag) { target = null; play() }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      cancelAnimationFrame(raf)
      if (visible) {
        if (!video.src) video.src = asset(`${orbit}.mp4`)
        raf = requestAnimationFrame(frame)
        if (!drag) play()
      } else video.pause()
    }, { rootMargin: '25%' })
    observer.observe(el)

    const down = (e: PointerEvent) => {
      if (e.button !== 0 || video.readyState < 1) return
      video.pause()
      drag = { x: e.clientX, from: video.currentTime }
      target = drag.from
      el.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => { if (drag) target = drag.from - ((e.clientX - drag.x) * 0.4) / speed }
    const up = () => { drag = null }
    const lost = (e: Event) => { e.preventDefault(); paint = null; setLive(false) }
    const restored = () => { paint = painter(cv, video); drawn = -1 }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    cv.addEventListener('webglcontextlost', lost)
    cv.addEventListener('webglcontextrestored', restored)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(raf)
      video.pause()
      video.removeAttribute('src')
      video.load()
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      cv.removeEventListener('webglcontextlost', lost)
      cv.removeEventListener('webglcontextrestored', restored)
    }
  }, [orbit, speed])

  const place: CSSProperties = {
    left: `${(x / FRAME.width) * 100}%`, top: `${(y / FRAME.height) * 100}%`,
    width: `${(width / FRAME.width) * 100}%`, height: `${(height / FRAME.height) * 100}%`,
  }
  return (
    <div ref={root} className={`orbit ${className ?? ''}`} role="img" aria-label={label}>
      <div className="orbit__frame">
        <img src={asset(`${orbit}-poster.webp`)} alt="" draggable={false} style={{ ...place, visibility: live ? 'hidden' : undefined }} loading={orbit === 'hero' ? 'eager' : 'lazy'} />
        <canvas ref={canvas} width={width} height={height} style={{ ...place, visibility: live ? undefined : 'hidden' }} />
      </div>
    </div>
  )
}
