import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../i18n/I18nContext.jsx';
import { listPages, STATIC_PATHS } from '../../../scripts/lib/routes.mjs';
import { META } from '../seo/meta.js';
import Resume from './Resume.jsx';

const SHA = 'abcdef0123456789'.repeat(4);
const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

beforeEach(() => {
  localStorage.clear();
  window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const renderResume = (lang = 'fr') =>
  render(
    <I18nProvider lang={lang}>
      <MemoryRouter initialEntries={[`/${lang}/resume/`]}>
        <Resume />
      </MemoryRouter>
    </I18nProvider>,
  );

describe('Resume', () => {
  it('affiche le bouton de telechargement avec ?v=sha (haut et bas) et un object pointant l API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(200, { cv: { size: 1234, sha256: SHA, publishedAt: '2026-01-01T00:00:00Z' } })));
    const { container } = renderResume();
    await waitFor(() => expect(container.querySelector('object')).toBeInTheDocument());
    const obj = container.querySelector('object');
    expect(obj.getAttribute('type')).toBe('application/pdf');
    expect(obj.getAttribute('data')).toBe(`/api/cv/file?v=${SHA.slice(0, 8)}`);
    const links = screen.getAllByRole('link', { name: /Télécharger le CV/i });
    expect(links).toHaveLength(2);
    for (const a of links) expect(a.getAttribute('href')).toBe(`/api/cv/file?download=1&v=${SHA.slice(0, 8)}`);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('etat sans CV (404) : message, bouton masque, pas d object', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(404, { error: { code: 'NOT_FOUND', message: 'x' } })));
    const { container } = renderResume();
    expect(await screen.findByText(/pas disponible/i)).toBeInTheDocument();
    expect(container.querySelector('object')).toBeNull();
    expect(screen.queryByRole('link', { name: /Télécharger/i })).toBeNull();
  });

  it('etat API injoignable : meme message, 0 erreur console', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    const { container } = renderResume('en');
    expect(await screen.findByText(/not available/i)).toBeInTheDocument();
    expect(container.querySelector('object')).toBeNull();
    expect(screen.queryByRole('link', { name: /Download/i })).toBeNull();
    expect(err).not.toHaveBeenCalled();
    err.mockRestore();
  });

  it('corps invalide (sha256 absent) = etat sans CV', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(200, { cv: { size: 1 } })));
    const { container } = renderResume();
    expect(await screen.findByText(/pas disponible/i)).toBeInTheDocument();
    expect(container.querySelector('object')).toBeNull();
  });

  it('premier rendu (prerendu) : titre et lien de telechargement sans ?v', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    renderResume();
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    const links = screen.getAllByRole('link', { name: /Télécharger le CV/i });
    expect(links[0].getAttribute('href')).toBe('/api/cv/file?download=1');
  });

  it('aucune dependance pdf dans les sources Resume', () => {
    const d = join(process.cwd(), 'src/components/resume/');
    const files = [join(process.cwd(), 'src/pages/Resume.jsx'), ...readdirSync(d).filter((f) => /\.jsx?$/.test(f) && !/\.test\./.test(f)).map((f) => d + f)];
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toMatch(/pdfjs|react-pdf|pdf-lib/i);
  });
});

describe('Resume : route, SEO', () => {
  it('route /resume prerendue fr et en', () => {
    expect(STATIC_PATHS).toContain('/resume');
    const urls = listPages([]).map((p) => p.url);
    expect(urls).toContain('/fr/resume/');
    expect(urls).toContain('/en/resume/');
  });
  it('META.resume bilingue', () => {
    for (const l of ['fr', 'en']) {
      expect(META.resume[l].title.length).toBeGreaterThan(5);
      expect(META.resume[l].description.length).toBeGreaterThan(20);
    }
    expect(META.resume.fr.title).not.toBe(META.resume.en.title);
  });
});
