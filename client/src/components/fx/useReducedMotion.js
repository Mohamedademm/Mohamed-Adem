import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

/** True when the user asked the OS/browser for reduced motion. Reacts to changes. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(true); // jamais lu au rendu (prerendu / hydratation) : prudent (aucune animation) jusqu'au montage, qui lit la vraie valeur
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      setReduced(false);
      return undefined;
    }
    const mql = window.matchMedia(QUERY);
    const onChange = (e) => setReduced(e.matches);
    setReduced(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return reduced;
}
