import { Suspense, useMemo, type MutableRefObject, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer, PerspectiveCamera, useGLTF, View } from '@react-three/drei'
import { useRef } from 'react'
import * as THREE from 'three'

export const MODEL = `${import.meta.env.BASE_URL}car.glb`
useGLTF.preload(MODEL)

// Which end of the car is the nose along its length axis: flip to -1 if "front" shows the rear.
const NOSE = -1

// Livery by part name (the CAD export carries only flat greys). Colours come from the CSS tokens so the
// stylesheet stays the single source; the browser converts oklch() to sRGB for three.js.
function token(name: string): THREE.Color {
  const css = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = css
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace)
}
let _paint: Record<'body' | 'wheel' | 'frame' | 'metal', THREE.MeshStandardMaterial> | null = null
function getPaint() {
  return (_paint ??= {
    body: new THREE.MeshStandardMaterial({ color: token('--color-accent'), roughness: 0.32, metalness: 0.15 }),
    wheel: new THREE.MeshStandardMaterial({ color: token('--color-ink'), roughness: 0.85, metalness: 0 }),
    frame: new THREE.MeshStandardMaterial({ color: token('--color-ink-2'), roughness: 0.45, metalness: 0.5 }),
    metal: new THREE.MeshStandardMaterial({ color: token('--color-paper-3'), roughness: 0.3, metalness: 0.9 }),
  })
}
function livery(root: THREE.Object3D) {
  const paint = getPaint()
  root.traverse(o => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    let names = ''
    for (let n: THREE.Object3D | null = o; n; n = n.parent) names += ' ' + n.name
    if (/wheel/i.test(names)) mesh.material = paint.wheel
    else if (/body|nose/i.test(names)) mesh.material = paint.body
    else if (/halo|support|tether/i.test(names)) mesh.material = paint.frame
    else if (/canister|bearing|bushing|axle/i.test(names)) mesh.material = paint.metal
  })
}

export interface CarInfo { group: THREE.Group; length: number; height: number; width: number }

/** One shared geometry, a cheap clone per view. The CAD export's axes are unknown, so orient by dimensions:
 *  longest = length (-> X), shortest = height (-> Y), middle = width (-> Z). Flip UP / NOSE if a view shows it upside down or backwards. */
const UP = 1
export function useCar(): CarInfo {
  const { scene } = useGLTF(MODEL)
  return useMemo(() => {
    const obj = scene.clone(true)
    livery(obj)
    const box = new THREE.Box3().setFromObject(obj)
    const size = box.getSize(new THREE.Vector3())
    obj.position.sub(box.getCenter(new THREE.Vector3()))
    const dims = [size.x, size.y, size.z]
    const order = [0, 1, 2].sort((a, b) => dims[b] - dims[a]) // longest, middle, shortest
    const [iL, iW, iH] = order
    const axis = (i: number, s = 1) => new THREE.Vector3(i === 0 ? s : 0, i === 1 ? s : 0, i === 2 ? s : 0)
    const rx = axis(iL), ry = axis(iH, UP), rz = axis(iW)
    if (rx.clone().cross(ry).dot(rz) < 0) rz.negate() // keep a proper rotation
    const m = new THREE.Matrix4().makeBasis(rx, ry, rz).transpose() // rows = local axes -> world X, Y, Z
    const group = new THREE.Group()
    group.add(obj)
    group.setRotationFromMatrix(m)
    return { group, length: dims[iL], height: dims[iH], width: dims[iW] }
  }, [scene])
}

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

function Lights() {
  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 6, 3]} intensity={1.6} />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 5, -2]} scale={[12, 4, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.4} position={[-6, 1, 2]} scale={[6, 3, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.4} position={[6, 1, 2]} scale={[6, 3, 1]} rotation-y={-Math.PI / 2} />
      </Environment>
    </>
  )
}

type Still = 'top' | 'front' | 'rear' | 'side'

function StillScene({ view }: { view: Still }) {
  const car = useCar()
  const cam = useRef<THREE.PerspectiveCamera>(null)
  useFrame(({ size }) => {
    const c = cam.current
    if (!c) return
    const aspect = size.width / size.height
    const t = Math.tan(THREE.MathUtils.degToRad(c.fov) / 2)
    const [h, v, depth] =
      view === 'top' ? [car.length, car.width, car.height]
      : view === 'side' ? [car.length, car.height, car.width]
      : [car.width, car.height, car.length]
    const d = Math.max(h / 2 / (t * aspect), v / 2 / t) * 1.1 + depth / 2
    if (view === 'top') { c.up.set(0, 0, -1); c.position.set(0, d, 0) }
    else if (view === 'side') { c.up.set(0, 1, 0); c.position.set(0, 0, d) }
    else { c.up.set(0, 1, 0); c.position.set((view === 'rear' ? -NOSE : NOSE) * d, 0, 0) }
    c.lookAt(0, 0, 0)
  })
  return (
    <>
      <PerspectiveCamera ref={cam} makeDefault fov={28} near={0.01} far={1000} />
      <Lights />
      <primitive object={car.group} />
    </>
  )
}

export function CarStill({ view, label, className }: { view: Still; label: string; className?: string }) {
  return (
    <div className={className} role="img" aria-label={label}>
      <View style={{ width: '100%', height: '100%' }}>
        <Suspense fallback={null}><StillScene view={view} /></Suspense>
      </View>
    </div>
  )
}

/** Orbiting camera. `spin` adds degrees (eased); `drag` is yaw from the pointer; `lift` shifts the car up on screen. */
function OrbitScene({ spin, drag, elevation, lift, speed }: { spin: MutableRefObject<number>; drag: MutableRefObject<number>; elevation: number; lift: number; speed: number }) {
  const car = useCar()
  const cam = useRef<THREE.PerspectiveCamera>(null)
  const state = useRef({ spin: 0, drag: 0 })
  const still = useMemo(reduced, [])
  const radius = Math.hypot(car.length, car.height, car.width) / 2
  useFrame(({ clock, size }, dt) => {
    const c = cam.current
    if (!c) return
    const s = state.current
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 1.8)
    s.spin += (spin.current - s.spin) * k
    s.drag += (drag.current - s.drag) * (1 - Math.exp(-Math.min(dt, 0.05) * 8))
    const auto = still ? 0 : clock.elapsedTime * speed
    const az = THREE.MathUtils.degToRad(-35 + auto + s.spin + s.drag)
    const el = THREE.MathUtils.degToRad(elevation)
    const t = Math.tan(THREE.MathUtils.degToRad(c.fov) / 2)
    const fit = Math.min(1, (size.width / size.height) / 1.4)
    const d = (radius / t) * 0.85 / fit
    c.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d)
    c.lookAt(0, -lift * radius, 0)
  })
  return (
    <>
      <PerspectiveCamera ref={cam} makeDefault fov={30} near={0.01} far={1000} />
      <Lights />
      <primitive object={car.group} />
    </>
  )
}

export function CarOrbit(props: { spin: MutableRefObject<number>; drag: MutableRefObject<number>; elevation?: number; lift?: number; speed?: number; className?: string; label: string; children?: ReactNode }) {
  const { spin, drag, elevation = 14, lift = 0, speed = 4, className, label } = props
  return (
    <div className={className} role="img" aria-label={label}>
      <View style={{ position: 'absolute', inset: 0 }}>
        <Suspense fallback={null}><OrbitScene spin={spin} drag={drag} elevation={elevation} lift={lift} speed={speed} /></Suspense>
      </View>
      {props.children}
    </div>
  )
}
