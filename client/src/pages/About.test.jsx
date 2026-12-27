import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import { SiteProvider } from '../content/SiteContext.jsx';
import { I18nProvider } from '../i18n/I18nContext.jsx';
import { CATALOG } from '../i18n/catalog.js';
import snapshot from '../content/site.snapshot.json';
import { siteContentSchema } from '../../../server/src/schemas/site.js';
import About from './About.jsx';

beforeEach(() => {
  localStorage.clear();
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: q.includes('reduce'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(cleanup);

const FULL = {
  ...structuredClone(snapshot),
  about: { ...snapshot.about, portraitKey: 'about.png' },
  skills: [
    { id: 'zig', label: 'Zig', group: 'skill', iconKey: 'zig', order: 1 },
    { id: 'git', label: 'Git', group: 'tool', iconKey: 'git', order: 0 },
  ],
  education: [{ school: { fr: 'ISET Sousse', en: 'ISET Sousse' }, degree: { fr: 'Licence', en: 'Bachelor' }, field: { fr: 'Informatique', en: 'Computing' }, start: '2023', end: null, note: '' }],
  experience: [{ org: 'Atelier', role: { fr: 'Stagiaire', en: 'Intern' }, start: '2025', end: '2026', summary: { fr: 'Resume', en: 'Summary' }, order: 0 }],
  languages: [{ name: { fr: 'Arabe', en: 'Arabic' }, level: { fr: 'Natif', en: 'Native' } }],
};

function renderAbout(site = FULL, path = '/fr/about/') {
  const lang = path.split('/')[1];
  return render(
    <I18nProvider lang={lang}>
      <MemoryRouter initialEntries={[path]}>
        <SiteProvider value={site}>
          <About />
        </SiteProvider>
      </MemoryRouter>
    </I18nProvider>,
  );
}

const sections = (c) => [...c.querySelectorAll('[data-section]')].map((e) => e.getAttribute('data-section'));

describe('About (T9.7)', () => {
  it('ordre des sections = ordre de l ancien About', () => {
    const { container } = renderAbout();
    expect(sections(container)).toEqual(['know', 'study', 'hobbies', 'quote', 'skillset', 'tools', 'experience', 'languages', 'github', 'portrait']);
  });

  it('un seul h1 ; les sections ont un h2', () => {
    renderAbout();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName('À propos');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Qui suis-je',
      'Études',
      'Loisirs',
      'Compétences professionnelles',
      'Outils que j’utilise',
      'Expériences',
      'Langues',
      'Mon code',
    ]);
  });

  it('donnees venues de SiteContext : texte, loisirs, citation, competences', () => {
    renderAbout();
    expect(screen.getByText(snapshot.about.bio[0].fr)).toBeInTheDocument();
    expect(screen.getByText(snapshot.about.study.fr)).toBeInTheDocument();
    snapshot.about.hobbies.forEach((h) => expect(screen.getByText(h.fr)).toBeInTheDocument());
    expect(screen.getByText(snapshot.about.quote.fr)).toBeInTheDocument();
    expect(screen.getByText('Zig')).toBeInTheDocument();
    expect(screen.queryByText('React')).toBeNull();
  });

  it('langue EN : textes de la langue', () => {
    renderAbout(FULL, '/en/about/');
    expect(screen.getByText(snapshot.about.quote.en)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName('About');
  });

  it('chaque pastille de competence a un libelle accessible', () => {
    renderAbout();
    for (const name of ['Compétences professionnelles', 'Outils que j’utilise']) {
      const group = screen.getByRole('region', { name });
      const items = within(group).getAllByRole('listitem');
      expect(items.length).toBeGreaterThan(0);
      items.forEach((li) => expect((li.textContent || '').trim().length).toBeGreaterThan(0));
    }
  });

  it('competences absentes de la base : sections skillset/tools masquees, aucune liste de repli', () => {
    const { container } = renderAbout({ ...FULL, skills: [] });
    expect(sections(container)).toContain('know');
    expect(sections(container)).not.toContain('skillset');
    expect(sections(container)).not.toContain('tools');
  });

  it('section vide non rendue : pas de texte "sera complete", pas de titre orphelin', () => {
    const { container } = renderAbout({ ...FULL, education: [], experience: [], languages: [], about: { ...FULL.about, study: { fr: '', en: '' }, hobbies: [], quote: { fr: '', en: '' }, portraitKey: '' }, social: [] });
    expect(sections(container)).toEqual(['know', 'skillset', 'tools']);
    expect(container.textContent).not.toMatch(/prochainement|sera|will be/i);
    expect(container.querySelector('img')).toBeNull();
  });

  it('etudes : phrase + formation de la base ; experience avec fin nulle = "aujourd hui"', () => {
    renderAbout({ ...FULL, experience: [{ ...FULL.experience[0], end: null }] });
    expect(screen.getByText('Licence · Informatique')).toBeInTheDocument();
    expect(screen.getAllByText(/Aujourd’hui/).length).toBeGreaterThan(0);
  });

  it('GitHub : lien http(s) issu du contenu, nouvel onglet annonce, cible >= 44 px (classe)', () => {
    renderAbout();
    const link = screen.getByRole('link', { name: /GitHub/ });
    expect(link).toHaveAttribute('href', 'https://github.com/Mohamedademm');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(link.className).toMatch(/min-h-11/);
  });

  it('portrait : image locale validee, texte alternatif ; cle suspecte ignoree', () => {
    const { container, unmount } = renderAbout();
    expect(container.querySelector('img')).toHaveAttribute('src', '/images/about.png');
    expect(screen.getByRole('img', { name: /Mohamed/ })).toBeInTheDocument();
    unmount();
    const bad = renderAbout({ ...FULL, about: { ...FULL.about, portraitKey: '../x.png?a=<b>' } });
    expect(bad.container.querySelector('img')).toBeNull();
  });

  it('aucune annee/telephone/e-mail inventes : le snapshot par defaut ne rend ni @ ni "diplome cette annee"', () => {
    const { container } = renderAbout(snapshot);
    expect(container.textContent).not.toMatch(/@|cette année|this year/i);
  });

  it('aller-retour : payload valide du schema serveur -> rendu About sans crash, langues localisees', () => {
    const payload = siteContentSchema.parse({
      profile: { name: 'Mohamed', headline: { fr: 'Dev', en: 'Dev' }, location: 'Sousse', photoKey: '' },
      home: { greeting: { fr: 'Salut', en: 'Hi' }, intro: [{ fr: 'a', en: 'a' }], typed: [{ fr: 'b', en: 'b' }] },
      about: { title: { fr: 'T', en: 'T' }, bio: [{ fr: 'Bio fr', en: 'Bio en' }], study: { fr: 'Etudes', en: 'Studies' }, hobbies: [{ fr: 'Foot', en: 'Football' }], quote: { fr: 'Q', en: 'Qe' }, portraitKey: '' },
      skills: [{ id: 'git', label: 'Git', group: 'tool', iconKey: 'git', order: 0 }],
      education: [{ school: 'ISET', degree: { fr: 'Licence', en: 'Bachelor' }, field: { fr: 'Info', en: 'CS' }, start: '2023', end: null, note: { fr: 'n', en: 'n' } }],
      experience: [{ org: 'Atelier', role: { fr: 'Stagiaire', en: 'Intern' }, start: '2025', end: null, summary: { fr: 's', en: 's' }, order: 0 }],
      languages: [
        { name: { fr: 'Anglais', en: 'English' }, level: { fr: 'Courant', en: 'Fluent' } },
        { name: { fr: 'Arabe', en: 'Arabic' }, level: { fr: 'Natif', en: 'Native' } },
      ],
      social: [],
      contact: { email: { value: '', visible: false }, phone: { value: '', visible: false }, city: '' },
      footer: { text: { fr: 'f', en: 'f' } },
      toConfirm: [],
    });
    const fr = renderAbout({ ...snapshot, ...payload });
    expect(screen.getByText('Anglais')).toBeInTheDocument();
    expect(screen.getByText(/Courant/)).toBeInTheDocument();
    expect(fr.container.textContent).not.toMatch(/\[object Object\]/);
    fr.unmount();
    renderAbout({ ...snapshot, ...payload }, '/en/about/');
    expect(screen.getByText('English')).toBeInTheDocument();
    expect(screen.getByText(/Fluent/)).toBeInTheDocument();
  });

  it('les deux langues ont les memes cles aboutV2', () => {
    expect(Object.keys(CATALOG.fr.aboutV2).sort()).toEqual(Object.keys(CATALOG.en.aboutV2).sort());
    expect(Object.keys(CATALOG.fr.aboutV2).length).toBeGreaterThan(5);
  });
});
