// The real 3D scene. It only ever runs locally, driven by scripts/render-car.mjs; the site ships its output, never the model.
import { Suspense, useEffect, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, useThree } from '@react-three/fiber'
import { Environment, Lightformer, useGLTF } from '@react-three/drei'
import * as THREE from 'three'

const MODEL = '/__model.glb'

// Which end of the car is the nose along its length axis: flip to -1 if "front" shows the rear.
const NOSE = -1
const UP = 1

/** `crop` is a fraction of the full frame: [x, y, width, height]. */
export type Shot = { width: number; height: number; crop?: [number, number, number, number] } & (
  | { kind: 'orbit'; azimuth: number; elevation: number; lift: number }
  | { kind: 'still'; view: 'top' | 'iso-front' | 'iso-rear' }
)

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

/** True isometric: parallel projection from 45 degrees round and atan(1/√2) up, fitted to the car's bounding box. */
function isometric(car: ReturnType<typeof orient>, end: number, aspect: number) {
  const c = new THREE.OrthographicCamera()
  const reach = Math.hypot(car.length, car.height, car.width)
  c.position.set(end, Math.SQRT1_2, 1).normalize().multiplyScalar(reach * 2)
  c.lookAt(0, 0, 0)
  c.updateMatrixWorld()
  let h = 0, v = 0
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const p = new THREE.Vector3(x * car.length, y * car.height, z * car.width).multiplyScalar(0.5).applyMatrix4(c.matrixWorldInverse)
    h = Math.max(h, Math.abs(p.x))
    v = Math.max(v, Math.abs(p.y))
  }
  const half = Math.max(v, h / aspect) * 1.05
  Object.assign(c, { left: -half * aspect, right: half * aspect, top: half, bottom: -half, near: reach * 0.1, far: reach * 4 })
  c.updateProjectionMatrix()
  return c
}

/** Points `c` at the car for this shot and returns the camera to draw with. */
function aim(c: THREE.PerspectiveCamera, car: ReturnType<typeof orient>, shot: Shot): THREE.Camera {
  const aspect = shot.width / shot.height
  if (shot.kind === 'still' && shot.view !== 'top') return isometric(car, shot.view === 'iso-front' ? NOSE : -NOSE, aspect)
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
    const t = Math.tan(THREE.MathUtils.degToRad(c.fov) / 2)
    const d = Math.max(car.length / 2 / (t * aspect), car.width / 2 / t) * 1.1 + car.height / 2
    c.up.set(0, 0, -1)
    c.position.set(0, d, 0)
    c.lookAt(0, 0, 0)
  }
  const [x, y, w, h] = shot.crop ?? [0, 0, 1, 1]
  c.aspect = aspect
  c.setViewOffset(shot.width, shot.height, x * shot.width, y * shot.height, w * shot.width, h * shot.height)
  c.updateProjectionMatrix()
  return c
}

function Scene() {
  const { scene: model } = useGLTF(MODEL)
  const { gl, scene } = useThree()
  const car = useMemo(() => orient(model), [model])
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
        const view = aim(cam, car, shot)
        gl.setClearColor(0, 0)
        gl.render(scene, view)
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
