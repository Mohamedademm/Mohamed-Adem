import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import '../admin/registerLocales.js';
import { CATALOG, LANGS, NAMESPACES } from './catalog.js';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider, LANG_KEY, useI18n } from './I18nContext.jsx';
import { localize, splitLangPath } from './paths.js';
import LanguageToggle from './LanguageToggle.jsx';
import { useT } from './useT.js';

const localeFiles = import.meta.glob('../locales/*.js', { eager: true });

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = '';
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

function Probe() {
  const t = useT('common');
  return (
    <>
      <p data-testid="home">{t('nav.home')}</p>
      <LanguageToggle />
    </>
  );
}
describe('parite des cles fr/en', () => {
  it.each(NAMESPACES)('namespace %s : memes cles en fr et en, valeurs non vides', (ns) => {
    const fr = Object.keys(CATALOG.fr[ns]).sort();
    const en = Object.keys(CATALOG.en[ns]).sort();
    expect(en).toEqual(fr);
    for (const lang of LANGS) {
      for (const [k, v] of Object.entries(CATALOG[lang][ns])) {
        expect(typeof v, `${ns}.${k} (${lang})`).toBe('string');
        expect(v.trim().length, `${ns}.${k} (${lang})`).toBeGreaterThan(0);
      }
    }
  });

  it('chaque fichier de locales est branche dans le catalogue (namespaces x 2 langues)', () => {
    const names = Object.keys(localeFiles).map((p) => p.split('/').pop()).sort();
    const expected = NAMESPACES.flatMap((ns) => LANGS.map((l) => `${ns}.${l}.js`)).sort();
    // T9.6 : les namespaces de la phase 9 peuvent ne pas avoir encore leurs fichiers (ajoutes par T9.7, T9.8, T9.10, T9.11).
    const optional = new Set(
      ['resume', 'aboutV2', 'adminContent', 'adminCv', 'adminBackup'].flatMap((ns) => LANGS.map((l) => `${ns}.${l}.js`)),
    );
    expect(names.filter((n) => !expected.includes(n))).toEqual([]);
    expect(expected.filter((n) => !names.includes(n) && !optional.has(n))).toEqual([]);
    // Un namespace de la phase 9 a ses deux langues ou aucune.
    for (const ns of ['resume', 'aboutV2', 'adminContent', 'adminCv', 'adminBackup']) {
      expect(names.includes(`${ns}.fr.js`), ns).toBe(names.includes(`${ns}.en.js`));
    }
  });
});

describe('I18nProvider', () => {
  it('sans langue d URL : FR par defaut, bascule EN via setLang, choix memorise (admin, 404 sans prefixe)', () => {
    const first = renderHook(() => useI18n(), { wrapper: I18nProvider });
    expect(first.result.current.lang).toBe('fr');
    act(() => first.result.current.setLang('en'));
    expect(first.result.current.lang).toBe('en');
    expect(localStorage.getItem(LANG_KEY)).toBe('en');
    first.unmount();
    const second = renderHook(() => useI18n(), { wrapper: I18nProvider }); // remontage = nouvelle visite
    expect(second.result.current.lang).toBe('en');
  });

  it('la langue de l URL l emporte sur la langue memorisee et html lang la suit', () => {
    localStorage.setItem(LANG_KEY, 'en');
    const wrapper = ({ children }) => <I18nProvider lang="fr">{children}</I18nProvider>;
    const { result } = renderHook(() => useI18n(), { wrapper });
    expect(result.current.lang).toBe('fr');
    expect(document.documentElement.lang).toBe('fr');
    act(() => result.current.setLang('en')); // sans effet : l URL est la seule source de verite
    expect(result.current.lang).toBe('fr');
  });

  it('une langue memorisee invalide retombe sur FR', () => {
    localStorage.setItem(LANG_KEY, 'de');
    const { result } = renderHook(() => useI18n(), { wrapper: I18nProvider });
    expect(result.current.lang).toBe('fr');
    act(() => result.current.setLang('xx'));
    expect(result.current.lang).toBe('fr');
  });

  it('le lien de langue : texte visible dans son nom accessible, cible = meme page dans l autre langue', () => {
    render(
      <MemoryRouter initialEntries={['/fr/about/?tech=React']}>
        <I18nProvider lang="fr">
          <Probe />
        </I18nProvider>
      </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: /Switch to English/ });
    expect(link.getAttribute('aria-label')).toContain('EN');
    expect(link).toHaveAttribute('href', '/en/about/?tech=React');
    expect(link).toHaveAttribute('hreflang', 'en');
    expect(screen.getByTestId('home')).toHaveTextContent('Accueil');
  });
});

describe('chemins localises', () => {
  it('localize : prefixe, slash final, query et ancre conservees, externes inchanges', () => {
    expect(localize('fr', '/')).toBe('/fr/');
    expect(localize('en', '/projects/x')).toBe('/en/projects/x/');
    expect(localize('en', '/projects?tech=React')).toBe('/en/projects/?tech=React');
    expect(localize('fr', '/about#top')).toBe('/fr/about/#top');
    expect(localize('fr', 'https://x.test/a')).toBe('https://x.test/a');
    expect(localize('fr', '//evil.test')).toBe('//evil.test');
  });
  it('splitLangPath : langue et chemin logique ; sans prefixe valide : null', () => {
    expect(splitLangPath('/en/projects/x/')).toEqual({ lang: 'en', rest: '/projects/x' });
    expect(splitLangPath('/fr')).toEqual({ lang: 'fr', rest: '/' });
    expect(splitLangPath('/about')).toEqual({ lang: null, rest: '/about' });
    expect(splitLangPath('/de/about')).toEqual({ lang: null, rest: '/de/about' });
  });
});

describe('useT', () => {
  const wrapper = I18nProvider;

  it('cle manquante : echoue en test', () => {
    const { result } = renderHook(() => useT('common'), { wrapper });
    expect(() => result.current('cle.inexistante')).toThrow(/manquante/);
  });

  it('cle manquante hors test : renvoie la cle', () => {
    vi.stubEnv('MODE', 'production');
    vi.stubEnv('DEV', false);
    const { result } = renderHook(() => useT('common'), { wrapper });
    expect(result.current('cle.inexistante')).toBe('cle.inexistante');
  });

  it('namespace inconnu : erreur explicite', () => {
    const { result } = renderHook(() => useT('nope'), { wrapper });
    expect(() => result.current('x')).toThrow(/Namespace/);
  });
});
