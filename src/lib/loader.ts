import gsap from "gsap";

const MAX = 4; // seconds to wait for the pictures before opening without them

const wait = (s: number) => new Promise<void>((done) => setTimeout(done, s * 1000));

/** Lets the livery finish: the first drawing in full, and the turn of the wheels it is in, if they are turning. */
const drawn = (root: HTMLElement) =>
  Promise.all(
    root.getAnimations({ subtree: true }).map((a) => {
      if ((a as CSSAnimation).animationName === "loader-wait") {
        const turn = a.effect!.getComputedTiming().currentIteration;
        if (turn == null) return a.cancel(); // not turning yet
        a.effect!.updateTiming({ iterations: turn + 1 });
      }
      return a.finished;
    }),
  );

/** index.html draws the car's livery on black; this clears the black, and the car is there under its lines. */
async function play(root: HTMLElement, film: HTMLVideoElement) {
  // The lines only match the film's first frame, which is also its poster, so hold it there.
  film.preload = "auto";
  film.pause();
  if (film.currentTime) film.currentTime = 0;

  const poster = new Image();
  poster.src = film.poster;
  const brand = [...document.querySelectorAll<HTMLImageElement>(".brand img")].filter((img) => img.offsetWidth);
  await Promise.race([Promise.allSettled([poster, ...brand].map((img) => img.decode())), wait(MAX)]);
  await drawn(root);

  gsap
    .timeline({ onComplete: () => root.remove() })
    .to(root.querySelector(".loader__ground"), { opacity: 0, duration: 0.8, ease: "power1.inOut" })
    .to(root.querySelector(".loader__livery"), { opacity: 0, duration: 0.3, ease: "none" }, 0.5)
    .call(() => void film.play().catch(() => {}), [], 0.8);
  await wait(0.5); // the car is mostly visible: the header and headline start
}

let opening: Promise<void> | null = null;

/** Clears the loading screen in index.html once. Resolves as it clears, or gives null when there is none. */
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
