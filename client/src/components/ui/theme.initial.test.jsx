import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import ThemeToggle from './ThemeToggle.jsx';

const clientRoot = resolve(__dirname, '../../..');

function mockScheme(light) {
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: query.includes('light') ? light : !light,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

describe('theme initial', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
  });
  afterEach(() => {
    cleanup();
    delete window.matchMedia;
  });

  it('respecte prefers-color-scheme sans stockage', () => {
    mockScheme(true);
    render(<ThemeToggle />);
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('applique le theme memorise avant hydratation', () => {
    mockScheme(false);
    localStorage.setItem('theme', 'light');
    render(<ThemeToggle />);
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('garde sombre sans stockage ni matchMedia', () => {
    render(<ThemeToggle />);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});

describe('index.html et favicon', () => {
  const html = readFileSync(resolve(clientRoot, 'index.html'), 'utf8');

  it('declare un link rel=icon vers un fichier existant', () => {
    const m = html.match(/<link[^>]*rel="icon"[^>]*href="([^"]+)"/);
    expect(m).not.toBeNull();
    expect(existsSync(resolve(clientRoot, 'public', m[1].replace(/^\//, '')))).toBe(true);
  });

  it('declare color-scheme et theme-color', () => {
    expect(html).toMatch(/<meta name="color-scheme" content="dark light"/);
    expect(html).toMatch(/<meta name="theme-color"/);
  });

  it('n\'ajoute aucun script inline (CSP script-src self)', () => {
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/);
  });
});

describe('theme-init.js (avant hydratation)', () => {
  const run = (stored, light) => {
    document.documentElement.setAttribute('data-theme', 'dark');
    localStorage.clear();
    if (stored) localStorage.setItem('theme', stored);
    window.matchMedia = () => ({ matches: light });
    new Function(readFileSync(resolve(clientRoot, 'public/theme-init.js'), 'utf8'))();
    return document.documentElement.dataset.theme;
  };
  it('theme memorise applique avant React', () => expect(run('light', false)).toBe('light'));
  it('sans stockage, suit prefers-color-scheme', () => expect(run(null, true)).toBe('light'));
  it('sans rien, sombre', () => expect(run(null, false)).toBe('dark'));
  it('index.html charge le script en externe, sans inline', () => {
    const html = readFileSync(resolve(clientRoot, 'index.html'), 'utf8');
    expect(html).toMatch(/<script src="\/theme-init\.js"><\/script>/);
  });
});
