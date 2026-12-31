// Lien de marque : le texte du document reste le nom seul (le logo "BM." des petits ecrans est genere en CSS).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../i18n/I18nContext.jsx';
import { CATALOG } from '../i18n/catalog.js';
import Layout from './Layout.jsx';

afterEach(cleanup);

describe('marque dans l en-tete', () => {
  it('un seul texte : le nom, sans "BM." dans le document', () => {
    window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: q.includes('reduce'), media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    HTMLCanvasElement.prototype.getContext = () => null;
    render(
      <I18nProvider lang="fr">
        <MemoryRouter initialEntries={['/fr/']}>
          <Layout />
        </MemoryRouter>
      </I18nProvider>,
    );
    const link = screen.getAllByRole('link', { name: CATALOG.fr.common.brand })[0];
    expect(link.textContent).toBe(CATALOG.fr.common.brand);
  });
});
