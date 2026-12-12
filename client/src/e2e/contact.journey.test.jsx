import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import App from '../App.jsx';

// Parcours formulaire : fetch mocke uniquement ; adresses en @example.invalid.
const fetchMock = vi.fn();
beforeEach(() => {
  localStorage.clear();
  HTMLCanvasElement.prototype.getContext = () => null;
  window.scrollTo = vi.fn();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: q.includes('reduce'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const VALUES = { name: 'Test Visiteur', email: 'visiteur@example.invalid', subject: 'Sujet de test', body: 'Message de test.' };
const res = (status, body = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const sentCalls = () => fetchMock.mock.calls.filter(([url]) => url === '/api/contact');

async function openContact() {
  render(
    <MemoryRouter initialEntries={['/fr/contact/']}>
      <App />
    </MemoryRouter>,
  );
  await screen.findByRole('heading', { level: 1, name: 'Contact' });
}
function fill(values = VALUES) {
  fireEvent.change(screen.getByLabelText('Nom'), { target: { value: values.name } });
  fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: values.email } });
  fireEvent.change(screen.getByLabelText('Objet'), { target: { value: values.subject } });
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: values.body } });
}
const submit = () => fireEvent.click(screen.getByRole('button', { name: /Envoyer le message|Envoi en cours/ }));

describe('parcours formulaire de contact', () => {
  it('succes : POST /api/contact avec en-tete CSRF, JSON exact, honeypot vide ; formulaire vide ensuite', async () => {
    fetchMock.mockResolvedValue(res(201, { ok: true }));
    await openContact();
    fill();
    submit();
    expect(await screen.findByText(/votre message a bien été envoyé/)).toBeInTheDocument();

    expect(sentCalls()).toHaveLength(1);
    const [, init] = sentCalls()[0];
    expect(init.method).toBe('POST');
    expect(init.headers['x-requested-with']).toBe('portfolio');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({ ...VALUES, website: '' });
    expect(screen.getByLabelText('Nom')).toHaveValue('');
    expect(screen.getByLabelText('Message')).toHaveValue('');
  });

  it('champs invalides : aucune requete, erreurs liees aux champs par aria-describedby', async () => {
    await openContact();
    submit();
    expect(await screen.findByText(/Le formulaire contient des erreurs/)).toBeInTheDocument();
    expect(sentCalls()).toHaveLength(0);
    const name = screen.getByLabelText('Nom');
    expect(name).toHaveAttribute('aria-invalid', 'true');
    const described = document.getElementById(name.getAttribute('aria-describedby'));
    expect(described).toHaveTextContent('Ce champ est obligatoire.');
  });

  it('400 serveur : les messages de champ s affichent et la saisie est conservee', async () => {
    fetchMock.mockResolvedValue(res(400, { error: { code: 'VALIDATION', fields: { email: ['invalide'] } } }));
    await openContact();
    fill();
    submit();
    await waitFor(() => expect(screen.getByLabelText('Adresse e-mail')).toHaveAttribute('aria-invalid', 'true'));
    expect(document.getElementById('contact-email-error')).toHaveTextContent('Ce champ n’est pas valide.');
    expect(screen.getByLabelText('Adresse e-mail')).toHaveValue(VALUES.email);
    expect(screen.getByLabelText('Nom')).not.toHaveAttribute('aria-invalid');
  });

  it('429 : message de limite, saisie conservee, bouton de nouveau actif', async () => {
    fetchMock.mockResolvedValue(res(429, { error: { code: 'RATE_LIMITED' } }));
    await openContact();
    fill();
    submit();
    expect(await screen.findByText(/Trop de messages envoyés récemment/)).toBeInTheDocument();
    expect(screen.getByLabelText('Message')).toHaveValue(VALUES.body);
    expect(screen.getByRole('button', { name: 'Envoyer le message' })).toBeEnabled();
  });

  it('echec reseau : message de connexion, saisie conservee, nouvel essai possible puis succes', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(res(201, { ok: true }));
    await openContact();
    fill();
    submit();
    expect(await screen.findByText(/connexion impossible/)).toBeInTheDocument();
    expect(screen.getByLabelText('Nom')).toHaveValue(VALUES.name);
    expect(screen.getByLabelText('Message')).toHaveValue(VALUES.body);
    submit();
    expect(await screen.findByText(/votre message a bien été envoyé/)).toBeInTheDocument();
    expect(sentCalls()).toHaveLength(2);
  });

  it('erreur serveur 500 : message dedie, saisie conservee', async () => {
    fetchMock.mockResolvedValue(res(500));
    await openContact();
    fill();
    submit();
    expect(await screen.findByText(/erreur du serveur/)).toBeInTheDocument();
    expect(screen.getByLabelText('Objet')).toHaveValue(VALUES.subject);
  });

  it('envoi en cours : bouton desactive, un seul POST meme avec un double clic', async () => {
    let release;
    fetchMock.mockReturnValue(new Promise((r) => (release = r)));
    await openContact();
    fill();
    submit();
    const btn = await screen.findByRole('button', { name: 'Envoi en cours…' });
    expect(btn).toHaveAttribute('aria-disabled', 'true');
    fireEvent.submit(document.querySelector('form'));
    expect(sentCalls()).toHaveLength(1);
    release(res(201, { ok: true }));
    expect(await screen.findByText(/votre message a bien été envoyé/)).toBeInTheDocument();
  });

  it('honeypot : vide par defaut, hors tabulation et masque aux lecteurs d ecran', async () => {
    await openContact();
    const trap = document.getElementById('contact-website');
    expect(trap).toHaveValue('');
    expect(trap).toHaveAttribute('tabindex', '-1');
    expect(trap.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Ne pas remplir ce champ' })).toBeNull();
  });

  it('honeypot rempli par un robot : transmis au serveur dans le champ website', async () => {
    fetchMock.mockResolvedValue(res(201, { ok: true }));
    await openContact();
    fill();
    fireEvent.change(document.getElementById('contact-website'), { target: { value: 'spam' } });
    submit();
    await screen.findByText(/votre message a bien été envoyé/);
    expect(JSON.parse(sentCalls()[0][1].body).website).toBe('spam');
  });
});
