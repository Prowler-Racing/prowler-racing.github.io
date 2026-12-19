import { useLayoutEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger, SplitText);

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Inertial scrolling (Lenis) driven by GSAP's ticker, plus text choreography keyed off data attributes:
 *   data-reveal="lines"  masked lines rise into place when scrolled into view
 *   data-reveal="words"  words fade up from dim as the paragraph scrolls through (scrubbed)
 *   data-reveal="chars"  letters rise in a stagger
 * Content is fully visible without JS, and with reduced motion nothing here runs.
 */
export function useMotion() {
  useLayoutEffect(() => {
    if (reduced()) return;

    const lenis = new Lenis({ lerp: 0.2, wheelMultiplier: 1.15, anchors: { offset: -80 } });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      // Header settles in
      gsap.from(".header__inner > *", { y: -14, opacity: 0, duration: 1, ease: "expo.out", stagger: 0.08, delay: 0.1 });
      gsap.from(".nav-link", { y: -10, opacity: 0, duration: 0.9, ease: "expo.out", stagger: 0.06, delay: 0.25 });

      gsap.utils.toArray<HTMLElement>('[data-reveal="lines"]').forEach((el) => {
        const delay = Number(el.dataset.delay ?? 0);
        SplitText.create(el, {
          type: "lines",
          mask: "lines",
          maskClass: "split-mask",
          autoSplit: true, // re-splits on resize and when the web font swaps in
          onSplit: (self) =>
            gsap.from(self.lines, {
              yPercent: 115,
              duration: 1.25,
              ease: "expo.out",
              stagger: 0.1,
              delay,
              scrollTrigger: { trigger: el, start: "top 90%", once: true },
            }),
        });
      });

      gsap.utils.toArray<HTMLElement>('[data-reveal="words"]').forEach((el) => {
        SplitText.create(el, {
          type: "words",
          autoSplit: true,
          onSplit: (self) =>
            gsap.fromTo(
              self.words,
              { opacity: 0.16 },
              {
                opacity: 1,
                ease: "none",
                stagger: 0.12,
                scrollTrigger: { trigger: el, start: "top 82%", end: "bottom 50%", scrub: 0.6 },
              },
            ),
        });
      });

      gsap.utils.toArray<HTMLElement>('[data-reveal="chars"]').forEach((el) => {
        SplitText.create(el, {
          type: "chars",
          autoSplit: true,
          onSplit: (self) =>
            gsap.from(self.chars, {
              yPercent: 45,
              opacity: 0,
              duration: 1.3,
              ease: "expo.out",
              stagger: 0.055,
              scrollTrigger: { trigger: el, start: "top 85%", once: true },
            }),
        });
      });

      // Fade-and-lift for blocks
      gsap.utils.toArray<HTMLElement>("[data-fade]").forEach((el) => {
        gsap.from(el, {
          y: 28,
          opacity: 0,
          duration: 1.1,
          ease: "expo.out",
          scrollTrigger: { trigger: el, start: "top 92%", once: true },
        });
      });
    });

    return () => {
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);
}
