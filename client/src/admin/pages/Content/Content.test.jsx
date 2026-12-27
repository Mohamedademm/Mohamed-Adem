import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import Content from './index.jsx';
import AdminLayout from '../../components/AdminLayout.jsx';
import { AuthProvider } from '../../context/AuthContext.jsx';
import { I18nProvider } from '../../../i18n/I18nContext.jsx';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Link, useLocation } from 'react-router-dom';
import { json, mountPage, stubFetch, user } from '../Messages/testUtils.jsx';

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('lang', 'fr');
  window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const L = (fr, en = '') => ({ fr, en });
const site = (over = {}) => ({
  profile: { name: 'Mohamed', headline: L('Dev', 'Dev'), location: 'Tunis', photoKey: '' },
  skills: [
    { id: 'react', label: 'React', group: 'skill', iconKey: 'react', order: 0 },
    { id: 'node', label: 'Node', group: 'skill', iconKey: 'node', order: 1 },
  ],
  contact: { email: { value: '', visible: false }, phone: { value: '', visible: false }, city: '' },
  meta: { version: 7, updatedAt: '2026-12-01T00:00:00.000Z' },
  ...over,
});
const getRoute = (doc) => ['GET', '/api/site/admin', () => json(200, { site: doc })];
const open = async (name) => {
  const btn = await screen.findByRole('button', { name: new RegExp(name) });
  if (btn.getAttribute('aria-expanded') === 'false') await user.click(btn);
};
const bodyOf = (calls) => JSON.parse(calls.filter((c) => c.method === 'PUT').at(-1).init.body);

describe('Admin - editeur de contenu', () => {
  it('enregistre une section et envoie la version', async () => {
    const doc = site();
    const calls = stubFetch([getRoute(doc), ['PUT', '/api/site/admin', () => json(200, { site: { ...doc, meta: { ...doc.meta, version: 8 } } })]]);
    mountPage(<Content />);
    const name = await screen.findByLabelText(/^Nom/);
    await user.type(name, ' Ben Amara');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.getByText('Enregistré.')).toBeInTheDocument());
    const sent = bodyOf(calls);
    expect(sent.version).toBe(7);
    expect(sent.profile.name).toBe('Mohamed Ben Amara');
    expect(Object.keys(sent).sort()).toEqual(['profile', 'version']);
    expect(calls.find((c) => c.method === 'PUT').init.headers['x-requested-with']).toBe('portfolio');
  });

  it("affiche l'erreur du serveur sur le bon champ", async () => {
    stubFetch([
      getRoute(site()),
      ['PUT', '/api/site/admin', () => json(400, { error: { code: 'VALIDATION_ERROR', message: 'x', details: { 'profile.name': 'Too long from server' } } })],
    ]);
    mountPage(<Content />);
    const name = await screen.findByLabelText(/^Nom/);
    await user.type(name, 'x');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    const err = await screen.findByText(/Too long from server/);
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name.getAttribute('aria-describedby')).toContain(err.id);
  });

  it("affiche l'erreur serveur contact.email.value sur le champ e-mail", async () => {
    const doc = site({ contact: { email: { value: 'a@b.test', visible: true }, phone: { value: '', visible: false }, city: '' } });
    stubFetch([
      getRoute(doc),
      ['PUT', '/api/site/admin', () => json(400, { error: { code: 'VALIDATION_ERROR', message: 'x', details: { 'contact.email.value': 'Rejected by server' } } })],
    ]);
    mountPage(<Content />);
    await open('Liens et coordonnées');
    const input = document.querySelector('input[type=email]');
    await user.type(input, 'x');
    await user.click(screen.getAllByRole('button', { name: 'Enregistrer' }).at(-1));
    const err = await screen.findByText(/Rejected by server/);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')).toContain(err.id);
  });

  it('e-mail et telephone : cases decochees par defaut, avec avertissement', async () => {
    stubFetch([getRoute(site())]);
    mountPage(<Content />);
    await open('Liens et coordonnées');
    expect(screen.getByLabelText('Publier mon e-mail')).not.toBeChecked();
    expect(screen.getByLabelText('Publier mon téléphone')).not.toBeChecked();
    expect(screen.getByText(/devient visible par tout le monde/)).toBeInTheDocument();
  });

  it('alerte avant de quitter avec des changements (et pas sans)', async () => {
    stubFetch([getRoute(site())]);
    mountPage(<Content />);
    const name = await screen.findByLabelText(/^Nom/);
    const clean = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    await user.type(name, 'x');
    const dirty = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
  });

  it('reordonne les competences au clavier (boutons) et envoie order recalcule', async () => {
    const doc = site();
    const calls = stubFetch([getRoute(doc), ['PUT', '/api/site/admin', () => json(200, { site: doc })]]);
    mountPage(<Content />);
    await open('Compétences et outils');
    const down = screen.getByRole('button', { name: 'Descendre : React' });
    down.focus();
    fireEvent.keyDown(down, { key: 'Enter' });
    fireEvent.click(down);
    await user.click(within(screen.getByRole('form', { name: 'Compétences et outils' })).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true));
    expect(bodyOf(calls).skills.map((s) => [s.id, s.order])).toEqual([['node', 0], ['react', 1]]);
  });

  it('conflit de version 409 : message et bouton recharger', async () => {
    stubFetch([getRoute(site()), ['PUT', '/api/site/admin', () => json(409, { error: { code: 'VERSION_CONFLICT', message: 'x' } })]]);
    mountPage(<Content />);
    const name = await screen.findByLabelText(/^Nom/);
    await user.type(name, 'x');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByRole('button', { name: 'Recharger le contenu' })).toBeInTheDocument();
  });

  it("le bouton d'accordeon n'a pas de texte cache contradictoire avec aria-expanded", async () => {
    stubFetch([getRoute(site())]);
    mountPage(<Content />);
    await screen.findByLabelText(/^Nom/);
    const toggles = document.querySelectorAll('button[aria-controls]');
    expect(toggles.length).toBeGreaterThan(0);
    toggles.forEach((b) => {
      expect(b.querySelector('.sr-only')).toBeNull();
      expect(b.textContent).not.toMatch(/Replier|Déplier/);
    });
  });

  describe('garde de navigation interne', () => {
    const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
    const page = () => (
      <>
        <Link to="/admin/messages">Aller aux messages</Link>
        <Where />
        <Content />
      </>
    );
    it('sans modification : navigation directe', async () => {
      stubFetch([getRoute(site())]);
      mountPage(page());
      await screen.findByLabelText(/^Nom/);
      await user.click(screen.getByRole('link', { name: 'Aller aux messages' }));
      expect(screen.getByTestId('where')).toHaveTextContent('/admin/messages');
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
    it('avec modifications : confirmation, annuler reste, confirmer navigue', async () => {
      stubFetch([getRoute(site())]);
      mountPage(page());
      await user.type(await screen.findByLabelText(/^Nom/), 'x');
      await user.click(screen.getByRole('link', { name: 'Aller aux messages' }));
      const dlg = await screen.findByRole('alertdialog');
      expect(screen.getByTestId('where')).not.toHaveTextContent('/admin/messages');
      await user.click(within(dlg).getByRole('button', { name: 'Annuler' }));
      expect(screen.queryByRole('alertdialog')).toBeNull();
      expect(screen.getByTestId('where')).not.toHaveTextContent('/admin/messages');
      await user.click(screen.getByRole('link', { name: 'Aller aux messages' }));
      await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Quitter' }));
      await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/admin/messages'));
    });
  });

  it('suppression d\'une competence : confirmation requise', async () => {
    stubFetch([getRoute(site())]);
    mountPage(<Content />);
    await open('Compétences et outils');
    await user.click(screen.getByRole('button', { name: 'Supprimer : Node' }));
    const dlg = screen.getByRole('alertdialog');
    await user.click(within(dlg).getByRole('button', { name: 'Supprimer' }));
    expect(screen.queryByText('Node')).toBeNull();
  });
});

