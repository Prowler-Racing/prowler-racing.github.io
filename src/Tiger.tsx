import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { span } from './scroll';
import { TRACK, useGround } from './Forest';

export const TIGER_URL = `${import.meta.env.BASE_URL}models/tiger.glb`;

/*
 * The story: the tiger is already mid sprint, running laps of the clearing in the pine forest (see Forest.tsx). The
 * camera circles all the way round it, zooming out, ends side on and stops, and the tiger runs off the screen. Then the
 * page scrolls on.
 * Everything follows the scroll, both ways: a still page means a still tiger, and scrolling up rewinds it.
 * The model's Run clip gallops in place, so the travel is added here.
 * Rig facts (from the GLB): the tiger faces -x in model space, y is up, z is its side-to-side axis.
 */

// ---- Tunables ----
const SIZE = 4;              // the tiger is scaled so its longest side is this many units
const RUN_SPEED = 740;       // model units per second of gallop: the speed the Run clip's paws push back, so they don't slide
const GALLOP = 6;            // seconds of gallop across the whole scroll: how much it runs for a given scroll
const WEAVE = 0.12;          // radians the sprint swings either side of the lap (straightens out for the side view)
const WEAVE_RATE = 0.9;      // weave cycles' pace (radians per second of gallop)
const LEAN = 0.1;            // radians it leans in toward the middle as it rounds the curve
const LAP_START = 0;         // where on the lap it is at the top of the page (radians round the clearing)
const CAM_CLEAR = 0.45;      // the camera never dips lower than this above the forest floor

// The camera flies like an FPV drone: a wide lens close in, carried on a spring so it has momentum, banking into its
// turns, and buzzing slightly while the page scrolls (none when it stops).
const FOV = 78;              // vertical degrees: FPV-wide
const SPRING = 4.5;          // how stiffly the camera follows its path (per second); lower floats more
const BANK = 0.4;            // most it rolls into a turn (radians)
const BANK_GAIN = 0.35;      // roll per radian-per-second of turning
const TILT = 0.12;           // radians it pitches nose-down, as a drone flying forward does
const BUZZ = 0.012;          // vibration at full scroll speed (radians)

// The camera: angle away from straight ahead of the tiger (radians), distance from its middle, height above it.
// Positive angles are toward the middle of the clearing, so the side view looks outward at the wall of trees.
const START = { ang: 0.6, dist: 3.2, height: 0.4 };          // front three-quarter, close
const END = { ang: 2 * Math.PI + Math.PI / 2, dist: 5.4, height: 0.35 }; // one full lap later: side on, pulled back
const RISE = 1.0;            // extra height at the middle of the lap, to see over its back

// Scroll phases (0..1 of the intro)
const ORBIT = [0, 0.72] as const;     // the lap round the tiger
const SIDE = [0.58, 0.72] as const;   // the end of the lap: the run straightens out for the side view
const BRAKE = [0.66, 0.9] as const;  // the camera brakes gradually from the tiger's speed to a slow drift; the tiger runs off
const DRIFT = 0.12;                   // the share of the tiger's speed the camera keeps after braking
const FLARE = 0.16;                   // radians the camera pitches nose-up at the hardest point of the brake

const v = () => new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt);
const lerp = THREE.MathUtils.lerp;

/** Angle round the clearing (anticlockwise seen from above) that the sprint has reached by scroll position p, at
 *  `speed` scene units per second of gallop. A function of p alone, so the same scroll always gives the same place. */
const lapAngle = (p: number, speed: number) => LAP_START + (GALLOP * p * speed) / TRACK;
/** The point on the lap at angle th, pushed out from the middle by r. */
const onLap = (th: number, r: number, out: THREE.Vector3) => out.set(Math.cos(th) * (TRACK + r), 0, Math.sin(th) * (TRACK + r));
/** Direction of travel at angle th: the lap's tangent. */
const tangent = (th: number, out: THREE.Vector3) => out.set(-Math.sin(th), 0, Math.cos(th));
/** Heading (rotation about y) that turns the model's nose, -x, to face along the lap at angle th. */
const heading = (th: number) => Math.PI / 2 - th;

