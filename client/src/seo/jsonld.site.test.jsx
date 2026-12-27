import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SiteProvider } from '../content/SiteContext.jsx';
import { I18nProvider } from '../i18n/I18nContext.jsx';
import Home from '../pages/Home.jsx';
import { personLd } from './jsonld.js';

afterEach(cleanup);

const site = {
  profile: { name: 'DUPONT Jeanne', headline: { fr: 'Titre', en: 'Title' } },
  skills: [],
  social: [
    { id: 'b', label: 'B', url: 'https://exemple.test/b', order: 2 },
    { id: 'x', label: 'Mauvais', url: 'javascript:alert(1)', order: 1 },
    { id: 'a', label: 'A', url: 'https://exemple.test/a', order: 0 },
  ],
};

describe('jsonld : sameAs depuis le contenu du site', () => {
  it('personLd(site) : liens du site, filtres et tries', () => {
    expect(personLd(site).sameAs).toEqual(['https://exemple.test/a', 'https://exemple.test/b']);
  });

  it('Home : le JSON-LD du head suit les liens du site', () => {
    window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: q.includes('reduce'), media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    render(
      <I18nProvider lang="fr">
        <MemoryRouter>
          <SiteProvider value={site}>
            <Home />
          </SiteProvider>
        </MemoryRouter>
      </I18nProvider>,
    );
    const [ld] = JSON.parse(document.head.querySelector('script[type="application/ld+json"]').textContent);
    expect(ld.sameAs).toEqual(['https://exemple.test/a', 'https://exemple.test/b']);
  });
});
