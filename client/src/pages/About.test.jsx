import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import { SKILL_GROUPS, KNOWN_PROFILE_TECHS } from '../components/about/skills.js';
import snapshot from '../content/projects.snapshot.json';
import { PROVISIONAL } from '../content/provisional.js';
import { CATALOG } from '../i18n/catalog.js';
import { I18nProvider } from '../i18n/I18nContext.jsx';
import About from './About.jsx';

beforeEach(() => {
  localStorage.clear();
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: q.includes('reduce'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const renderAbout = () =>
  render(
    <I18nProvider>
      <MemoryRouter initialEntries={['/fr/about/']}>
        <About />
      </MemoryRouter>
    </I18nProvider>,
  );

const normalize = (s) => s.toLowerCase().replace(/\.js$/, '').replace(/\s*\d+$/, '').replace(/\s+/g, '');

describe('About', () => {
  it('un seul h1 et hierarchie h2 > h3', () => {
    renderAbout();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName('À propos');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Compétences', 'Parcours']);
    expect(screen.getAllByRole('heading', { level: 3 }).length).toBeGreaterThanOrEqual(8);
  });

  it('competences groupees : front, back, base, outils, mobile/IoT', () => {
    renderAbout();
    const labels = ['Front-end', 'Back-end', 'Bases de données', 'Outils', 'Mobile et IoT'];
    labels.forEach((name) => {
      const group = screen.getByRole('region', { name });
      expect(within(group).getAllByRole('listitem').length).toBeGreaterThan(0);
    });
    expect(SKILL_GROUPS.map((g) => g.id)).toEqual(['front', 'back', 'data', 'tools', 'mobile']);
  });

  it('chaque competence est une techno du profil ou de la stack d un projet du seed', () => {
    const known = new Set([...KNOWN_PROFILE_TECHS, ...snapshot.flatMap((p) => p.stack)].map(normalize));
    const unknown = SKILL_GROUPS.flatMap((g) => g.items).filter((n) => !known.has(normalize(n)));
    expect(unknown).toEqual([]);
  });

  it('les technos du profil sont toutes presentes', () => {
    const shown = new Set(SKILL_GROUPS.flatMap((g) => g.items));
    KNOWN_PROFILE_TECHS.forEach((n) => expect(shown.has(n), n).toBe(true));
  });

  it('A propos n affiche aucune annee ni nom d employeur', () => {
    const { container } = renderAbout();
    const text = container.textContent;
    expect(text).not.toMatch(/\b(19|20)\d{2}\b/);
    expect(text).not.toMatch(/@/);
    const employerLike = /\b(chez|at|société|company|entreprise|université|university)\b/i;
    for (const lang of Object.keys(CATALOG)) {
      for (const [k, v] of Object.entries(CATALOG[lang].about)) {
        if (k.startsWith('provisional.')) {
          expect(v, `${k} (${lang})`).not.toMatch(/\d|@/);
          expect(v, `${k} (${lang})`).not.toMatch(employerLike);
        }
      }
    }
    snapshot.forEach((p) => expect(text).not.toContain(p.title.fr));
  });

  it('chaque bloc provisoire de A propos porte son badge en DEV (et aucun en production)', () => {
    const { container, unmount } = renderAbout();
    const ids = PROVISIONAL.filter((e) => e.page === 'about').map((e) => e.id);
    expect(ids.length).toBe(6);
    ids.forEach((id) => expect(container.querySelector(`[data-provisional="${id}"]`), id).not.toBeNull());
    unmount();
    vi.stubEnv('DEV', false);
    expect(renderAbout().container.querySelector('[data-provisional]')).toBeNull();
  });

  it('la photo est un emplacement reserve nomme, pas une image inventee', () => {
    const { container } = renderAbout();
    expect(screen.getByRole('img', { name: 'Photo de profil (emplacement réservé)' })).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
  });
});
