import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import App from '../App.jsx';
import snapshot from '../content/projects.snapshot.json';
import { PROVISIONAL } from '../content/provisional.js';

beforeEach(() => {
  localStorage.clear();
  HTMLCanvasElement.prototype.getContext = () => null;
  window.scrollTo = vi.fn();
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: q.includes('reduce'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const PAGES = ['/fr/', '/fr/about/', '/fr/projects/', '/fr/contact/', ...snapshot.map((p) => `/fr/projects/${p.slug}/`)];
const declared = new Set(PROVISIONAL.map((e) => e.id));

/** Rend la route, attend son h1 et renvoie les ids de badges visibles. */
async function badgesAt(path) {
  const { unmount } = render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  await screen.findByRole('heading', { level: 1 });
  // Les composants de page chargent leurs donnees (snapshot) : laisser le rendu se stabiliser.
  await screen.findAllByRole('heading');
  const ids = [...document.querySelectorAll('[data-provisional]')].map((el) => el.getAttribute('data-provisional'));
  unmount();
  return ids;
}

describe('garde parcours : textes provisoires', () => {
  it('en DEV, chaque badge affiche sur chaque page est declare dans provisional.js', async () => {
    vi.stubEnv('DEV', true);
    for (const path of PAGES) {
      for (const id of await badgesAt(path)) expect(declared.has(id), `${id} sur ${path}`).toBe(true);
    }
  });

  it('en DEV, chaque entree de provisional.js est visible quelque part dans le parcours du site', async () => {
    vi.stubEnv('DEV', true);
    const seen = new Set();
    for (const path of PAGES) for (const id of await badgesAt(path)) seen.add(id);
    const unseen = [...declared].filter((id) => !seen.has(id));
    expect(unseen).toEqual([]);
  });

  it('hors DEV (production) : aucun badge, sur aucune page', async () => {
    vi.stubEnv('DEV', false);
    for (const path of PAGES) expect(await badgesAt(path), path).toEqual([]);
  });
});
