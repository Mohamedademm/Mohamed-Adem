import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../../../i18n/I18nContext.jsx';
import { AdminApiError } from '../../../api/admin.js';
import { AuthProvider } from '../../context/AuthContext.jsx';
import RequireAdmin from '../../components/RequireAdmin.jsx';
import ProjectForm from './ProjectForm.jsx';
import ProjectList from './ProjectList.jsx';

beforeEach(() => {
  localStorage.clear();
  window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(cleanup);

const bi = (t) => ({ fr: t, en: t });
const project = (over = {}) => ({
  slug: 'alpha', title: bi('Alpha'), summary: bi('Resume alpha'), problem: bi('P'), solution: bi('S'), result: bi('R'),
  stack: ['React', 'Node'], role: 'Dev', repos: [], demo: { type: 'none' }, media: [], featured: false, published: false, order: 2, toConfirm: false,
  ...over,
});

function makeApi({ signedIn = true, items = [project(), project({ slug: 'beta', title: bi('Beta'), published: true, featured: true, order: 1 })], one } = {}) {
  return {
    me: vi.fn().mockImplementation(() => (signedIn ? Promise.resolve({ admin: { email: 'admin@test.invalid' } }) : Promise.reject(new AdminApiError({ status: 401, code: 'UNAUTHORIZED', message: 'x' })))),
    login: vi.fn(),
    logout: vi.fn(),
    get: vi.fn().mockImplementation((path) => (path === '/api/projects/admin' ? Promise.resolve({ items }) : Promise.resolve({ project: one ?? items[0] }))),
    post: vi.fn().mockResolvedValue({ project: project() }),
    put: vi.fn().mockResolvedValue({ project: project() }),
    del: vi.fn().mockResolvedValue({ ok: true }),
  };
}

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function mount(api, path, { guarded = false } = {}) {
  const pages = (
    <>
      <Route path="/admin/projects" element={<ProjectList api={api} />} />
      <Route path="/admin/projects/new" element={<ProjectForm api={api} mode="create" />} />
      <Route path="/admin/projects/edit/:slug" element={<ProjectForm api={api} mode="edit" />} />
    </>
  );
  return render(
    <I18nProvider>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider api={api}>
          <Routes>
            <Route path="/admin/login" element={<h1>Login page</h1>} />
            {guarded ? <Route element={<RequireAdmin />}>{pages}</Route> : pages}
          </Routes>
          <Where />
        </AuthProvider>
      </MemoryRouter>
    </I18nProvider>,
  );
}

const fillValid = () => {
  const set = (name, value) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
  set('Slug (identifiant dans l’URL)', 'mon-projet');
  set('Titre (français)', 'Titre FR');
  set('Titre (anglais)', 'Title EN');
  set('Résumé (français)', 'Resume FR');
  set('Résumé (anglais)', 'Summary EN');
  set('Problème (français)', 'P fr');
  set('Problème (anglais)', 'P en');
  set('Solution (français)', 'S fr');
  set('Solution (anglais)', 'S en');
  set('Résultat (français)', 'R fr');
  set('Résultat (anglais)', 'R en');
  set('Rôle', 'Dev');
  set('Technologies (séparées par des virgules)', 'React, Node');
};

describe('acces', () => {
  it('sans session : le formulaire n\'est jamais rendu, redirection vers /admin/login', async () => {
    mount(makeApi({ signedIn: false }), '/admin/projects/new', { guarded: true });
    expect(await screen.findByRole('heading', { name: 'Login page' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Rôle')).toBeNull();
  });
});

describe('liste', () => {
  it('liste triee par ordre, brouillon et mis en avant signales par texte', async () => {
    mount(makeApi(), '/admin/projects');
    const items = await screen.findAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Beta');
    expect(items[0]).toHaveTextContent('Mis en avant');
    expect(items[1]).toHaveTextContent('Alpha');
    expect(items[1]).toHaveTextContent('Brouillon');
  });

  it('bascule publie : PUT {published:true} sur le brouillon', async () => {
    const api = makeApi();
    mount(api, '/admin/projects');
    fireEvent.click(await screen.findByRole('button', { name: 'Publier : Alpha' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/api/projects/alpha', { published: true }));
  });

  it('bascule mis en avant : PUT {featured:false} sur un projet deja en avant', async () => {
    const api = makeApi();
    mount(api, '/admin/projects');
    fireEvent.click(await screen.findByRole('button', { name: 'Retirer la mise en avant : Beta' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/api/projects/beta', { featured: false }));
  });

  it('suppression : rien n\'est supprime avant confirmation ; Echap annule et rend le focus', async () => {
    const api = makeApi();
    mount(api, '/admin/projects');
    const trigger = await screen.findByRole('button', { name: 'Supprimer : Alpha' });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('alertdialog');
    expect(api.del).not.toHaveBeenCalled();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(api.del).not.toHaveBeenCalled();
    expect(trigger).toHaveFocus();
  });

  it('suppression confirmee : DELETE du bon slug puis rechargement', async () => {
    const api = makeApi();
    mount(api, '/admin/projects');
    fireEvent.click(await screen.findByRole('button', { name: 'Supprimer : Alpha' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));
    await waitFor(() => expect(api.del).toHaveBeenCalledWith('/api/projects/alpha'));
    await waitFor(() => expect(api.get.mock.calls.filter(([p]) => p === '/api/projects/admin').length).toBeGreaterThan(1));
  });

  it('etat vide', async () => {
    mount(makeApi({ items: [] }), '/admin/projects');
    expect(await screen.findByText('Aucun projet pour le moment.')).toBeInTheDocument();
  });
});

describe('formulaire de creation', () => {
  it('envoie le bon corps (POST) puis revient a la liste', async () => {
    const api = makeApi();
    mount(api, '/admin/projects/new');
    fillValid();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [path, body] = api.post.mock.calls[0];
    expect(path).toBe('/api/projects');
    expect(body).toMatchObject({
      slug: 'mon-projet', title: { fr: 'Titre FR', en: 'Title EN' }, stack: ['React', 'Node'], role: 'Dev',
      demo: { type: 'none' }, media: [], published: false, featured: false, order: 0,
    });
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/admin/projects'));
  });

  it('lien javascript: refuse : aucun envoi, erreur associee au champ et resume focalise', async () => {
    const api = makeApi();
    mount(api, '/admin/projects/new');
    fillValid();
    fireEvent.change(screen.getByLabelText('Type de démo'), { target: { value: 'live' } });
    fireEvent.change(screen.getByLabelText('URL de la démo (http ou https)'), { target: { value: 'javascript:alert(1)' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    const input = await screen.findByLabelText('URL de la démo (http ou https)');
    expect(api.post).not.toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    const described = document.getElementById(input.getAttribute('aria-describedby'));
    expect(described).toHaveTextContent('URL http ou https valide requise.');
    const summary = screen.getByText('Le formulaire contient des erreurs :').closest('[role="alert"]');
    expect(summary).toHaveFocus();
  });

  it('media avec data: refuse', async () => {
    const api = makeApi();
    mount(api, '/admin/projects/new');
    fillValid();
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un média' }));
    fireEvent.change(screen.getByLabelText('URL du média (http ou https) 1'), { target: { value: 'data:text/html,x' } });
    fireEvent.change(screen.getByLabelText('Texte alternatif 1 (français)'), { target: { value: 'a' } });
    fireEvent.change(screen.getByLabelText('Texte alternatif 1 (anglais)'), { target: { value: 'a' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByLabelText('URL du média (http ou https) 1')).toHaveAttribute('aria-invalid', 'true');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('champs obligatoires vides : resume d\'erreurs avec liens vers les champs', async () => {
    mount(makeApi(), '/admin/projects/new');
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    const summary = (await screen.findByText('Le formulaire contient des erreurs :')).closest('[role="alert"]');
    const link = within(summary).getAllByRole('link')[0];
    fireEvent.click(link);
    expect(document.activeElement.id).toBeTruthy();
    expect(screen.getByLabelText("Slug (identifiant dans l’URL)")).toHaveAttribute('aria-invalid', 'true');
  });

  it('409 : slug deja utilise affiche sur le champ slug', async () => {
    const api = makeApi();
    api.post.mockRejectedValue(new AdminApiError({ status: 409, code: 'DUPLICATE_SLUG', message: 'x' }));
    mount(api, '/admin/projects/new');
    fillValid();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    const input = await screen.findByLabelText("Slug (identifiant dans l’URL)");
    await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'));
    expect(document.getElementById(input.getAttribute('aria-describedby').split(' ').pop())).toHaveTextContent('Ce slug existe déjà.');
  });

  it('400 serveur avec erreurs par champ : affichees sur le champ concerne', async () => {
    const api = makeApi();
    api.post.mockRejectedValue(new AdminApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'x', fields: { role: ['no'] } }));
    mount(api, '/admin/projects/new');
    fillValid();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.getByLabelText('Rôle')).toHaveAttribute('aria-invalid', 'true'));
  });
});

describe('formulaire d\'edition', () => {
  it('slug en lecture seule ; PUT sans slug avec les valeurs chargees', async () => {
    const api = makeApi({ one: project({ slug: 'alpha', stack: ['React'], published: true }) });
    mount(api, '/admin/projects/edit/alpha');
    const slug = await screen.findByLabelText("Slug (identifiant dans l’URL)");
    expect(slug).toHaveAttribute('readonly');
    expect(slug).toHaveValue('alpha');
    fireEvent.change(screen.getByLabelText('Titre (français)'), { target: { value: 'Alpha modifie' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const [path, body] = api.put.mock.calls[0];
    expect(path).toBe('/api/projects/alpha');
    expect('slug' in body).toBe(false);
    expect(body.title).toEqual({ fr: 'Alpha modifie', en: 'Alpha' });
    expect(body.published).toBe(true);
  });

  it('projet introuvable : message, pas de formulaire', async () => {
    const api = makeApi();
    api.get.mockRejectedValue(new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'x' }));
    mount(api, '/admin/projects/edit/zzz');
    expect(await screen.findByText('Projet introuvable.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Rôle')).toBeNull();
  });

  it('suppression depuis le formulaire : exige la confirmation', async () => {
    const api = makeApi();
    mount(api, '/admin/projects/edit/alpha');
    fireEvent.click(await screen.findByRole('button', { name: 'Supprimer' }));
    expect(api.del).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));
    await waitFor(() => expect(api.del).toHaveBeenCalledWith('/api/projects/alpha'));
  });
});

describe('previsualisation', () => {
  it('suit la saisie et rend le HTML saisi en texte litteral (aucun element injecte)', async () => {
    mount(makeApi(), '/admin/projects/new');
    const evil = '<img src=x onerror=alert(1)>';
    fireEvent.change(screen.getByLabelText('Titre (français)'), { target: { value: evil } });
    fireEvent.change(screen.getByLabelText('Technologies (séparées par des virgules)'), { target: { value: 'React, <b>x</b>' } });
    const card = screen.getByTestId('project-preview');
    expect(card).toHaveTextContent(evil);
    expect(card.querySelector('img')).toBeNull();
    expect(card.querySelector('b')).toBeNull();
    expect(card).toHaveTextContent('React');
  });
});
