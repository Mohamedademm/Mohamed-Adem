import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Moon, Sun } from 'lucide-react';

export const THEME_KEY = 'theme';

function initial() {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    /* stockage indisponible */
  }
  try {
    if (window.matchMedia?.('(prefers-color-scheme: light)').matches) return 'light';
  } catch {
    /* matchMedia indisponible */
  }
  return 'dark';
}

/** Bascule sombre/clair, memorisee dans localStorage et appliquee via data-theme sur <html>. */
export default function ThemeToggle({ labelToLight = 'Passer au theme clair', labelToDark = 'Passer au theme sombre', className }) {
  // Premier rendu = sombre (celui du HTML prerendu) ; le theme memorise est lu au montage, jamais au rendu.
  const [theme, setTheme] = useState('dark');

  useEffect(() => {
    const t = initial();
    document.documentElement.dataset.theme = t;
    setTheme(t);
  }, []);

  const apply = (next) => {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* ignore */
    }
  };

  const dark = theme === 'dark';
  return (
    <button
      type="button"
      aria-label={dark ? labelToLight : labelToDark}
      onClick={() => apply(dark ? 'light' : 'dark')}
      className={clsx(
        'inline-flex min-h-touch min-w-touch items-center justify-center rounded-full border border-border bg-surface text-text transition-colors duration-fast hover:border-accent',
        className,
      )}
    >
      {dark ? <Sun aria-hidden="true" size={20} /> : <Moon aria-hidden="true" size={20} />}
    </button>
  );
}
