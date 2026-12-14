// @vitest-environment node
// T8.5 : budget de JS initial (gzip) par route, mesure sur un vrai build dans un dossier temporaire.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const KB = 1000;
// Plafonds en octets gzip (marge ~4 % sur la mesure du 2026-12 ; un import lourd dans l'entree les depasse).
const BUDGET = { entry: 100 * KB, '/': 110 * KB, '/about': 105 * KB, '/contact': 106 * KB };
const ROUTES = { '/': 'src/pages/Home.jsx', '/about': 'src/pages/About.jsx', '/contact': 'src/pages/Contact.jsx' };

let outDir;
let manifest;
const gz = (file) => gzipSync(readFileSync(join(outDir, file))).length;
// Fermeture des imports STATIQUES (les dynamicImports ne comptent pas dans le JS initial).
const closure = (keys) => {
  const seen = new Set();
  const walk = (k) => {
    if (seen.has(k)) return;
    seen.add(k);
    for (const i of manifest[k].imports || []) walk(i);
  };
  keys.forEach(walk);
  return [...seen];
};
const jsFiles = (keys) => keys.map((k) => manifest[k].file).filter((f) => f.endsWith('.js'));
const total = (files) => files.reduce((s, f) => s + gz(f), 0);

beforeAll(async () => {
  outDir = mkdtempSync(join(tmpdir(), 'budget-'));
  // vitest fixe NODE_ENV=test : sans cela React serait embarque en version developpement (taille fausse).
  const prev = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    await build({ root, mode: 'production', logLevel: 'silent', build: { outDir, emptyOutDir: true, manifest: true } });
  } finally {
    process.env.NODE_ENV = prev;
  }
  manifest = JSON.parse(readFileSync(join(outDir, '.vite', 'manifest.json'), 'utf8'));
}, 180000);
afterAll(() => outDir && rmSync(outDir, { recursive: true, force: true }));

describe('budget JS initial', () => {
  it('budget JS initial par route : entree', () => {
    const t = total(jsFiles(closure(['index.html'])));
    expect(t).toBeLessThanOrEqual(BUDGET.entry);
  });

  for (const [route, key] of Object.entries(ROUTES)) {
    it(`budget JS initial par route : ${route}`, () => {
      const t = total(jsFiles(closure(['index.html', key])));
      expect(t).toBeLessThanOrEqual(BUDGET[route]);
    });
  }

  it('gsap reste hors du JS initial', () => {
    for (const key of ['index.html', ...Object.values(ROUTES)])
      expect(closure([key]).filter((k) => /node_modules\/(gsap|@gsap)/.test(k)), key).toEqual([]);
  });

  it('react/router sont dans un chunk vendor separe', () => {
    expect(jsFiles(closure(['index.html'])).some((f) => /vendor-react/.test(f))).toBe(true);
  });
});
