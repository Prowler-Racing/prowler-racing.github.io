import gsap from "gsap";

const MAX = 2.5; // on a slow connection, open on the film's poster instead of waiting

const wait = (s: number) => new Promise<void>((done) => setTimeout(done, s * 1000));

/** The first frame can be shown: the poster is in, and the film can run on from it. */
const ready = (film: HTMLVideoElement) => {
  const poster = new Image();
  poster.src = film.poster;
  const canPlay = new Promise<void>((done) => {
    if (film.readyState >= 3) return done();
    film.addEventListener("canplay", () => done(), { once: true });
    film.addEventListener("error", () => done(), { once: true });
  });
  return Promise.all([poster.decode().catch(() => {}), canPlay]);
};

/** The car's orange livery draws itself on black, then the black clears and the car is there under it. */
async function play(root: HTMLElement, film: HTMLVideoElement) {
  const ground = root.querySelector<HTMLElement>(".loader__ground")!;
  const livery = root.querySelector<SVGSVGElement>(".loader__livery")!;

  // The lines only match the film's first frame, so hold it there.
  film.preload = "auto";
  film.pause();
  if (film.currentTime) film.currentTime = 0;

  const align = () => {
    const { left, top, width, height } = film.getBoundingClientRect();
    Object.assign(livery.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
  };
  align();
  addEventListener("resize", align);

  const loaded = Promise.race([ready(film), wait(MAX)]);
  await gsap
    .timeline()
    .set(livery, { visibility: "visible" })
    .from(".loader__wipe", { attr: { width: 0 }, duration: 0.9, ease: "power2.inOut" })
    .from(".loader__ring", { strokeDashoffset: 1, duration: 0.6, ease: "power2.inOut", stagger: 0.2 }, 0.25);
  await loaded;

  gsap
    .timeline({
      onComplete: () => {
        removeEventListener("resize", align);
        root.remove();
      },
    })
    .to(ground, { opacity: 0, duration: 0.8, ease: "power1.inOut" })
    .to(livery, { opacity: 0, duration: 0.3, ease: "none" }, 0.5)
    .call(() => void film.play().catch(() => {}), [], 0.8);
  await wait(0.5); // the car is mostly visible: the header and headline start
}

let opening: Promise<void> | null = null;

/** Plays the loading screen from index.html once. Resolves as it clears, or gives null when there is none to play. */
export function loader(): Promise<void> | null {
  const root = document.getElementById("loader");
  const film = document.querySelector<HTMLVideoElement>(".hero__video");
  if (!opening && root && film) {
    opening = play(root, film).catch(() => {
      root.remove();
      film.play().catch(() => {});
    });
  }
  return opening;
}
