// Lot B (phase 5b) : R2 session expiree, login vide, dialogue inerte, focus du tableau de bord, liste des projets,
// textes admin (accents, parite, hors du bundle d'entree).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../i18n/I18nContext.jsx';
import { CATALOG } from '../i18n/catalog.js';
import { AdminApiError } from '../api/admin.js';
import RequireAdmin from './components/RequireAdmin.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import Login from './pages/Login/index.jsx';
import Dashboard from './pages/Dashboard/index.jsx';
import ConfirmDialog from './pages/Messages/ConfirmDialog.jsx';
import ProjectForm from './pages/Projects/ProjectForm.jsx';
import ProjectList from './pages/Projects/ProjectList.jsx';
import { stubFetch, json } from './pages/Messages/testUtils.jsx';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const e401 = () => new AdminApiError({ status: 401, code: 'UNAUTHORIZED', message: 'x' });
const ok = { admin: { email: 'admin@test.invalid' } };

function mount(api, path) {
  return render(
    <I18nProvider>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider api={api}>
          <Routes>
            <Route path="/admin/login" element={<Login />} />
            <Route path="/admin" element={<Link to="/admin/projects/new">Aller au formulaire</Link>} />
            <Route element={<RequireAdmin />}>
              <Route path="/admin/projects" element={<ProjectList api={api} />} />
              <Route path="/admin/projects/new" element={<ProjectForm api={api} mode="create" />} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </I18nProvider>,
  );
}

const fillSome = () => {
  const set = (name, value) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
  set('Slug (identifiant dans l’URL)', 'mon-brouillon');
  for (const lng of ['français', 'anglais']) {
    set(`Titre (${lng})`, 'Titre');
    set(`Résumé (${lng})`, 'Résumé');
    set(`Problème (${lng})`, 'P');
    set(`Solution (${lng})`, 'S');
    set(`Résultat (${lng})`, 'R');
  }
  set('Rôle', 'Dev');
};

describe('R2 : session expiree en cours d usage', () => {
  it('401 a l enregistrement : retour au login avec common.sessionExpired (role=status), brouillon restaure en memoire seulement', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const api = {
      me: vi.fn().mockResolvedValue(ok),
      login: vi.fn().mockResolvedValue(ok),
      logout: vi.fn(),
      post: vi.fn().mockRejectedValue(e401()),
    };
    mount(api, '/admin/projects/new');
    await screen.findByLabelText('Rôle');
    fillSome();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    const status = (await screen.findByText('Votre session a expiré. Reconnectez-vous.', { exact: false })).closest('[role="status"]');
    expect(status).toHaveTextContent('Votre session a expiré. Reconnectez-vous.');
    expect(screen.getByRole('heading', { name: 'Connexion' })).toBeInTheDocument();

    // Reconnexion puis retour au formulaire : le contenu saisi est la, avec un avertissement.
    fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: 'a@test.invalid' } });
    fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'pw-jetable' } });
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    fireEvent.click(await screen.findByRole('link', { name: 'Aller au formulaire' }));
    expect(await screen.findByLabelText('Slug (identifiant dans l’URL)')).toHaveValue('mon-brouillon');
    expect(screen.getByLabelText('Rôle')).toHaveValue('Dev');
    expect(screen.getByText(/brouillon non enregistré a été restauré/)).toBeInTheDocument();

    // Jamais de stockage navigateur.
    expect(setItem).not.toHaveBeenCalledWith(expect.anything(), expect.stringContaining('mon-brouillon'));
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('mon-brouillon');
    setItem.mockRestore();
  });

  it('401 pendant le chargement d une liste : meme message au login', async () => {
    const api = { me: vi.fn().mockResolvedValue(ok), login: vi.fn(), logout: vi.fn(), get: vi.fn().mockRejectedValue(e401()) };
    mount(api, '/admin/projects');
    expect((await screen.findByText(/Votre session a expiré/)).closest('[role="status"]')).not.toBeNull();
  });

  it('pas de message d expiration pour un simple visiteur non connecte', async () => {
    const api = { me: vi.fn().mockRejectedValue(e401()), login: vi.fn(), logout: vi.fn() };
    mount(api, '/admin/projects');
    await screen.findByRole('heading', { name: 'Connexion' });
    expect(screen.queryByText(/Votre session a expiré/)).toBeNull();
  });
});

describe('Login : soumission vide sans required natif', () => {
  it('resume d erreurs, aria-invalid, focus sur le resume, aucun appel au serveur', async () => {
    const api = { me: vi.fn().mockRejectedValue(e401()), login: vi.fn(), logout: vi.fn() };
    mount(api, '/admin/login');
    const email = await screen.findByLabelText('Adresse e-mail');
    expect(email).not.toHaveAttribute('required');
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    const summary = (await screen.findByText('Le formulaire contient des erreurs :')).closest('[role="alert"]');
    await waitFor(() => expect(summary).toHaveFocus());
    expect(summary).toHaveTextContent('Saisissez votre adresse e-mail.');
    expect(summary).toHaveTextContent('Saisissez votre mot de passe.');
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Mot de passe')).toHaveAttribute('aria-invalid', 'true');
    expect(api.login).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('link', { name: 'Saisissez votre adresse e-mail.' }));
    expect(email).toHaveFocus();
  });
});

