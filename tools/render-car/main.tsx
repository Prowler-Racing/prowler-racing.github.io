// The real 3D scene. It only ever runs locally, driven by scripts/render-car.mjs; the site ships its output, never the model.
import { Suspense, useEffect, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, useThree } from '@react-three/fiber'
import { Environment, Lightformer, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import '../../src/tokens.css'

const MODEL = '/__model.glb'

// Which end of the car is the nose along its length axis: flip to -1 if "front" shows the rear.
const NOSE = -1
const UP = 1

/** `crop` is a fraction of the full frame: [x, y, width, height]. */
export type Shot = { width: number; height: number; crop?: [number, number, number, number] } & (
  | { kind: 'orbit'; azimuth: number; elevation: number; lift: number }
  | { kind: 'still'; view: 'top' | 'front' | 'rear' | 'side' }
)

// Livery by part name (the CAD export carries only flat greys). Colours come from the site's CSS tokens.
function token(name: string): THREE.Color {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace)
}
function livery(root: THREE.Object3D) {
  const body = new THREE.MeshStandardMaterial({ color: token('--color-accent'), roughness: 0.32, metalness: 0.15 })
  const wheel = new THREE.MeshStandardMaterial({ color: token('--color-ink'), roughness: 0.85, metalness: 0 })
  const frame = new THREE.MeshStandardMaterial({ color: token('--color-ink-2'), roughness: 0.45, metalness: 0.5 })
  const metal = new THREE.MeshStandardMaterial({ color: token('--color-paper-3'), roughness: 0.3, metalness: 0.9 })
  root.traverse(o => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    let names = ''
    for (let n: THREE.Object3D | null = o; n; n = n.parent) names += ' ' + n.name
    if (/wheel/i.test(names)) mesh.material = wheel
    else if (/body|nose/i.test(names)) mesh.material = body
    else if (/halo|support|tether/i.test(names)) mesh.material = frame
    else if (/canister|bearing|bushing|axle/i.test(names)) mesh.material = metal
  })
}

/** The CAD export's axes are unknown, so orient by dimensions: longest = length (-> X), shortest = height (-> Y),
 *  middle = width (-> Z). Flip UP / NOSE if a view shows it upside down or backwards. */
function orient(obj: THREE.Object3D) {
  const box = new THREE.Box3().setFromObject(obj)
  const size = box.getSize(new THREE.Vector3())
  obj.position.sub(box.getCenter(new THREE.Vector3()))
  const dims = size.toArray()
  const [iL, iW, iH] = [0, 1, 2].sort((a, b) => dims[b] - dims[a])
  const axis = (i: number, s = 1) => new THREE.Vector3().setComponent(i, s)
  const rx = axis(iL), ry = axis(iH, UP), rz = axis(iW)
  if (rx.clone().cross(ry).dot(rz) < 0) rz.negate() // keep a proper rotation
  const group = new THREE.Group()
  group.add(obj)
  group.setRotationFromMatrix(new THREE.Matrix4().makeBasis(rx, ry, rz).transpose())
  return { group, length: dims[iL], height: dims[iH], width: dims[iW] }
}

function aim(c: THREE.PerspectiveCamera, car: ReturnType<typeof orient>, shot: Shot) {
  const aspect = shot.width / shot.height
  c.up.set(0, 1, 0)
  if (shot.kind === 'orbit') {
    c.fov = 30
    const radius = Math.hypot(car.length, car.height, car.width) / 2
    const d = (radius / Math.tan(THREE.MathUtils.degToRad(c.fov) / 2)) * 0.85
    const az = THREE.MathUtils.degToRad(shot.azimuth), el = THREE.MathUtils.degToRad(shot.elevation)
    c.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d)
    c.lookAt(0, -shot.lift * radius, 0)
  } else {
    c.fov = 28
    const { view } = shot
    const t = Math.tan(THREE.MathUtils.degToRad(c.fov) / 2)
    const [h, v, depth] =
      view === 'top' ? [car.length, car.width, car.height]
      : view === 'side' ? [car.length, car.height, car.width]
      : [car.width, car.height, car.length]
    const d = Math.max(h / 2 / (t * aspect), v / 2 / t) * 1.1 + depth / 2
    if (view === 'top') { c.up.set(0, 0, -1); c.position.set(0, d, 0) }
    else if (view === 'side') c.position.set(0, 0, d)
    else c.position.set((view === 'rear' ? -NOSE : NOSE) * d, 0, 0)
    c.lookAt(0, 0, 0)
  }
  const [x, y, w, h] = shot.crop ?? [0, 0, 1, 1]
  c.aspect = aspect
  c.setViewOffset(shot.width, shot.height, x * shot.width, y * shot.height, w * shot.width, h * shot.height)
  c.updateProjectionMatrix()
}

function Scene() {
  const { scene: model } = useGLTF(MODEL)
  const { gl, scene } = useThree()
  const car = useMemo(() => { livery(model); return orient(model) }, [model])
  useEffect(() => {
    const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 1000)
    /** Draws a shot and POSTs its raw premultiplied RGBA (bottom row first). */
    Object.assign(window, {
      shoot: async (shot: Shot) => {
        const [, , w, h] = shot.crop ?? [0, 0, 1, 1]
        const W = Math.round(w * shot.width), H = Math.round(h * shot.height)
        const ctx = gl.getContext()
        gl.setPixelRatio(1)
        if (ctx.drawingBufferWidth !== W || ctx.drawingBufferHeight !== H) gl.setSize(W, H, false)
        aim(cam, car, shot)
        gl.setClearColor(0, 0)
        gl.render(scene, cam)
        const px = new Uint8Array(W * H * 4)
        ctx.readPixels(0, 0, W, H, ctx.RGBA, ctx.UNSIGNED_BYTE, px)
        await fetch('/__frame', { method: 'POST', body: px })
        return [W, H]
      },
    })
  }, [gl, scene, car])
  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 6, 3]} intensity={1.6} />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 5, -2]} scale={[12, 4, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.4} position={[-6, 1, 2]} scale={[6, 3, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.4} position={[6, 1, 2]} scale={[6, 3, 1]} rotation-y={-Math.PI / 2} />
      </Environment>
      <primitive object={car.group} />
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <Canvas style={{ width: 640, height: 360 }} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }} frameloop="demand">
    <Suspense fallback={null}><Scene /></Suspense>
  </Canvas>,
)
