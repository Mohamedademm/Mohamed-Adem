import { useEffect } from 'react';
import { useReducedMotion } from '../fx/useReducedMotion.js';

/** Revelation au defilement : IntersectionObserver + transition CSS (base.css, zone reveal). Aucune librairie.
 *  Les elements `[data-reveal]` sont visibles par defaut ; seuls ceux situes sous la ligne de flottaison recoivent
 *  `reveal-pending` (opacity 0) apres le montage. Sans IntersectionObserver, sans JS ou sous
 *  prefers-reduced-motion : rien n'est masque. */
const VISIBLE_BEFORE = 0.88; // fraction de la hauteur du viewport (ancien declencheur "top 88%")

export function useScrollReveal(scopeRef) {
  const reduced = useReducedMotion();
  useEffect(() => {
    const scope = scopeRef.current;
    if (reduced || !scope || typeof IntersectionObserver !== 'function') return undefined;

    const limit = window.innerHeight * VISIBLE_BEFORE;
    const pending = [...scope.querySelectorAll('[data-reveal]')].filter((el) => el.getBoundingClientRect().top >= limit);
    if (pending.length === 0) return undefined;

    const reveal = (el) => {
      el.classList.remove('reveal-pending');
      el.classList.add('reveal-in');
      const done = () => el.classList.remove('reveal-in');
      el.addEventListener('transitionend', done, { once: true });
    };
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          io.unobserve(entry.target);
          reveal(entry.target);
        });
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    pending.forEach((el) => {
      el.classList.add('reveal-pending');
      io.observe(el);
    });

    // Impression : tout doit etre visible meme si l'observateur n'a pas declenche.
    const onPrint = () => pending.forEach((el) => el.classList.remove('reveal-pending'));
    window.addEventListener('beforeprint', onPrint);

    return () => {
      window.removeEventListener('beforeprint', onPrint);
      io.disconnect();
      pending.forEach((el) => el.classList.remove('reveal-pending', 'reveal-in'));
    };
  }, [reduced, scopeRef]);
}
