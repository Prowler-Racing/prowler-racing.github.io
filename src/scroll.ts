import { useEffect, useRef } from 'react';

/** Scroll progress 0..1 across the element `#intro` (its height minus one viewport). Read `.current` in frames. */
export function useIntroProgress() {
  const p = useRef(0);
  useEffect(() => {
    const el = document.getElementById('intro')!;
    const read = () => {
      const span = el.offsetHeight - innerHeight;
      p.current = Math.min(1, Math.max(0, (scrollY - el.offsetTop) / span));
    };
    read();
    addEventListener('scroll', read, { passive: true });
    addEventListener('resize', read);
    return () => { removeEventListener('scroll', read); removeEventListener('resize', read); };
  }, []);
  return p;
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** 0 before a, 1 after b, smooth between. */
export const span = (x: number, a: number, b: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