/** The scroll position the camera is keeping up with. It matches p until the brake, then its rate eases down
 *  (smoothstep) to DRIFT of p's, so the camera slows the way a drone does instead of stopping dead. */
function braked(p: number) {
  const [a, b] = BRAKE, len = b - a, u = THREE.MathUtils.clamp((p - a) / len, 0, 1);
  // p minus the integral of (1 - DRIFT) * smoothstep from a to p
  const lost = len * (u ** 3 - u ** 4 / 2) + Math.max(0, p - b);
  return p - (1 - DRIFT) * lost;
}
/** 0..1, highest at the hardest point of the brake (the rate of slowing). */
const braking = (p: number) => { const u = THREE.MathUtils.clamp((p - BRAKE[0]) / (BRAKE[1] - BRAKE[0]), 0, 1); return 4 * u * (1 - u); };

/** The tiger plus the scroll-driven camera. */
export function Tiger({ progress }: { progress: MutableRefObject<number> }) {
  const { scene, animations } = useGLTF(TIGER_URL, false, true); // true: meshopt decoder
  const { actions, mixer } = useAnimations(animations, scene);
  const groundAt = useGround();
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera;
  const aspect = useThree(s => s.size.width / s.size.height);
  const body = useRef<THREE.Group>(null);
  const state = useRef({
    p: progress.current, shake: 0, yaw: null as number | null, roll: 0,
    cam: null as number[] | null, camVel: [0, 0, 0],             // the orbit's angle, distance and height, and their speeds
  });
  useEffect(() => { camera.fov = FOV; camera.near = 0.05; camera.far = 500; camera.updateProjectionMatrix(); }, [camera]);

  // Scale the model to SIZE and stand it with its paws at the origin, centred over it.
  const { scale, offset, mid, speed } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(v()), c = box.getCenter(v());
    const scale = SIZE / Math.max(size.x, size.y, size.z);
    return {
      scale,
      offset: new THREE.Vector3(-c.x, -box.min.y, -c.z).multiplyScalar(scale),
      mid: (size.y / 2) * scale,                                  // height of its middle above its paws
      speed: RUN_SPEED * scale,                                   // its running speed in scene units per second of gallop
    };
  }, [scene]);

  const run = actions['Run'];
  useMemo(() => { if (run) { run.reset().play(); run.paused = true; } }, [run]);

  const pos = v(), centre = v(), fwd = v(), side = v(), rel = v();

  useFrame((three, rawDt) => {
    if (!run || !body.current) return;
    const s = state.current, dt = Math.min(rawDt, 0.05);
    const t = three.clock.elapsedTime;

    // Scroll drives the story, eased so a flick of the wheel doesn't jump.
    const prevP = s.p;
    s.p += (progress.current - s.p) * damp(3, dt);
    if (Math.abs(progress.current - s.p) < 1e-5) s.p = progress.current; // settle exactly: still page, still tiger
    const p = s.p;
    // Shake follows how fast the page is scrolling and settles to nothing when it stops.
    const scrollSpeed = Math.abs(p - prevP) / Math.max(dt, 1e-3);
    s.shake += (Math.min(1, scrollSpeed * 6) - s.shake) * damp(8, dt);
    if (s.shake < 1e-3) s.shake = 0;

    // 1. Where on the lap the sprint has carried it, and the gallop's clock, both from the scroll. The weave swings it
    // either side of the lap, and its heading turns with the swing (the swing's slope), so it runs where it points.
    const gallop = GALLOP * p, th = lapAngle(p, speed);
    const calm = 1 - span(p, ...SIDE);
    const swing = Math.sin(gallop * WEAVE_RATE) * calm;
    const amp = (WEAVE * speed) / WEAVE_RATE;                    // the swing's sideways reach for a WEAVE-radian slope
    onLap(th, -swing * amp, pos);
    pos.y = groundAt(pos.x, pos.z);
    const b = body.current;
    b.position.copy(pos);
    b.rotation.set(0, heading(th) - Math.cos(gallop * WEAVE_RATE) * WEAVE * calm, 0); // + would turn it outward
    b.rotateX(-LEAN);                                             // lean in toward the middle of the clearing
    run.time = gallop % run.getClip().duration;
    mixer.update(0);

    // ---- Camera ----
    // It circles the tiger's middle, in a frame that turns with the lap. From BRAKE on it falls behind to a slow
    // drift, so the tiger pulls ahead and runs out of the frame.
    const thCam = lapAngle(braked(p), speed);
    onLap(thCam, 0, centre);
    centre.y = groundAt(centre.x, centre.z) + mid;
    tangent(thCam, fwd);
    side.crossVectors(fwd, UP);                                   // toward the middle of the clearing

    const orbit = span(p, ...ORBIT);
    const fit = Math.max(1, 1.6 / aspect);                        // pull back on narrow screens so the whole tiger fits
    const ang = lerp(START.ang, END.ang, orbit);
    const dist = lerp(START.dist, END.dist, orbit) * fit;
    const height = lerp(START.height, END.height, orbit) + Math.sin(orbit * Math.PI) * RISE;
    // A critically damped spring on the angle, distance and height (not on the position, which would cut across the
    // circle, through the tiger, on a fast scroll): momentum, no overshoot, no jerk when the scroll changes pace.
    const target = [ang, dist, height];
    if (!s.cam) s.cam = [...target];
    let settled = true;
    for (let i = 0; i < 3; i++) {
      s.camVel[i] += ((target[i] - s.cam[i]) * SPRING * SPRING - 2 * SPRING * s.camVel[i]) * dt;
      s.cam[i] += s.camVel[i] * dt;
      if (Math.abs(target[i] - s.cam[i]) > 1e-5 || Math.abs(s.camVel[i]) > 1e-5) settled = false;
    }
    if (settled) { s.cam = [...target]; s.camVel = [0, 0, 0]; }  // settle exactly
    const [a, d, h] = s.cam;
    rel.copy(fwd).multiplyScalar(Math.cos(a) * d).addScaledVector(side, Math.sin(a) * d).addScaledVector(UP, h);

    camera.position.copy(centre).add(rel);
    camera.position.y = Math.max(camera.position.y, groundAt(camera.position.x, camera.position.z) + CAM_CLEAR);
    camera.lookAt(centre);

    // Bank into the turn: roll with how fast the view is swinging round.
    const dir = camera.getWorldDirection(v());
    const yaw = Math.atan2(dir.x, dir.z);
    let turn = s.yaw === null ? 0 : yaw - s.yaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));          // unwrap across ±π
    s.yaw = yaw;
    const rollTarget = THREE.MathUtils.clamp((turn / Math.max(dt, 1e-3)) * BANK_GAIN, -BANK, BANK);
    s.roll += (rollTarget - s.roll) * damp(3, dt);
    if (Math.abs(s.roll) < 1e-4 && rollTarget === 0) s.roll = 0;
    camera.rotateZ(s.roll);
    camera.rotateX(-TILT * calm * 0.5 - TILT * 0.5 + FLARE * braking(p)); // nose down; flares up to brake

    // Prop buzz: a few smooth wobbles layered, only while scrolling.
    const k = s.shake * BUZZ * (1 - span(p, ...SIDE) * 0.7);
    if (k > 0) {
      camera.rotateX((Math.sin(t * 13.1) * 0.5 + Math.sin(t * 29.7 + 1.3) * 0.3 + Math.sin(t * 47.9 + 2.1) * 0.2) * k);
      camera.rotateY((Math.sin(t * 11.3 + 0.7) * 0.5 + Math.sin(t * 31.1 + 2.4) * 0.3 + Math.sin(t * 43.3) * 0.2) * k);
      camera.rotateZ((Math.sin(t * 9.7 + 1.9) * 0.6 + Math.sin(t * 27.3) * 0.4) * k * 0.6);
    }
  });

  return (
    <group ref={body}>
      <group scale={scale} position={offset}><primitive object={scene} /></group>
    </group>
  );
}

useGLTF.preload(TIGER_URL, false, true);