describe('Admin - deconnexion avec des modifications non enregistrees', () => {
  const mount = () => {
    stubFetch([getRoute(site())]);
    const api = { me: vi.fn().mockResolvedValue({ admin: { email: 'admin@test.invalid' } }), login: vi.fn(), logout: vi.fn().mockResolvedValue({ ok: true }) };
    render(
      <I18nProvider>
        <MemoryRouter initialEntries={['/admin/content']}>
          <AuthProvider api={api}>
            <Routes>
              <Route path="/admin" element={<AdminLayout />}>
                <Route path="content" element={<Content />} />
                <Route path="login" element={<p>page de connexion</p>} />
              </Route>
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </I18nProvider>,
    );
    return api;
  };
  const signOut = () => user.click(screen.getByRole('button', { name: 'Se déconnecter' }));

  it('deconnexion avec modifications : dialogue, annuler garde la session et la saisie', async () => {
    const api = mount();
    const name = await screen.findByLabelText(/^Nom/);
    await user.type(name, 'x');
    await signOut();
    const dialog = screen.getByRole('alertdialog');
    expect(api.logout).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(api.logout).not.toHaveBeenCalled();
    expect(name).toHaveValue('Mohamedx');
  });

  it('deconnexion avec modifications : confirmer deconnecte', async () => {
    const api = mount();
    await user.type(await screen.findByLabelText(/^Nom/), 'x');
    await signOut();
    const dialog = screen.getByRole('alertdialog');
    await user.click(within(dialog).getAllByRole('button').find((b) => b.textContent !== 'Annuler'));
    await waitFor(() => expect(api.logout).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('page de connexion')).toBeInTheDocument();
  });

  it('deconnexion sans modification : aucune confirmation', async () => {
    const api = mount();
    await screen.findByLabelText(/^Nom/);
    await signOut();
    await waitFor(() => expect(api.logout).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});
