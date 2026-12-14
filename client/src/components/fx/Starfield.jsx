import { useEffect, useRef } from 'react';
import { useReducedMotion } from './useReducedMotion.js';

export const STAR_COUNT = 160; // decision A8 (ancien site)
export const MAX_STARS = 220; // plafond, clics compris
export const MAX_DPR = 1.5;
export const MOBILE_MAX_WIDTH = 768; // en dessous : DPR 1
export const FRAME_MS = 1000 / 30; // plafond 30 images/s
const FRAME_TOLERANCE_MS = 2; // ne saute pas une image sur ecran 60 Hz (2 x 16,7 ms)
export const RESIZE_DEBOUNCE_MS = 150;

/** Les etoiles sont en fractions de la surface : seul un changement de largeur justifie d'en retirer d'autres.
 *  Les variations de hauteur (barre d'URL mobile) redimensionnent le canvas sans regenerer. */
export function shouldRegenerate(prevWidth, nextWidth) {
  return prevWidth !== nextWidth;
}

/** Nombre d'etoiles : fixe (160), 0 sans surface. */
export function computeStarCount(width, height) {
  return width > 0 && height > 0 ? STAR_COUNT : 0;
}

function makeStar(x = Math.random(), y = Math.random()) {
  return {
    x,
    y,
    r: 1, // taille 1 (ancien site)
    a: 0.3 + Math.random() * 0.7,
    s: 0.002 + Math.random() * 0.002, // derive vers la droite (fraction de la largeur / s, ~ .05 px/image)
    p: Math.random() * Math.PI * 2, // phase du clignotement
    f: 0.8 + Math.random() * 1.6, // vitesse du clignotement (rad/s)
  };
}

function makeStars(count) {
  return Array.from({ length: count }, () => makeStar());
}

export default function Starfield({ className = '' }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return undefined;

    let w = 0;
    let h = 0;
    let stars = [];
    let raf = 0;
    let last = 0;
    let clock = 0; // secondes cumulees (clignotement)
    let color = 'white';
    let light = false;
    let haloA = 'white';
    let haloB = 'white';

    const readPalette = () => {
      const css = getComputedStyle(document.documentElement);
      const get = (n, fallback) => css.getPropertyValue(n).trim() || fallback;
      light = document.documentElement.getAttribute('data-theme') === 'light';
      // Clair : etoiles indigo (lisibles sur fond pale) + halo violet -> indigo ; sombre : etoiles couleur du texte.
      color = light ? get('--color-indigo', 'blue') : get('--color-text', 'white');
      haloA = get('--color-accent', 'white');
      haloB = get('--color-indigo', 'white');
    };

    const resize = () => {
      const prevW = w;
      w = canvas.clientWidth || window.innerWidth;
      const dpr = Math.min(window.devicePixelRatio || 1, w < MOBILE_MAX_WIDTH ? 1 : MAX_DPR);
      h = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!stars.length || shouldRegenerate(prevW, w)) stars = makeStars(computeStarCount(w, h));
      draw();
    };

    let timer = 0;
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(resize, RESIZE_DEBOUNCE_MS);
    };

    function draw() {
      ctx.clearRect(0, 0, w, h);
      const g = light && ctx.createLinearGradient ? ctx.createLinearGradient(0, 0, w, h) : null;
      if (g) {
        g.addColorStop(0, haloA);
        g.addColorStop(1, haloB);
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.fillStyle = color;
      for (const s of stars) {
        const blink = 0.65 + 0.35 * Math.sin(clock * s.f + s.p);
        ctx.globalAlpha = (light ? 0.55 + s.a * 0.45 : s.a) * blink;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, light ? s.r * 1.5 : s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    const tick = (t) => {
      if (last && t - last < FRAME_MS - FRAME_TOLERANCE_MS) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const dt = last ? Math.min((t - last) / 1000, 0.1) : 0;
      last = t;
      clock += dt;
      for (const s of stars) {
        s.x += s.s * dt;
        if (s.x > 1) s.x = 0;
      }
      draw();
      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (raf || reduced) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
    const onClick = (e) => {
      if (stars.length >= MAX_STARS || !w || !h) return;
      const x = Math.min(1, Math.max(0, e.clientX / w));
      const y = Math.min(1, Math.max(0, e.clientY / h));
      if (Number.isFinite(x) && Number.isFinite(y)) stars.push(makeStar(x, y));
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    readPalette();
    resize();
    window.addEventListener('resize', onResize);
    const themeObserver = typeof MutationObserver === 'function' ? new MutationObserver(() => { readPalette(); draw(); }) : null;
    themeObserver?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (!reduced) {
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('click', onClick);
      if (!document.hidden) start();
    }

    return () => {
      stop();
      clearTimeout(timer);
      themeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('click', onClick);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [reduced]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 -z-10 h-full w-full ${className}`.trim()}
      style={{ pointerEvents: 'none' }}
    />
  );
}
