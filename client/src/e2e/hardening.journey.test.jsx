import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';

vi.setConfig({ testTimeout: 30000 });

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
  vi.resetModules();
});

const SLOW = { timeout: 15000 }; // premiere transformation des chunks a froid
const renderAt = async (path) => {
  const { default: App } = await import('../App.jsx');
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
};

describe('routes lazy', () => {
  it('chargement de route : zone role=status accessible (texte pour lecteur d ecran), puis la page', async () => {
    await renderAt('/fr/about');
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(status).toHaveTextContent('Chargement…');
    expect(await screen.findByRole('heading', { level: 1 }, SLOW)).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('chaque page est un import dynamique (aucun import statique de pages dans App.jsx)', async () => {
    const src = (await import('../App.jsx?raw')).default;
    expect(src).not.toMatch(/^import \w+ from '\.\/pages\//m);
    expect(src.match(/lazy\(\(\) => import\('\.\/pages\//g).length).toBeGreaterThanOrEqual(7);
  });
});

describe('/design reserve au developpement', () => {
  it('DEV : la page de demonstration existe', async () => {
    await renderAt('/design');
    expect(await screen.findByRole('heading', { level: 1 }, SLOW)).toBeInTheDocument();
    expect(screen.queryByText('Page introuvable')).toBeNull();
  });

  it('hors DEV : /design est une 404 (route absente)', async () => {
    vi.stubEnv('DEV', false);
    await renderAt('/design');
    expect(await screen.findByText('Page introuvable', {}, SLOW)).toBeInTheDocument();
  });
});

describe('prefixe "Texte provisoire" reserve a DEV', () => {
  it('DEV : prefixe present sur une fiche projet (contenu a confirmer)', async () => {
    await renderAt('/fr/projects/cafe-arabesque/');
    expect((await screen.findAllByText(/^Texte provisoire : /, {}, SLOW)).length).toBeGreaterThan(0);
  });

  it('hors DEV : texte sans prefixe sur toutes les pages provisoires', async () => {
    vi.stubEnv('DEV', false);
    for (const path of ['/fr/', '/fr/about/', '/fr/projects/cafe-arabesque/', '/en/about/']) {
      const { container, unmount } = await renderAt(path);
      await screen.findByRole('heading', { level: 1 }, SLOW);
      await new Promise((r) => setTimeout(r, 30));
      expect(container.textContent, path).not.toMatch(/Texte provisoire|Placeholder text/i);
      unmount();
    }
  });
});

describe('Seo de la page projet pendant le chargement', () => {
  it('titre et robots definis des le chargement (noindex), puis metas du projet', async () => {
    // Slug absent du snapshot (projet cree depuis l'admin) : pas de premier rendu synchrone, donc un vrai etat de chargement.
    const fresh = { slug: 'nouveau-cafe', order: 99, title: { fr: 'Café neuf', en: 'New cafe' }, summary: { fr: 'Résumé', en: 'Summary' }, stack: ['React'] };
    const pending = [];
    vi.stubGlobal('fetch', vi.fn((url) => new Promise((res) => pending.push(() => res(new Response(JSON.stringify(String(url).endsWith('/api/projects') ? { items: [fresh] } : { project: fresh }), { status: 200 }))))));
    await renderAt('/fr/projects/nouveau-cafe');
    await screen.findByText('Chargement du projet…', {}, SLOW);
    const robots = () => document.head.querySelector('meta[name="robots"]')?.getAttribute('content');
    expect(document.title).toMatch(/Projets/);
    expect(robots()).toBe('noindex, follow');
    pending.forEach((f) => f());
    await screen.findByRole('heading', { level: 1, name: /Café neuf/ }, SLOW);
    await vi.waitFor(() => expect(robots()).toBe('index, follow'));
    expect(document.title).not.toMatch(/^Projets/);
  });
});
