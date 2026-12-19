import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/*
 * A videotape look over the 3D render, which also hides how low-detail the tiger model is up close.
 * A wide lens's barrel curve (the camera is meant to read as an FPV drone), then three effects, after the "bandwidth smear + colour lag + snow" stack on vhs.productions (written from scratch here):
 *  - smear: tape can't carry fine horizontal detail, so brightness trails off to the right of every edge;
 *  - colour lag: colour travels on a narrower band than brightness, so it is blurrier still and lands late (to the right);
 *  - snow: fine noise over the picture, as from a weak signal. It changes as the page scrolls and holds still when the
 *    page does, like a paused tape.
 * Widths are in lines of a 720-line picture, so the look is the same at any window size.
 */
const VhsShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    resolution: { value: new THREE.Vector2(1, 1) },
    frame: { value: 0 },
    smear: { value: 0.6 },
    lag: { value: 0.6 },
    snow: { value: 0.3 },
    lens: { value: 0.22 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 resolution;
    uniform float frame, smear, lag, snow, lens;
    varying vec2 vUv;

    vec3 toYiq(vec3 c) { return vec3(dot(c, vec3(0.299, 0.587, 0.114)), dot(c, vec3(0.596, -0.274, -0.322)), dot(c, vec3(0.211, -0.523, 0.312))); }
    vec3 toRgb(vec3 y) { return vec3(y.x + 0.956 * y.y + 0.621 * y.z, y.x - 0.272 * y.y - 0.647 * y.z, y.x - 1.106 * y.y + 1.703 * y.z); }
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

    void main() {
      float line = resolution.y / 720.0 / resolution.x;   // one 720-line pixel, as a fraction of the width

      // barrel curve: the middle bulges, the edges squeeze, the corners stay on the corners
      float ar = resolution.x / resolution.y;
      vec2 c = vUv - 0.5;
      float r2 = dot(c * vec2(ar, 1.0), c * vec2(ar, 1.0)), r2max = (ar * ar + 1.0) * 0.25;
      vec2 uv = 0.5 + c * (1.0 + lens * r2) / (1.0 + lens * r2max);

      // brightness: a trailing smear, each tap further left weighing less
      float y = 0.0, wy = 0.0;
      for (int i = 0; i < 10; i++) {
        float w = exp(-float(i) / (1.0 + 5.0 * smear));
        y += w * toYiq(texture2D(tDiffuse, uv - vec2(float(i) * 1.5 * line, 0.0)).rgb).x;
        wy += w;
      }
      y /= wy;

      // colour: a wide blur, shifted right
      vec2 iq = vec2(0.0);
      for (int i = -6; i <= 6; i++) {
        iq += toYiq(texture2D(tDiffuse, uv - vec2((float(i) * 2.5 + 14.0 * lag) * line, 0.0)).rgb).yz;
      }
      iq /= 13.0;

      vec3 col = toRgb(vec3(y, iq * 1.1));

      // snow: grain on 720-line pixels, with the odd bright fleck; a new pattern for each step of the scroll
      vec2 cell = floor(gl_FragCoord.xy / max(1.0, resolution.y / 720.0));
      float n = hash(cell + frame * 17.31);
      col += (n - 0.5) * snow * 0.35;
      col += step(0.9992, hash(cell.yx * 1.7 + frame)) * snow * 1.5;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

/** Pixels of page scroll per new snow pattern. */
const SNOW_STEP = 6;

/** Renders the scene through the tape filter. Mount inside the Canvas; it takes over drawing the frame. */
export function Vhs({ smear = 0.6, lag = 0.6, snow = 0.3, lens = 0.22 }: { smear?: number; lag?: number; snow?: number; lens?: number }) {
  const { gl, scene, camera, size } = useThree();
  const { composer, pass } = useMemo(() => {
    const composer = new EffectComposer(gl);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new OutputPass());                     // tone mapping and sRGB first, so the filter works on what you see
    const pass = new ShaderPass(VhsShader);
    composer.addPass(pass);
    return { composer, pass };
  }, [gl, scene, camera]);

  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio());
    composer.setSize(size.width, size.height);
    gl.getDrawingBufferSize(pass.uniforms.resolution.value);
  }, [composer, pass, gl, size]);
  useEffect(() => () => composer.dispose(), [composer]);

  useFrame(() => {
    const u = pass.uniforms;
    u.frame.value = Math.floor(window.scrollY / SNOW_STEP); // new grain every few pixels of scroll, none when still
    u.smear.value = smear; u.lag.value = lag; u.snow.value = snow; u.lens.value = lens;
    composer.render();
  }, 1); // priority 1: runs after the tiger has posed the scene, and replaces the default render

  return null;
}
