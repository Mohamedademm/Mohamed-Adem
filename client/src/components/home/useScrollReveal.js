import { useEffect } from 'react';
import { useReducedMotion } from '../fx/useReducedMotion.js';

/** GSAP + ScrollTrigger sont charges a la demande (hors bundle initial), jamais sous prefers-reduced-motion.
 *  Les elements `[data-reveal]` du scope restent visibles par defaut : l'animation n'est qu'un plus. */
export const loadScrollMotion = () =>
  Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([g, s]) => {
    const gsap = g.gsap ?? g.default;
    const ScrollTrigger = s.ScrollTrigger ?? s.default;
    gsap.registerPlugin(ScrollTrigger);
    return gsap;
  });

export function useScrollReveal(scopeRef) {
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced || !scopeRef.current) return undefined;
    let ctx;
    let cancelled = false;
    loadScrollMotion().then((gsap) => {
      if (cancelled || !scopeRef.current) return;
      ctx = gsap.context(() => {
        gsap.utils.toArray('[data-reveal]').forEach((el) => {
          gsap.from(el, {
            opacity: 0,
            y: 20,
            duration: 0.6,
            ease: 'power2.out',
            clearProps: 'opacity,transform',
            scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          });
        });
      }, scopeRef);
    });
    return () => {
      cancelled = true;
      ctx?.revert();
    };
  }, [reduced, scopeRef]);
}
