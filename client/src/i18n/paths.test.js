import { describe, expect, it } from 'vitest';
import { switchLangPath } from './paths.js';

describe('switchLangPath', () => {
  it('404 sans prefixe : la bascule vise l accueil de la langue cible, pas /en/404/', () => {
    expect(switchLangPath({ pathname: '/404/' }, 'en')).toBe('/en/');
    expect(switchLangPath({ pathname: '/zzz' }, 'fr')).toBe('/fr/');
  });
  it('page prefixee : meme chemin, query conservee', () => {
    expect(switchLangPath({ pathname: '/fr/projects/x/', search: '?tech=react' }, 'en')).toBe('/en/projects/x/?tech=react');
  });
});
