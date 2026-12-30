import gsap from "gsap";

const MIN = 1.3; // seconds the name is held, so a cached visit does not flicker
const MAX = 4; // on a slow connection, open on the film's poster instead of waiting

const wait = (s: number) => new Promise<void>((done) => setTimeout(done, s * 1000));

const filmReady = () =>
  new Promise<void>((done) => {
    const film = document.querySelector<HTMLVideoElement>(".hero__video");
    if (!film || film.readyState >= 3) return done();
    film.addEventListener("canplay", () => done(), { once: true });
    film.addEventListener("error", () => done(), { once: true });
  });

async function play(root: HTMLElement) {
  const name = root.querySelector<HTMLElement>(".loader__name")!;
  const line = root.querySelector<HTMLElement>(".loader__line")!;
  const start = performance.now();

  await Promise.race([document.fonts.load('700 1em "Host Grotesk Variable"'), wait(1)]).catch(() => {});
  name.replaceChildren(
    ...[...name.textContent!].map((c) => {
      const s = document.createElement("span");
      s.textContent = c;
      return s;
    }),
  );
  name.style.visibility = "visible";
  gsap.from(name.children, { opacity: 0, y: "0.35em", duration: 0.6, ease: "power3.out", stagger: 0.035 });
  gsap.to(line, { scaleX: 0.7, duration: 1.2, ease: "power2.out" });

  const left = (s: number) => wait(Math.max(0, s - (performance.now() - start) / 1000));
  await Promise.all([left(MIN), Promise.race([filmReady(), left(MAX)])]);

  await gsap.to(line, { scaleX: 1, duration: 0.3, ease: "power2.inOut", overwrite: true });
  gsap.to([name, line], { opacity: 0, duration: 0.3, ease: "power1.out" });
  gsap.to(root.querySelectorAll(".loader__panel"), {
    yPercent: -101,
    duration: 0.9,
    ease: "power4.inOut",
    stagger: 0.08,
    delay: 0.1,
    onComplete: () => root.remove(),
  });
  await wait(0.6); // the panels are about half way up: the hero starts to play
}

let opening: Promise<void> | null = null;

/** Plays the loading screen from index.html once. Resolves as it lifts, or gives null when there is none to play. */
export function loader(): Promise<void> | null {
  const root = document.getElementById("loader");
  if (!opening && root) opening = play(root).catch(() => root.remove());
  return opening;
}
