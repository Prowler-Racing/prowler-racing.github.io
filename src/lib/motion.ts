import { useLayoutEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import { loader } from "./loader";

gsap.registerPlugin(ScrollTrigger, SplitText);

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const blur = (px: number) => `blur(${px}px)`;

/** Drop leftover filter layers once type is sharp so later scrolling stays cheap. */
const sharpen = (targets: gsap.TweenTarget) => {
  gsap.set(targets, { opacity: 1, filter: "none", willChange: "auto" });
};

const prepare = (targets: gsap.TweenTarget, props: string) => {
  gsap.set(targets, { willChange: props });
};

/**
 * Inertial scrolling (Lenis) driven by GSAP's ticker, plus text choreography keyed off data attributes:
 *   data-reveal="lines"  masked lines rise into place when scrolled into view
 *   data-reveal="rise"   whole lines fade in with a short lift, on load; for type over the hero film,
 *                        where a mask would visibly slice the letters
 *   data-reveal="words"  words fade up from dim as the paragraph scrolls through (scrubbed);
 *                        sibling paragraphs wait so the next starts after the one above finishes
 *   data-reveal="chars"  letters rise in a stagger
 * Emerging type starts slightly out of focus and sharpens as it lands.
 * Content is fully visible without JS, and with reduced motion nothing here runs.
 */
export function useMotion() {
  useLayoutEffect(() => {
    // The page is built after the browser looks for the #section in the address, so go there now.
    if (location.hash && scrollY === 0) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    if (reduced()) return;

    const lenis = new Lenis({ lerp: 0.2, wheelMultiplier: 1.15, anchors: { offset: -80 } });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    // Text that has finished revealing stays put: re-splits (resize, font swap) must not replay it.
    const played = new WeakSet<Element>();

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-reveal="lines"]').forEach((el) => {
        const delay = Number(el.dataset.delay ?? 0);
        SplitText.create(el, {
          type: "lines",
          mask: "lines",
          linesClass: "split-line",
          autoSplit: true, // re-splits on resize and when the web font swaps in
          onSplit: (self) =>
            played.has(el) ? undefined : gsap.from(self.lines, {
              yPercent: 115,
              filter: blur(7),
              duration: 0.9,
              ease: "expo.out",
              stagger: 0.06,
              delay,
              scrollTrigger: { trigger: el, start: "top 98%", once: true },
              onStart() {
                prepare(this.targets(), "transform, filter");
              },
              onComplete() {
                played.add(el);
                sharpen(this.targets());
              },
            }),
        });
      });

      // Sibling paragraphs share a parent. Chain their scroll ranges so the next
      // paragraph starts only after the one above has finished revealing.
      const wordGroups = new Map<HTMLElement, HTMLElement[]>();
      gsap.utils.toArray<HTMLElement>('[data-reveal="words"]').forEach((el) => {
        const parent = el.parentElement ?? el;
        const group = wordGroups.get(parent);
        if (group) group.push(el);
        else wordGroups.set(parent, [el]);
      });

      const pageEdge = (el: HTMLElement, edge: "top" | "bottom") =>
        el.getBoundingClientRect()[edge] + window.scrollY;

      wordGroups.forEach((els) => {
        const rangeAt = (index: number): { start: number; end: number } => {
          const el = els[index];
          const vh = window.innerHeight;
          const top = pageEdge(el, "top");
          const bottom = pageEdge(el, "bottom");
          const start0 = top - vh * 0.92;
          // Finish once the paragraph is sitting around the middle of the screen.
          // Tall blocks use the top edge so the last words are done before the text climbs past mid-screen.
          const end0 = Math.min((top + bottom) / 2 - vh * 0.5, top - vh * 0.42);
          const prevEnd = index === 0 ? -Infinity : rangeAt(index - 1).end;
          const start = Math.max(start0, prevEnd);
          const minSpan = vh * 0.16;
          const end = Math.max(end0, start + minSpan);
          return { start, end };
        };

        els.forEach((el, index) => {
          SplitText.create(el, {
            type: "words",
            wordsClass: "split-word",
            autoSplit: true,
            onSplit: (self) =>
              played.has(el) ? undefined : gsap.fromTo(
                self.words,
                { opacity: 0.16, filter: blur(5) },
                {
                  opacity: 1,
                  filter: blur(0),
                  ease: "none",
                  stagger: 0.12,
                  scrollTrigger: {
                    trigger: el,
                    start: () => rangeAt(index).start,
                    end: () => rangeAt(index).end,
                    scrub: 0.45,
                    onLeave: () => sharpen(self.words),
                  },
                  onStart() {
                    prepare(this.targets(), "opacity, filter");
                  },
                  onComplete() {
                    played.add(el);
                    (this as unknown as gsap.core.Tween).scrollTrigger?.kill(); // done: no rewind when scrolling back up
                    sharpen(this.targets());
                  },
                },
              ),
          });
        });
      });

      gsap.utils.toArray<HTMLElement>('[data-reveal="chars"]').forEach((el) => {
        SplitText.create(el, {
          type: "words,chars",
          charsClass: "split-char",
          autoSplit: true,
          onSplit: (self) =>
            played.has(el) ? undefined : gsap.from(self.chars, {
              yPercent: 45,
              opacity: 0,
              filter: blur(8),
              duration: 0.95,
              ease: "expo.out",
              stagger: 0.04,
              scrollTrigger: { trigger: el, start: "top 95%", once: true },
              onStart() {
                prepare(this.targets(), "transform, opacity, filter");
              },
              onComplete() {
                played.add(el);
                sharpen(this.targets());
              },
            }),
        });
      });

      // Fade-and-lift for blocks. Text softens in; photos keep a clean fade so they stay sharp.
      gsap.utils.toArray<HTMLElement>("[data-fade]").forEach((el) => {
        const media = el.tagName === "FIGURE" || !!el.querySelector("img");
        gsap.from(el, {
          y: 28,
          opacity: 0,
          ...(media ? {} : { filter: blur(6) }),
          duration: 1.1,
          ease: "expo.out",
          scrollTrigger: { trigger: el, start: "top 99%", once: true },
          onStart() {
            if (!media) prepare(el, "transform, opacity, filter");
          },
          onComplete() {
            if (!media) sharpen(el);
          },
        });
      });
    });

    // What plays on arrival: as the loading screen clears, or at once without one.
    const enter = () => ctx.add(() => {
      // Header settles in
      gsap.from(".header__inner > *", {
        y: -14,
        opacity: 0,
        filter: blur(5),
        duration: 1,
        ease: "expo.out",
        stagger: 0.08,
        delay: 0.1,
        onStart() {
          prepare(this.targets(), "transform, opacity, filter");
        },
        onComplete() {
          // a leftover transform here would trap the phone menu inside the nav
          gsap.set(this.targets(), { clearProps: "all" });
        },
      });
      gsap.from(".nav-link", {
        y: -10,
        opacity: 0,
        filter: blur(4),
        duration: 0.9,
        ease: "expo.out",
        stagger: 0.06,
        delay: 0.25,
        onStart() {
          prepare(this.targets(), "transform, opacity, filter");
        },
        onComplete() {
          sharpen(this.targets());
        },
      });

      gsap.utils.toArray<HTMLElement>('[data-reveal="rise"]').forEach((el) => {
        SplitText.create(el, {
          type: "lines",
          linesClass: "split-line",
          autoSplit: true,
          onSplit: (self) =>
            played.has(el) ? undefined : gsap.from(self.lines, {
              y: "0.3em",
              opacity: 0,
              duration: 1.2,
              ease: "power3.out",
              stagger: 0.14,
              delay: 0.15,
              onStart() {
                prepare(this.targets(), "transform, opacity");
              },
              onComplete() {
                played.add(el);
                sharpen(this.targets());
              },
            }),
        });
      });
    });
    let gone = false;
    const opening = loader();
    if (opening) {
      lenis.stop();
      const waiting = ".header__inner, .hero__heading"; // kept back while the car appears, until their own entrance
      ctx.add(() => gsap.set(waiting, { opacity: 0 }));
      opening.then(() => {
        if (gone) return;
        lenis.start();
        ctx.add(() => gsap.set(waiting, { opacity: 1 }));
        enter();
      });
    } else enter();

    return () => {
      gone = true;
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);
}
