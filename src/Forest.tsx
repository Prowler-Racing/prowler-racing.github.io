import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

/*
 * The setting: a pine forest at sunset (public/models/forest.glb, compressed from the 149 MB original:
 * each tree simplified on its own, then joined, meshopt geometry, WebP textures at 1024px).
 * Layout, in the model's metres, measured from the GLB: a grove of trees in the middle (out to about 27 m), a ring of
 * rocks and fallen logs (28 to 36 m), a clear band with no trees (36 to 44 m), then the forest all round from 44 m.
 * The tiger runs laps round the grove, along the clear band.
 */

export const FOREST_URL = `${import.meta.env.BASE_URL}models/forest.glb`;
export const FOREST_SCALE = 4 / 3;            // forest metres to scene units: the tiger, 4 units long, is about 3 m
export const TRACK = 40 * FOREST_SCALE;       // radius of the tiger's lap: the middle of the clear band

// Sunset, graded to the site's black and orange: black overhead, burning orange at the horizon. The fog is the
// horizon colour, so the far trees dissolve into the glow.
export const HORIZON = '#b4500c';
const ZENITH = '#0b0b0b';
const GLOW = '#ff8500';

export function Forest() {
  const { scene } = useGLTF(FOREST_URL, false, true); // true: meshopt decoder
  return <primitive object={scene} scale={FOREST_SCALE} />;
}

/** Height of the forest floor at (x, z), in scene units, for keeping the tiger's paws and the camera on or above it. */
export function useGround() {
  const { scene } = useGLTF(FOREST_URL, false, true);
  return useMemo(() => {
    let ground: THREE.Mesh | undefined;
    scene.traverse(o => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !Array.isArray(m.material) && m.material.name === 'ground') ground = m;
    });
    const ray = new THREE.Raycaster(), hits: THREE.Intersection[] = [];
    const from = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
    return (x: number, z: number) => {
      if (!ground) return 0;
      ground.updateWorldMatrix(true, false);
      ray.set(from.set(x, 500, z), down);
      hits.length = 0;
      ground.raycast(ray, hits);
      return hits.length ? Math.max(...hits.map(h => h.point.y)) : 0;
    };
  }, [scene]);
}

/** A sky dome with the sunset gradient. Drawn first, behind everything, and unaffected by fog. */
export function Sky() {
  const material = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { zenith: { value: new THREE.Color(ZENITH) }, horizon: { value: new THREE.Color(HORIZON) }, glow: { value: new THREE.Color(GLOW) } },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;            // on the far plane
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 zenith, horizon, glow;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 c = mix(horizon, zenith, smoothstep(0.0, 0.45, h));
        c = mix(c, glow, (1.0 - smoothstep(0.0, 0.08, abs(h))) * 0.55);   // a bright band right at the horizon
        c = mix(c, horizon * 0.5, smoothstep(0.0, -0.2, h));                // below it (never seen past the ground)
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }), []);
  const dome = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => { dome.current?.position.copy(camera.position); }); // centred on the eye, so the horizon stays level
  return <mesh ref={dome} material={material} renderOrder={-1} frustumCulled={false}><sphereGeometry args={[350, 32, 16]} /></mesh>;
}

useGLTF.preload(FOREST_URL, false, true);
