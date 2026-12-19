import { useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { View, useProgress } from "@react-three/drei";
import Header from "./components/Header";
import Footer from "./components/Footer";
import { CarOrbit, CarStill } from "./lib/car";
import { CAR_NAME, PILLARS, SPONSOR } from "./content";
import { useMotion } from "./lib/motion";

function Loader() {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <p className="loader" role="status">
      Loading the car, {Math.round(progress)}%
    </p>
  );
}

function Sponsors() {
  return (
    <section className="sponsor" id="sponsors" aria-labelledby="sponsor-h">
      <div className="sponsor__inner">
        <h2 className="sponsor__heading" id="sponsor-h" data-reveal="lines">
          {SPONSOR.heading}
        </h2>
        <p className="sponsor__desc" data-reveal="words">{SPONSOR.description}</p>
        <a className="sponsor__action" data-fade href={`mailto:${SPONSOR.email}`}>
          {SPONSOR.action}
        </a>
      </div>
    </section>
  );
}

/** Pointer-drag yaw for a viewer. */
function useDrag() {
  const yaw = useRef(0);
  const start = useRef<{ x: number; yaw: number } | null>(null);
  return {
    yaw,
    bind: {
      onPointerDown: (e: React.PointerEvent) => {
        start.current = { x: e.clientX, yaw: yaw.current };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (start.current)
          yaw.current = start.current.yaw - (e.clientX - start.current.x) * 0.4;
      },
      onPointerUp: () => {
        start.current = null;
      },
      onPointerCancel: () => {
        start.current = null;
      },
    },
  };
}

export default function App() {
  useMotion();
  const heroSpin = useRef(0);
  const bleedSpin = useRef(0);
  const hero = useDrag();
  const bleed = useDrag();

  return (
    <>
      <a className="skip" href="#main-content">
        Skip to content
      </a>
      <Header />

      <main id="main-content">
        <section className="hero" id="top" aria-labelledby="hero-h">
          <div className="hero__view" {...hero.bind}>
            <CarOrbit
              spin={heroSpin}
              drag={hero.yaw}
              lift={0.2}
              elevation={12}
              speed={4}
              className="view"
              label="The car, slowly turning"
            />
          </div>
          <div className="hero__content">
            {/* <button type="button" className="badge" onClick={() => { heroSpin.current += 360 }}>
              <span className="badge__dot" aria-hidden="true" />Spin the car
            </button> */}
            <h1 className="hero__heading" id="hero-h" data-reveal="lines" data-delay="0.35">
              Built by students to win races
            </h1>
          </div>
        </section>

        <section className="slide" id="car" aria-labelledby="slide-h">
          <div className="slide__sticky">
            <h2 className="slide__wordmark" id="slide-h" data-reveal="chars">
              {CAR_NAME}
            </h2>
          </div>
          <CarStill
            view="top"
            label="Top-down view of the car"
            className="slide__car"
          />
        </section>

        <section className="pillars" aria-label="About the car">
          <div className="pillars__inner">
            <ul className="pillars__list">
              {PILLARS.map((p) => (
                <li className="pillar" key={p.title}>
                  <CarStill
                    view={p.view}
                    label={p.label}
                    className="pillar__view"
                  />
                  <div className="pillar__text">
                    <h3 className="pillar__title" data-reveal="lines">{p.title}</h3>
                    <p className="pillar__body" data-reveal="words">{p.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <figure
          className="bleed"
          style={{ margin: 0 }}
          aria-label="Interactive 3D view of the car"
        >
          <div className="bleed__view" {...bleed.bind}>
            <CarOrbit
              spin={bleedSpin}
              drag={bleed.yaw}
              elevation={8}
              speed={-6}
              className="view"
              label="The car, turning. Drag to rotate."
            />
          </div>
          {/* <button type="button" className="badge" onClick={() => { bleedSpin.current -= 360 }}>
            <span className="badge__dot" aria-hidden="true" />Spin the car
          </button> */}
        </figure>

        <Sponsors />
      </main>

      <Footer />
      <Loader />

      <Canvas
        className="gl"
        gl={{ alpha: true, antialias: true }}
        dpr={[1, 1.5]}
        aria-hidden="true"
      >
        <View.Port />
      </Canvas>
    </>
  );
}
