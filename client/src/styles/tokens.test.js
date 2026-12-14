import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, 'tokens.css'), 'utf8');

function block(selectorRe) {
  const m = css.match(new RegExp(`${selectorRe}\\s*\\{([^}]*)\\}`));
  if (!m) throw new Error(`bloc introuvable: ${selectorRe}`);
  const vars = {};
  for (const [, k, val] of m[1].matchAll(/--([\w-]+):\s*([^;]+);/g)) vars[k] = val.trim();
  return vars;
}

const dark = block(String.raw`:root,\s*:root\[data-theme='dark'\]`);
const common = block(String.raw`\n:root`);
const light = { ...dark, ...block(String.raw`:root\[data-theme='light'\]`) };

function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  const w = [0.2126, 0.7152, 0.0722];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map((c) => c / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((a, c, i) => a + c * w[i], 0);
}
function ratio(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const themes = { dark, light };

describe('tokens', () => {
  for (const [name, t] of Object.entries(themes)) {
    it(`body text contrast >= 4.5 (${name})`, () => {
      for (const bg of ['color-bg', 'color-bg-elevated', 'color-surface']) {
        expect(ratio(t['color-text'], t[bg]), `text/${bg}`).toBeGreaterThanOrEqual(4.5);
        expect(ratio(t['color-text-muted'], t[bg]), `muted/${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    });
    it(`accent, indigo, focus and borders >= 3 on background (${name})`, () => {
      for (const k of ['color-accent', 'color-indigo', 'color-focus', 'color-border']) {
        expect(ratio(t[k], t['color-bg']), k).toBeGreaterThanOrEqual(3);
      }
      // Les bordures bordent aussi des composants poses sur la surface (Tag, Card).
      expect(ratio(t['color-border'], t['color-surface']), 'border/surface').toBeGreaterThanOrEqual(3);
    });
    it(`accent-contrast text on accent >= 4.5 (${name})`, () => {
      expect(ratio(t['color-accent-contrast'], t['color-accent'])).toBeGreaterThanOrEqual(4.5);
    });
    it(`state colors readable as text on background >= 4.5 (${name})`, () => {
      for (const k of ['success', 'warning', 'danger', 'info']) {
        expect(ratio(t[`color-${k}`], t['color-bg']), k).toBeGreaterThanOrEqual(4.5);
        expect(ratio(t[`color-${k}`], t['color-surface']), `${k}/surface`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it('dark accent is the brand #c770f0', () => {
    expect(dark['color-accent'].toLowerCase()).toBe('#c770f0');
  });

  it('declares fonts with font-display swap and no remote font', () => {
    const base = readFileSync(join(here, 'base.css'), 'utf8');
    expect(base).toMatch(/font-display:\s*swap/);
    expect(base).not.toMatch(/https?:\/\//);
    expect(common['font-display']).toMatch(/Space Grotesk/);
    expect(common['font-body']).toMatch(/Inter/);
  });

  it('fonts: woff2 files exist when referenced, otherwise the system stack is documented', () => {
    const base = readFileSync(join(here, 'base.css'), 'utf8');
    const urls = [...base.matchAll(/url\(['"]?([^'")]+\.woff2)['"]?\)/g)].map((m) => m[1]);
    if (urls.length) {
      for (const u of urls) expect(existsSync(join(here, '../../public', u.replace(/^\//, ''))), u).toBe(true);
    } else {
      // Aucun woff2 : l'etat doit etre explicite (accord de telechargement en attente) et la pile systeme presente.
      expect(base).toMatch(/aucun fichier telecharge/);
      expect(common['font-display']).toMatch(/system-ui/);
      expect(common['font-body']).toMatch(/system-ui/);
    }
  });

  it('no hardcoded hex outside tokens.css', () => {
    const root = resolve(here, '../..');
    const files = [];
    const walk = (d) => {
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(css|jsx?|html)$/.test(f) && !/\.test\./.test(f) && f !== 'tokens.css') files.push(p);
      }
    };
    walk(join(root, 'src'));
    files.push(join(root, 'tailwind.config.js'), join(root, 'index.html'));
    const offenders = files.filter((f) => /#[0-9a-fA-F]{3,8}\b/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  // T8.8 : base CSS (contraste fort, forced-colors, ergonomie)
  describe('base.css T8.8', () => {
    const t88 = () => {
      const base = readFileSync(join(here, 'base.css'), 'utf8');
      const m = base.match(/\/\* T8\.8 debut[^*]*\*\/([\s\S]*?)\/\* T8\.8 fin \*\//);
      expect(m, 'section T8.8 delimitee').not.toBeNull();
      return m[1];
    };
    it('contient les regles forced-colors', () => {
      const s = t88();
      expect(s).toMatch(/@media \(forced-colors: active\)/);
      expect(s).toMatch(/forced-color-adjust|ButtonText|CanvasText|Highlight/);
    });
    it('contient touch-action manipulation, tabular-nums et prefers-contrast au bon selecteur', () => {
      const s = t88();
      expect(s).toMatch(/touch-action:\s*manipulation/);
      expect(s).toMatch(/tabular-nums/);
      // En-tete non fixe : aucun decalage d'ancre (ancien doublon scroll-padding + scroll-margin = 10 rem).
      expect(s).not.toMatch(/scroll-(margin|padding)-top/);
      expect(s).not.toMatch(/overscroll-behavior/);
      // Specificite >= celle de :root[data-theme='dark'|'light'] de tokens.css, sinon la regle est morte.
      expect(s).toMatch(/prefers-contrast: more\)[^{]*\{\s*:root\[data-theme\]/);
      expect(s).toMatch(/@media \(prefers-contrast: more\)/);
    });
    it('Button a une bordure transparente (visible en forced-colors) pour chaque variante', async () => {
      const src = readFileSync(join(here, '../components/ui/Button.jsx'), 'utf8');
      expect(src).toMatch(/inline-flex[^']*\bborder\b/);
      expect(src).toMatch(/primary:[^\n]*border-transparent/);
      expect(src).toMatch(/ghost:[^\n]*border-transparent/);
      expect(src).toMatch(/secondary:[^\n]*border-border/);
    });
  });
});
