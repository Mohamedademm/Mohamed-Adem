import { afterEach, describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { cleanup, render } from '@testing-library/react';
import { PROFILE } from './profile.js';
import { CATALOG, NAMESPACES } from '../i18n/catalog.js';
import { I18nProvider } from '../i18n/I18nContext.jsx';
import ProjectGallery from '../components/projects/ProjectGallery.jsx';
import { SocialLinkList } from '../components/home/SocialLinks.jsx';
import Footer from '../layout/Footer.jsx';
import { safeHttpUrl } from './safeUrl.js';

afterEach(cleanup);

describe('safeHttpUrl', () => {
  it.each([
    ['https://github.com/Mohamedademm/x', 'https://github.com/Mohamedademm/x'],
    ['http://localhost:3000/a?b=1', 'http://localhost:3000/a?b=1'],
    ['  https://exemple.test/ ', 'https://exemple.test/'],
    ['HTTPS://Exemple.TEST', 'https://exemple.test/'],
    ['https://exemple.test/a b', 'https://exemple.test/a%20b'],
    ['ht\ttps://exemple.test/', 'https://exemple.test/'],
    ['https://exemple.test\n/x', 'https://exemple.test/x'],
  ])('accepte et normalise %j', (u, expected) => {
    expect(safeHttpUrl(u)).toBe(expected);
  });
  it.each([
    'javascript:alert(1)',
    ' JavaScript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'java\tscript:alert(1)',
    'java\nscript:alert(1)',
    '&#106;avascript:alert(1)',
    'javascript&colon;alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'DATA:text/html,x',
    'vbscript:x',
    'file:///etc/passwd',
    '//evil.test/x',
    '/relatif',
    'relatif/x.png',
    'https://user:pw@evil.test/',
    'https://user@evil.test/',
    'http://:pw@evil.test/',
    'https://',
    '',
    '   ',
    null,
    undefined,
    42,
    {},
  ])('refuse %j', (u) => {
    expect(safeHttpUrl(u)).toBeNull();
  });
});

describe('durcissement des liens rendus', () => {
  const wrap = (el) => render(h(I18nProvider, null, el));
  const alt = { fr: 'x', en: 'x' };

  it('galerie : media[].src non http(s), relatif ou avec identifiants est ecarte ; les autres sont normalises', () => {
    const media = [
      { src: 'javascript:alert(1)', alt },
      { src: 'data:image/svg+xml,<svg/>', alt },
      { src: '/relatif.png', alt },
      { src: 'https://u:p@evil.test/a.png', alt },
      { src: 'HTTPS://Cdn.Exemple.test/ok.png', alt },
    ];
    const { container } = wrap(h(ProjectGallery, { media }));
    const srcs = [...container.querySelectorAll('img')].map((i) => i.getAttribute('src'));
    expect(srcs).toEqual(['https://cdn.exemple.test/ok.png']);
  });

  it('liens sociaux (profil) : tous http(s) normalises, sans identifiants', () => {
    expect(PROFILE.social.length).toBeGreaterThan(0);
    for (const s of PROFILE.social) expect(safeHttpUrl(s.url)).toBe(s.url);
  });

  it('tous les liens externes (SocialLinkList et pied de page) ont target=_blank et rel contenant noopener noreferrer', () => {
    const { container } = wrap(h('div', null, h(SocialLinkList, { newTabLabel: 'x' }), h(Footer)));
    const links = [...container.querySelectorAll('a[href^="http"]')];
    expect(links.length).toBe(PROFILE.social.length * 2);
    for (const a of links) {
      expect(a.getAttribute('target')).toBe('_blank');
      const rel = a.getAttribute('rel').split(/\s+/);
      expect(rel).toEqual(expect.arrayContaining(['noopener', 'noreferrer']));
    }
  });
});

describe('profil : intitule et textes', () => {
  it('l intitule du profil est celui de home.lead et du pied de page (fr et en)', () => {
    for (const lang of ['fr', 'en']) {
      expect(CATALOG[lang].home.lead).toBe(PROFILE.headline[lang]);
      expect(CATALOG[lang].common['footer.tagline']).toBe(PROFILE.headline[lang]);
    }
  });
  it('aucun texte "a venir" hors des cles provisional.* (anti coming-soon)', () => {
    const soon = /coming soon|à venir|a venir|bientôt|prochainement|will be added|sera ajout|placeholder|provisoire/i;
    const bad = [];
    for (const lang of Object.keys(CATALOG)) {
      for (const ns of NAMESPACES) {
        for (const [k, v] of Object.entries(CATALOG[lang][ns])) {
          if (!k.startsWith('provisional.') && !k.startsWith('badge.') && soon.test(v)) bad.push(`${ns}.${k} (${lang})`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
  it('les cles provisional.* n incluent pas le prefixe visible (il est ajoute en DEV seulement)', () => {
    for (const lang of Object.keys(CATALOG)) {
      for (const ns of NAMESPACES) {
        for (const [k, v] of Object.entries(CATALOG[lang][ns])) {
          if (k.startsWith('provisional.')) expect(v, `${ns}.${k} (${lang})`).not.toMatch(/Texte provisoire|Placeholder text/i);
        }
      }
    }
  });
});