describe('ConfirmDialog : fond inerte, focus quand occupe', () => {
  const Page = ({ busy }) => (
    <div id="root">
      <header data-testid="fond">fond</header>
      <main>
        <button type="button">Declencheur</button>
        <ConfirmDialog title="T" body="B" confirmLabel="Oui" cancelLabel="Non" busy={busy} onConfirm={() => {}} onCancel={() => {}} />
      </main>
    </div>
  );

  it('le reste de la page est inert pendant l ouverture, et retrouve son etat a la fermeture', () => {
    const view = render(<Page busy={false} />);
    expect(screen.getByTestId('fond')).toHaveAttribute('inert');
    expect(screen.getByRole('button', { name: 'Declencheur' })).toHaveAttribute('inert');
    expect(screen.getByRole('alertdialog')).not.toHaveAttribute('inert');
    view.unmount();
    const after = render(<header data-testid="fond">fond</header>);
    expect(after.getByTestId('fond')).not.toHaveAttribute('inert');
  });

  it('occupe : le focus reste dans le dialogue (pas sur body), puis revient sur Annuler', () => {
    const view = render(<Page busy={false} />);
    expect(screen.getByRole('button', { name: 'Non' })).toHaveFocus();
    view.rerender(<Page busy />);
    expect(screen.getByRole('alertdialog')).toHaveFocus();
    expect(document.activeElement).not.toBe(document.body);
    view.rerender(<Page busy={false} />);
    expect(screen.getByRole('button', { name: 'Non' })).toHaveFocus();
  });
});

describe('Dashboard : focus apres connexion', () => {
  it('le focus arrive sur le titre, jamais sur body', async () => {
    stubFetch([
      ['GET', '/api/projects/admin', () => json(200, { items: [] })],
      ['GET', '/api/messages', () => json(200, { messages: [], unread: 0 })],
    ]);
    const api = { me: vi.fn().mockResolvedValue(ok), login: vi.fn(), logout: vi.fn() };
    render(
      <I18nProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <AuthProvider api={api}>
            <Routes>
              <Route path="/admin" element={<Dashboard />} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </I18nProvider>,
    );
    const title = await screen.findByRole('heading', { level: 1, name: 'Tableau de bord' });
    expect(title).toHaveFocus();
  });
});

describe('Liste des projets : etat d erreur identique au tableau de bord', () => {
  it.each([
    ['reseau', 0, 'Le serveur est injoignable. Vérifiez votre connexion.'],
    ['500', 500, 'Une erreur est survenue. Réessayez.'],
  ])('%s : pictogramme, message distinct, bouton Reessayer', async (_, status, text) => {
    const api = { me: vi.fn().mockResolvedValue(ok), login: vi.fn(), logout: vi.fn(), get: vi.fn().mockRejectedValue(new AdminApiError({ status, code: 'X', message: 'x' })) };
    mount(api, '/admin/projects');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(text);
    expect(alert.querySelector('[aria-hidden="true"]')).toHaveTextContent('!');
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });
});

describe('Textes admin : accents, parite, hors du bundle public', () => {
  const read = (p) => readFileSync(resolve(process.cwd(), 'src', p), 'utf8');

  it('plus de strings.js local : les textes Projets sont dans admin.fr.js / admin.en.js', () => {
    expect(() => read('admin/pages/Projects/strings.js')).toThrow();
    expect(read('admin/pages/Projects/ProjectForm.jsx')).not.toMatch(/strings\.js/);
  });

  it('memes cles projects.* en fr et en, francais accentue', () => {
    const fr = Object.keys(CATALOG.fr.admin).filter((k) => k.startsWith('projects.'));
    const en = Object.keys(CATALOG.en.admin).filter((k) => k.startsWith('projects.'));
    expect(fr.length).toBeGreaterThan(60);
    expect(en.sort()).toEqual([...fr].sort());
    const values = fr.map((k) => CATALOG.fr.admin[k]).join(' | ');
    expect(values).not.toMatch(/\b(Reessayer|Publie|Identite|Resume|Probleme|Resultat|Role|Medias|Apercu|Depots|Verifiez)\b/);
    expect(CATALOG.fr.admin['projects.retry']).toBe('Réessayer');
    expect(CATALOG.fr.admin['projects.identity']).toBe('Identité');
  });

  it('le catalogue public n importe pas les locales admin (enregistrees par le chunk admin)', () => {
    expect(read('i18n/catalog.js')).not.toMatch(/locales\/admin/);
    expect(read('admin/registerLocales.js')).toMatch(/registerNamespace\('admin'/);
  });
});
