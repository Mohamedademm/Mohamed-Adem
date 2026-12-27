// T6.1 : le HTML produit par entry-server s'hydrate sans avertissement ; le premier rendu ne lit aucun etat du navigateur.
import { StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { act } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';
import Starfield from './components/fx/Starfield.jsx';
import ThemeToggle from './components/ui/ThemeToggle.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// Asynchrone : un processus lance en synchrone bloque le worker Vitest ("Timeout calling onTaskUpdate" sous charge).
const runNode = (args, options = {}) =>
  new Promise((resolve) => {
    execFile(process.execPath, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options }, (error, stdout, stderr) =>
      resolve({ status: error ? (error.code ?? 1) : 0, stdout, stderr }),
    );
  });
let root;
let errors;
let spy;

beforeEach(() => {
  errors = [];
  spy = vi.spyOn(console, 'error').mockImplementation((...a) => errors.push(a.map(String).join(' ')));
  localStorage.clear();
  window.scrollTo = vi.fn(); // jsdom : non implemente
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null); // jsdom : pas de canvas
  document.documentElement.dataset.theme = 'dark';
});
afterEach(() => {
  if (root) act(() => root.unmount());
  root = null;
  spy.mockRestore();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

// Le serveur est un vrai processus Node (bundle SSR reel) : les contextes React du rendu serveur ne fuient pas dans le test.
const URLS = ['/fr/', '/en/projects/', '/fr/projects/smart-hand-iot/', '/fr/about/', '/fr/projects/'];
let server;
let tmp;
let serverHtml;
beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'hydrate-ssr-'));
  const lib = (f) => join(process.cwd(), '..', 'scripts', f); // vitest tourne depuis client/
  server = await runNode([lib('lib/ssr-child.mjs'), pathToFileURL(lib('prerender.mjs')).href, JSON.stringify(URLS), tmp]);
  if (server.status !== 0) throw new Error(server.stderr);
  serverHtml = JSON.parse(server.stdout);
}, 120000);
afterAll(() => tmp && rmSync(tmp, { recursive: true, force: true }));

async function hydrate(url, { before } = {}) {
  const html = serverHtml[url.split('?')[0]];
  document.body.innerHTML = `<div id="root">${html}</div>`;
  before?.();
  window.history.pushState({}, '', url);
  await act(async () => {
    root = hydrateRoot(
      document.getElementById('root'),
      <StrictMode>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </StrictMode>,
      { onRecoverableError: (e) => errors.push(`recoverable: ${e?.message}`) },
    );
    await new Promise((r) => setTimeout(r, 80)); // laisse les chunks lazy se resoudre DANS act
  });
  return html;
}

describe('hydratation', () => {
  it('hydrater le HTML serveur ne produit aucun avertissement', async () => {
    for (const url of ['/fr/', '/en/projects/', '/fr/projects/smart-hand-iot/']) {
      const html = await hydrate(url);
      expect(html, url).toMatch(/<h1/);
      expect(document.querySelectorAll('h1'), url).toHaveLength(1);
      expect(errors, url).toEqual([]);
      act(() => root.unmount());
      root = null;
    }
  });

  it('theme clair memorise : l hydratation reste sans avertissement (etat lu apres le montage)', async () => {
    await hydrate('/fr/about/', { before: () => localStorage.setItem('theme', 'light') });
    expect(errors).toEqual([]);
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('filtre ?tech= dans l URL : meme premier rendu que le HTML statique', async () => {
    await hydrate('/fr/projects/?tech=React');
    expect(errors).toEqual([]);
  });
});

describe('premier rendu pur', () => {
  it('ne lit ni matchMedia ni localStorage au rendu', () => {
    const mm = vi.fn(() => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal('matchMedia', mm);
    window.matchMedia = mm;
    localStorage.setItem('theme', 'light');
    const get = vi.spyOn(Storage.prototype, 'getItem');
    renderToString(
      <>
        <Starfield />
        <ThemeToggle />
      </>,
    );
    expect(mm).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
    get.mockRestore();
  });
});
