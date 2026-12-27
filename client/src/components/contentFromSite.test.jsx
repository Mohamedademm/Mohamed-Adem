import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import { SiteProvider } from '../content/SiteContext.jsx';
import { I18nProvider } from '../i18n/I18nContext.jsx';
import SkillGrid from './about/SkillGrid.jsx';
import Hero from './home/Hero.jsx';
import Footer from '../layout/Footer.jsx';

afterEach(cleanup);

const here = dirname(fileURLToPath(import.meta.url));
const base = { profile: { name: 'DUPONT Jeanne', headline: { fr: 'Titre', en: 'Title' } }, social: [], skills: [] };
const sk = (id, label, group = 'skill', order = 0) => ({ id, label, group, iconKey: '', order });

const view = (ui, site) =>
  render(
    <I18nProvider>
      <MemoryRouter>
        <SiteProvider value={site}>{ui}</SiteProvider>
      </MemoryRouter>
    </I18nProvider>,
  );

describe('contenu en dur retire (A6)', () => {
  it('SkillGrid : liste vide => section masquee, aucune competence inventee', () => {
    const { container } = view(<SkillGrid site={base} group="skill" />, base);
    expect(container.querySelector('[data-section]')).toBeNull();
    expect(container.textContent).toBe('');
  });

  it('skills.js n exporte plus FALLBACK_SKILLS', () => {
    expect(readFileSync(join(here, 'about', 'skills.js'), 'utf8')).not.toMatch(/FALLBACK_SKILLS/);
  });

  it('Hero : pastilles de stack = competences du site, pas une liste figee', () => {
    const site = { ...base, skills: [sk('a', 'Rust', 'skill', 0), sk('b', 'Zig', 'skill', 1), sk('c', 'Vite', 'tool', 2)] };
    view(<Hero />, site);
    const list = screen.getByRole('list', { name: /Technologies principales|Main technologies|Core/i });
    expect(list).toHaveTextContent('Rust');
    expect(list).toHaveTextContent('Zig');
    expect(list).not.toHaveTextContent('Vite');
    expect(screen.queryByText('MongoDB')).toBeNull();
  });

  it('Hero : plus de 6 competences en desordre => 6 premieres selon order', () => {
    const skills = [7, 3, 8, 1, 5, 2, 6, 4].map((n) => sk(`s${n}`, `Comp${n}`, 'skill', n));
    view(<Hero />, { ...base, skills });
    const list = screen.getByRole('list', { name: /Technologies principales|Main technologies|Core/i });
    expect([...list.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['Comp1', 'Comp2', 'Comp3', 'Comp4', 'Comp5', 'Comp6']);
  });

  it('Hero : sans competence => pas de liste de stack', () => {
    view(<Hero />, base);
    expect(screen.queryByRole('list', { name: /Technologies principales|Main technologies|Core/i })).toBeNull();
    expect(screen.queryByText('Next.js')).toBeNull();
  });

  it('Footer : lit footer.text et les liens sociaux du site (http(s) seulement)', () => {
    const site = {
      ...base,
      footer: { text: { fr: 'Texte pied FR', en: 'Footer text EN' } },
      social: [
        { id: 'x', label: 'MonReseau', url: 'https://exemple.test/me', order: 0 },
        { id: 'y', label: 'Mauvais', url: 'javascript:alert(1)', order: 1 },
      ],
    };
    const { container } = view(<Footer />, site);
    expect(container).toHaveTextContent(/Texte pied FR|Footer text EN/);
    const links = [...container.querySelectorAll('a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['https://exemple.test/me']);
    expect(links[0]).toHaveTextContent('MonReseau');
  });

  it('Footer : site sans liens sociaux => aucun lien', () => {
    const { container } = view(<Footer />, base);
    expect(container.querySelectorAll('a').length).toBe(0);
  });
});
