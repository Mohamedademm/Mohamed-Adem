import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../../i18n/I18nContext.jsx';
import ProjectCard, { hasLiveDemo } from './ProjectCard.jsx';

const evil = {
  slug: 'evil',
  order: 1,
  title: { fr: 'Evil', en: 'Evil' },
  summary: { fr: 'x', en: 'x' },
  stack: ['React'],
  demo: { type: 'live', url: 'javascript:alert(1)' },
  repos: ['javascript:alert(2)', 'data:text/html,x', 'https://github.com/Mohamedademm/ok'],
};

vi.mock('../../api/client.js', () => ({
  getProject: vi.fn(async () => evil),
  getProjects: vi.fn(async () => [evil]),
  getProjectSnapshot: () => null,
  getProjectsSnapshot: () => [],
}));

import ProjectDetail from '../../pages/ProjectDetail.jsx';

afterEach(cleanup);

describe('liens externes : http(s) uniquement', () => {
  it('ProjectCard : une demo javascript: n est pas "en ligne"', () => {
    expect(hasLiveDemo(evil)).toBe(false);
    expect(hasLiveDemo({ demo: { type: 'live', url: 'https://ok.test' } })).toBe(true);
    render(
      <MemoryRouter>
        <I18nProvider>
          <ProjectCard project={evil} />
        </I18nProvider>
      </MemoryRouter>,
    );
    expect(document.querySelector('a[href^="javascript"]')).toBeNull();
  });

  it('ProjectDetail : aucun href javascript:/data: ; le depot https reste', async () => {
    render(
      <MemoryRouter initialEntries={['/projects/evil']}>
        <I18nProvider>
          <Routes>
            <Route path="/projects/:slug" element={<ProjectDetail />} />
          </Routes>
        </I18nProvider>
      </MemoryRouter>,
    );
    await screen.findByRole('heading', { level: 1, name: 'Evil' });
    const hrefs = [...document.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs.filter((h) => /^(javascript|data):/i.test(h))).toEqual([]);
    expect(hrefs).toContain('https://github.com/Mohamedademm/ok');
  });
});
