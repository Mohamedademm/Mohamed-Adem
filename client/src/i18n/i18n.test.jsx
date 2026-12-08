import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import '../admin/registerLocales.js';
import { CATALOG, LANGS, NAMESPACES } from './catalog.js';
import { I18nProvider, LANG_KEY, useI18n } from './I18nContext.jsx';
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
const renderProbe = () =>
  render(
    <I18nProvider>
      <Probe />
    </I18nProvider>,
  );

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
    expect(names).toEqual(expected);
  });
});

describe('I18nProvider', () => {
  it('FR par defaut, bascule EN sans rechargement, choix persiste', () => {
    renderProbe();
    expect(screen.getByTestId('home')).toHaveTextContent('Accueil');
    act(() => screen.getByRole('button', { name: /anglais/i }).click());
    expect(screen.getByTestId('home')).toHaveTextContent('Home');
    expect(localStorage.getItem(LANG_KEY)).toBe('en');
    cleanup();
    renderProbe(); // remontage = nouvelle visite
    expect(screen.getByTestId('home')).toHaveTextContent('Home');
  });

  it('html lang suit la langue', () => {
    renderProbe();
    expect(document.documentElement.lang).toBe('fr');
    act(() => screen.getByRole('button', { name: /anglais/i }).click());
    expect(document.documentElement.lang).toBe('en');
    act(() => screen.getByRole('button', { name: /french/i }).click());
    expect(document.documentElement.lang).toBe('fr');
  });

  it('une langue stockee invalide retombe sur FR', () => {
    localStorage.setItem(LANG_KEY, 'de');
    const { result } = renderHook(() => useI18n(), { wrapper: I18nProvider });
    expect(result.current.lang).toBe('fr');
    act(() => result.current.setLang('xx'));
    expect(result.current.lang).toBe('fr');
  });

  it('le bouton de langue expose son texte visible dans son nom accessible', () => {
    renderProbe();
    const btn = screen.getByRole('button', { name: /anglais/i });
    expect(btn.getAttribute('aria-label')).toContain('EN');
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
