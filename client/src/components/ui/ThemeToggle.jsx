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
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

/** Bascule sombre/clair, memorisee dans localStorage et appliquee via data-theme sur <html>. */
export default function ThemeToggle({ labelToLight = 'Passer au theme clair', labelToDark = 'Passer au theme sombre', className }) {
  const [theme, setTheme] = useState(initial);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const dark = theme === 'dark';
  return (
    <button
      type="button"
      aria-label={dark ? labelToLight : labelToDark}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      className={clsx(
        'inline-flex min-h-touch min-w-touch items-center justify-center rounded-full border border-border bg-surface text-text transition-colors duration-fast hover:border-accent',
        className,
      )}
    >
      {dark ? <Sun aria-hidden="true" size={20} /> : <Moon aria-hidden="true" size={20} />}
    </button>
  );
}
