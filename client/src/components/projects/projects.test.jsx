import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import App from '../../App.jsx';
import snapshot from '../../content/projects.snapshot.json';
import { collectTechs, filterProjects, techKey } from './tech.js';

beforeEach(() => {
  localStorage.clear();
  HTMLCanvasElement.prototype.getContext = () => null;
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

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

const cards = () => screen.getAllByRole('article');
const usesReact = (p) => p.stack.some((s) => techKey(s) === 'React');

describe('filtres techno (logique)', () => {
  it('"React 19" est regroupe sous "React"', () => {
    expect(techKey('React 19')).toBe('React');
    expect(collectTechs(snapshot).filter((t) => t === 'React')).toHaveLength(1);
  });
  it('filtre React ne garde que les projets React', () => {
    const res = filterProjects(snapshot, ['React']);
    expect(res.length).toBeGreaterThan(0);
    expect(res.length).toBeLessThan(snapshot.length);
    expect(res.every(usesReact)).toBe(true);
  });
  it('les filtres se combinent en ET', () => {
    const res = filterProjects(snapshot, ['React', 'MongoDB']);
    expect(res.map((p) => p.slug).sort()).toEqual(['cafe-arabesque']);
  });
});

describe('page Projets', () => {
  it('9 projets sans filtre', async () => {
    renderAt('/fr/projects/');
    await screen.findByRole('group', { name: 'Filtrer par technologie' });
    expect(cards()).toHaveLength(9);
  });

  it('un bouton de filtre bascule aria-pressed et ne garde que les projets React', async () => {
    renderAt('/fr/projects/');
    const btn = await screen.findByRole('button', { name: 'React' });
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(btn);
    expect(screen.getByRole('button', { name: /React/ })).toHaveAttribute('aria-pressed', 'true');
    const shown = cards();
    expect(shown).toHaveLength(snapshot.filter(usesReact).length);
    expect(screen.getByRole('status')).toHaveTextContent(`${shown.length} projets affichés`);
    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser les filtres' }));
    expect(cards()).toHaveLength(9);
  });

  it('l etat du filtre vient de l URL (?tech=) et les technos inconnues sont ignorees', async () => {
    renderAt('/fr/projects/?tech=Flutter');
    await screen.findByRole('group', { name: 'Filtrer par technologie' });
    expect(cards()).toHaveLength(2);
    cleanup();
    renderAt('/fr/projects/?tech=Inconnue');
    await screen.findByRole('group', { name: 'Filtrer par technologie' });
    expect(cards()).toHaveLength(9);
  });

  it('etat vide accessible : role=status avec message', async () => {
    renderAt('/fr/projects/?tech=Flutter,React');
    await screen.findByRole('group', { name: 'Filtrer par technologie' });
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/Aucun projet ne combine/);
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });

  it('carte : titre-lien vers le detail, stack et statut en texte', async () => {
    renderAt('/fr/projects/');
    await screen.findByRole('group', { name: 'Filtrer par technologie' });
    const card = cards().find((c) => within(c).queryByRole('link', { name: 'Al Amine' }));
    expect(within(card).getByRole('link', { name: 'Al Amine' })).toHaveAttribute('href', '/fr/projects/al-amine/');
    expect(within(card).getByText('Démo en ligne')).toBeInTheDocument();
    expect(within(card).getByText('PostgreSQL')).toBeInTheDocument();
  });

  it('badge "A completer" pour les projets toConfirm en DEV, absent sinon', async () => {
    renderAt('/fr/projects/');
    await screen.findByRole('group', { name: 'Filtrer par technologie' });
    expect(document.querySelectorAll('[data-provisional="projects.toConfirm"]')).toHaveLength(
      snapshot.filter((p) => p.toConfirm).length,
    );
    cleanup();
    vi.stubEnv('DEV', false);
    renderAt('/fr/projects/');
    await screen.findByRole('group', { name: 'Filtrer par technologie' });
    expect(document.querySelector('[data-provisional]')).toBeNull();
  });

  it('la bascule EN traduit filtres et statuts', async () => {
    renderAt('/fr/projects/');
    await screen.findByRole('group', { name: 'Filtrer par technologie' });
    fireEvent.click(screen.getByRole('link', { name: /Switch to English/ }));
    expect(await screen.findByRole('group', { name: 'Filter by technology' })).toBeInTheDocument();
    expect(screen.getAllByText('Live demo').length).toBeGreaterThan(0);
  });
});

describe('page detail', () => {
  it('affiche probleme / solution / resultat, stack et galerie provisoire', async () => {
    renderAt('/fr/projects/al-amine');
    await screen.findByRole('heading', { level: 1, name: 'Al Amine' });
    for (const h of ['Problème', 'Solution', 'Résultat', 'Technologies utilisées', 'Galerie']) {
      expect(screen.getByRole('heading', { level: 2, name: h })).toBeInTheDocument();
    }
    expect(document.querySelectorAll('[data-gallery-placeholder]').length).toBeGreaterThan(0);
    expect(document.querySelector('[data-provisional="projects.screenshots"]')).not.toBeNull();
  });

  it('slug inconnu -> 404', async () => {
    renderAt('/fr/projects/nope');
    expect(await screen.findByRole('heading', { level: 1, name: 'Page introuvable' })).toBeInTheDocument();
  });

  it('liens externes avec noopener noreferrer et nouvel onglet', async () => {
    renderAt('/fr/projects/al-amine');
    await screen.findByRole('heading', { level: 1, name: 'Al Amine' });
    const demo = screen.getByRole('link', { name: /Voir la démo en ligne/ });
    const repo = screen.getByRole('link', { name: /Code source sur GitHub/ });
    expect(demo).toHaveAttribute('href', 'https://al-amin-nine.vercel.app/');
    expect(repo).toHaveAttribute('href', 'https://github.com/Mohamedademm/AL_amin');
    for (const a of [demo, repo]) {
      expect(a).toHaveAttribute('target', '_blank');
      expect(a.getAttribute('rel')).toMatch(/noopener/);
      expect(a.getAttribute('rel')).toMatch(/noreferrer/);
    }
  });

  it('pas de bouton demo sans url, lien depot present', async () => {
    renderAt('/fr/projects/smart-hand-iot');
    await screen.findByRole('heading', { level: 1, name: 'Smart Hand IoT' });
    expect(screen.queryByRole('link', { name: /démo/i })).toBeNull();
    expect(screen.getByRole('link', { name: /Code source sur GitHub/ })).toBeInTheDocument();
  });

  it('projets voisins : precedent et suivant dans l ordre', async () => {
    renderAt('/fr/projects/smart-hand-iot');
    await screen.findByRole('heading', { level: 1, name: 'Smart Hand IoT' });
    const nav = await screen.findByRole('navigation', { name: 'Autres projets' });
    const hrefs = within(nav).getAllByRole('link').map((a) => a.getAttribute('href'));
    const order = [...snapshot].sort((a, b) => a.order - b.order).map((p) => p.slug);
    expect(hrefs).toEqual([`/fr/projects/${order[order.length - 1]}/`, `/fr/projects/${order[1]}/`]);
  });
});
