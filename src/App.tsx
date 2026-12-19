import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import { Tiger } from './Tiger';
import { Forest, HORIZON, Sky } from './Forest';

import { useIntroProgress } from './scroll';

export function App() {
  const progress = useIntroProgress();
  return (
    <>
      <section id="intro">
        <div className="stage">
          <Canvas camera={{ fov: 40, near: 0.05, far: 500, position: [0, 2, 8] }} aria-label="A 3D tiger sprinting laps of a clearing in a pine forest at sunset, seen from all round, then running off" role="img">
            <fog attach="fog" args={[HORIZON, 30, 170]} />
            <hemisphereLight args={[0xffb070, 0x1a1408, 0.9]} />
            {/* the low sun */}
            <directionalLight position={[-120, 22, -60]} intensity={2.6} color={0xffa050} />
            <Suspense fallback={null}>
              <Environment preset="sunset" />
              <Sky />
              <Forest />
              <Tiger progress={progress} />
            </Suspense>
          </Canvas>
          <p className="hint">Scroll</p>
        </div>
      </section>
      <main>
        <h1>Prowler Racing</h1>
        <p>Site content begins here.</p>
      </main>
    </>
  );
}

