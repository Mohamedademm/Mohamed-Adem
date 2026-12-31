// Deploiement sans serveur (VITE_NO_API=1) : ni formulaire ni CV qui ne peuvent pas marcher, des liens a la place.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../i18n/I18nContext.jsx';
import Contact from './Contact.jsx';
import Resume from './Resume.jsx';
import seed from '../content/projects.snapshot.json';

beforeEach(() => vi.stubEnv('VITE_NO_API', '1'));
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const show = (el, lang = 'fr') =>
  render(
    <I18nProvider lang={lang}>
      <MemoryRouter initialEntries={[`/${lang}/`]}>{el}</MemoryRouter>
    </I18nProvider>,
  );

describe('mode sans serveur', () => {
  it('contact : pas de formulaire, les profils restent', () => {
    const { container } = show(<Contact />);
    expect(container.querySelector('form')).toBeNull();
    expect(screen.getByRole('link', { name: /LinkedIn/ })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/formulaire/i);
  });

  it('cv : aucun lien /api, aucun appel, message et profils', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const { container } = show(<Resume />, 'en');
    expect(container.querySelector('a[href^="/api"]')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('The resume is not available online yet');
    expect(screen.getByRole('link', { name: /GitHub/ })).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('aucune demo morte connue dans le contenu', () => {
    expect(JSON.stringify(seed)).not.toContain('ayoub-pfe.vercel.app');
  });
});
