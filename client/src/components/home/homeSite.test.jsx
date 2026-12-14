import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import '@testing-library/jest-dom/vitest';
import { SiteProvider } from '../../content/SiteContext.jsx';
import { I18nProvider } from '../../i18n/I18nContext.jsx';
import Home from '../../pages/Home.jsx';

const src = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(src, p), 'utf8');

const SITE = {
  profile: { name: 'DUPONT Jeanne', headline: { fr: 'Titre FR', en: 'Title EN' } },
  home: {
    greeting: { fr: 'Salut !', en: 'Hey!' },
    intro: [{ fr: 'Premier paragraphe FR', en: 'First paragraph EN' }, { fr: 'Second FR', en: 'Second EN' }],
    typed: [{ fr: 'Role un', en: 'Role one' }, { fr: 'Role deux', en: 'Role two' }],
  },
  social: [
    { id: 'ig', label: 'Insta', url: 'https://www.instagram.com/x?igsh=ABC&utm_source=qr&ok=1', order: 0 },
    { id: 'bad', label: 'Mauvais', url: 'javascript:alert(1)', order: 1 },
  ],
  contact: { city: 'Ville-Test' },
};

const setReduced = (reduced) => {
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: reduced && q.includes('reduce'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
};

const renderHome = (site = SITE) =>
  render(
    <I18nProvider>
      <MemoryRouter>
        <SiteProvider value={site}>
          <Home />
        </SiteProvider>
      </MemoryRouter>
    </I18nProvider>,
  );

beforeEach(() => {
  localStorage.clear();
  setReduced(true);
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Accueil alimente par le contenu du site (T9.9)', () => {
  it('nom, introduction et ville viennent du SiteContext', () => {
    renderHome();
    expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName('DUPONT Jeanne');
    expect(screen.getByText('Premier paragraphe FR')).toBeInTheDocument();
    expect(screen.getByText('Second FR')).toBeInTheDocument();
    expect(screen.getByText('Salut !')).toBeInTheDocument();
  });

  it('texte tape : en reduced-motion le premier libelle saisi est statique, tous sont lisibles', () => {
    renderHome();
    expect(screen.getAllByText(/Role un/).length).toBeGreaterThan(0);
    expect(document.body.textContent).toContain('Role deux');
  });

  it('texte tape : sans reduced-motion le texte s anime (change avec le temps)', () => {
    vi.useFakeTimers();
    setReduced(false);
    const { container } = renderHome();
    const typed = () => container.querySelector('[data-typed]').textContent;
    const seen = new Set();
    for (let i = 0; i < 60; i += 1) {
      act(() => vi.advanceTimersByTime(100));
      seen.add(typed());
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  it('aucun "Freelancer" ni "Open Source Contributor" en dur', () => {
    const files = [
      ...readdirSync(join(src, 'components/home')).filter((f) => !f.includes('.test.')).map((f) => `components/home/${f}`),
      'pages/Home.jsx',
      'pages/Contact.jsx',
      'locales/home.fr.js',
      'locales/home.en.js',
      'locales/contact.fr.js',
      'locales/contact.en.js',
    ];
    for (const f of files) expect(read(f), f).not.toMatch(/Freelancer|Open Source Contributor|BEN AMARA|Monastir/);
  });

  it('liens sociaux sans igsh ni utm_, et javascript: ecarte', () => {
    const { container } = renderHome();
    const section = screen.getByRole('region', { name: 'Retrouvez-moi en ligne' });
    const links = within(section).getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', 'https://www.instagram.com/x?ok=1');
    expect(container.innerHTML).not.toMatch(/igsh|utm_/);
  });

  it('intro vide : aucun texte provisoire, la page reste complete', () => {
    const { container } = renderHome({ ...SITE, home: { ...SITE.home, intro: [] } });
    expect(container.querySelector('[data-provisional="home.intro"]')).toBeNull();
  });
});
