import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../fx/useReducedMotion.js';
import { useT } from '../../i18n/useT.js';

const TYPE_MS = 80;
const HOLD_MS = 1600;

/** Texte tape : libelles saisis dans l'admin. Reduced-motion et prerendu : premier libelle statique.
 *  Les lecteurs d'ecran recoivent la liste complete une fois (la partie animee est aria-hidden).
 *  WCAG 2.2.2 : l'animation dure plus de 5 s, un bouton pause/lecture permet de l'arreter. */
export default function TypedText({ items, className = '' }) {
  const reduced = useReducedMotion();
  const t = useT('home');
  const list = items.filter((s) => typeof s === 'string' && s.length > 0);
  const key = list.join('\u0000');
  const [state, setState] = useState({ i: 0, n: null });
  const [paused, setPaused] = useState(false);
  const pos = useRef({ i: 0, n: 0 });

  useEffect(() => {
    pos.current = { i: 0, n: 0 };
  }, [key]);

  useEffect(() => {
    if (reduced || paused || list.length === 0) return undefined;
    let timer;
    const tick = () => {
      const p = pos.current;
      setState({ i: p.i, n: p.n });
      if (p.n < list[p.i].length) {
        p.n += 1;
        timer = setTimeout(tick, TYPE_MS);
      } else {
        timer = setTimeout(() => {
          p.i = (p.i + 1) % list.length;
          p.n = 0;
          tick();
        }, HOLD_MS);
      }
    };
    tick();
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, paused, key]);

  if (list.length === 0) return null;
  const shown = reduced || state.n === null ? list[0] : (list[state.i] ?? list[0]).slice(0, state.n);
  return (
    <span className={`block min-h-[1.6em] ${className}`}>
      <span className="sr-only">{list.join(', ')}</span>
      <span aria-hidden="true" data-typed>
        {shown}
      </span>
      {reduced ? null : (
        <button
          type="button"
          aria-pressed={paused}
          onClick={() => setPaused((v) => !v)}
          className="ml-2 rounded border border-border px-2 text-sm text-muted focus-visible:outline focus-visible:outline-2"
        >
          {paused ? t('typed.play') : t('typed.pause')}
        </button>
      )}
    </span>
  );
}
