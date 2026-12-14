import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../i18n/I18nContext.jsx';

const p = {
  slug: 'long',
  order: 1,
  title: { fr: 'Draxlmaier', en: 'Draxlmaier' },
  summary: { fr: 'x', en: 'x' },
  stack: ['React'],
  repos: [],
};

vi.mock('../api/client.js', () => ({
  getProject: vi.fn(async () => p),
  getProjects: vi.fn(async () => [p]),
  getProjectSnapshot: () => null,
  getProjectsSnapshot: () => [],
}));

import ProjectDetail from './ProjectDetail.jsx';

afterEach(cleanup);

describe('ProjectDetail : debordement horizontal a 360 px / texte x2 (T8.10)', () => {
  it('le titre h1 autorise la coupure d un mot long (break-words)', async () => {
    render(
      <MemoryRouter initialEntries={['/projects/long']}>
        <I18nProvider>
          <Routes>
            <Route path="/projects/:slug" element={<ProjectDetail />} />
          </Routes>
        </I18nProvider>
      </MemoryRouter>,
    );
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Draxlmaier' });
    expect(h1.className).toMatch(/\bbreak-words\b/);
  });
});
