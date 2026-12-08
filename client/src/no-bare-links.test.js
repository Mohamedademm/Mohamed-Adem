// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('.', import.meta.url));
// Hors perimetre : admin (hors prefixe de langue), tests, demo dev, Nav (composant du design system : recoit ses href deja localises).
const IGNORED = (rel) => rel.startsWith('admin/') || /\.test\.|(^|\/)e2e\//.test(rel) || rel === 'pages/DesignDemo.jsx' || rel === 'components/ui/Nav.jsx';

function files(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.jsx?$/.test(n) ? [p] : [];
  });
}
const sources = files(SRC)
  .map((p) => ({ rel: relative(SRC, p).replaceAll('\\', '/'), text: readFileSync(p, 'utf8') }))
  .filter((f) => !IGNORED(f.rel));

describe('liens internes publics localises', () => {
  it('aucun to="/..." litteral ni Link de react-router-dom hors LocalizedLink', () => {
    const bad = [];
    for (const { rel, text } of sources) {
      if (/\bto=(?:"\/|'\/|\{`\/|\{'\/|\{"\/)/.test(text)) bad.push(`${rel}: to= litteral`);
      const localizes = /(?:localize|switchLangPath)[(]/.test(text) || rel === 'i18n/LocalizedLink.jsx'; // Link brut tolere seulement si le chemin est localise ici
      if (!localizes && /import\s*\{[^}]*\b(Link|NavLink|Navigate)\b[^}]*\}\s*from 'react-router-dom'/.test(text)) bad.push(`${rel}: Link brut`);
      if (/\bnavigate\(\s*['"`]\//.test(text)) bad.push(`${rel}: navigate litteral`);
    }
    expect(bad).toEqual([]);
  });

  it('aucun href litteral vers une page du site hors NavButton (qui localise)', () => {
    const bad = [];
    for (const { rel, text } of sources) {
      for (const m of text.matchAll(/<(?!NavButton)\w+[^>]*\bhref=(?:"(\/[^"]*)"|\{`(\/[^`]*)`\})/g)) bad.push(`${rel}: ${m[1] ?? m[2]}`);
    }
    expect(bad).toEqual([]);
  });

  it('NavButton, LocalizedLink et Layout passent par useLocalePath', () => {
    for (const f of ['components/home/NavButton.jsx', 'i18n/LocalizedLink.jsx', 'layout/Layout.jsx']) expect(sources.find((s) => s.rel === f)?.text, f).toContain('useLocalePath');
  });
});
