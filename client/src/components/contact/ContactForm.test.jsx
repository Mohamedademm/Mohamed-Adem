import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../../i18n/I18nContext.jsx';
import Contact from '../../pages/Contact.jsx';
import { CATALOG } from '../../i18n/catalog.js';

const fr = CATALOG.fr.contact;
const VALID = {
  name: 'Test Personne',
  email: 'test@example.invalid',
  subject: 'Bonjour',
  body: 'Un message de test.',
};

const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

let fetchMock;
beforeEach(() => {
  localStorage.clear();
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const setup = () => render(<I18nProvider><Contact /></I18nProvider>);
const fill = (v = VALID) => {
  fireEvent.change(screen.getByLabelText(fr['label.name']), { target: { value: v.name } });
  fireEvent.change(screen.getByLabelText(fr['label.email']), { target: { value: v.email } });
  fireEvent.change(screen.getByLabelText(fr['label.subject']), { target: { value: v.subject } });
  fireEvent.change(screen.getByLabelText(fr['label.body']), { target: { value: v.body } });
};
const submit = () => fireEvent.click(screen.getByRole('button', { name: fr.submit }));

describe('Contact : envoi', () => {
  it('envoie l\'en-tete x-requested-with et le corps exact en JSON', async () => {
    fetchMock.mockResolvedValue(json(201, { ok: true }));
    setup();
    fill();
    submit();
    const sent = () => fetchMock.mock.calls.filter(([u]) => u === '/api/contact');
    await waitFor(() => expect(sent()).toHaveLength(1));
    const [url, init] = sent()[0];
    expect(url).toBe('/api/contact');
    expect(url).not.toContain('?');
    expect(init.method).toBe('POST');
    expect(init.headers['x-requested-with']).toBe('portfolio');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({ ...VALID, website: '' });
  });

  it('succes : message annonce (status) et formulaire vide', async () => {
    fetchMock.mockResolvedValue(json(201, { ok: true }));
    setup();
    fill();
    submit();
    expect(await screen.findByRole('status')).toHaveTextContent(fr['status.success']);
    expect(screen.getByLabelText(fr['label.name'])).toHaveValue('');
    expect(screen.getByLabelText(fr['label.body'])).toHaveValue('');
  });

  it('erreur 400 affiche les messages de champ, lies par aria-describedby', async () => {
    fetchMock.mockResolvedValue(
      json(400, { error: { code: 'VALIDATION_ERROR', message: 'Invalid message', fields: { email: ['Invalid email'], body: ['Too small'] } } }),
    );
    setup();
    fill();
    submit();
    const email = screen.getByLabelText(fr['label.email']);
    await waitFor(() => expect(email).toHaveAttribute('aria-invalid', 'true'));
    const errEl = document.getElementById(email.getAttribute('aria-describedby'));
    expect(errEl).toHaveTextContent(fr['error.server']);
    expect(errEl).not.toHaveAttribute('aria-live');
    expect(screen.getByLabelText(fr['label.body'])).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(fr['label.name'])).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('status')).toHaveTextContent(fr['status.invalid']);
    expect(email).toHaveFocus();
  });

  it('429 affiche le message de limite et garde la saisie', async () => {
    fetchMock.mockResolvedValue(json(429, { error: { code: 'RATE_LIMITED', message: 'Too many' } }));
    setup();
    fill();
    submit();
    expect(await screen.findByText(fr['status.rate'])).toBeInTheDocument();
    expect(screen.getByLabelText(fr['label.subject'])).toHaveValue(VALID.subject);
  });

  it('echec reseau conserve la saisie et affiche un message', async () => {
    fetchMock.mockRejectedValue(new TypeError('offline'));
    setup();
    fill();
    submit();
    expect(await screen.findByText(fr['status.network'])).toBeInTheDocument();
    expect(screen.getByLabelText(fr['label.name'])).toHaveValue(VALID.name);
    expect(screen.getByLabelText(fr['label.body'])).toHaveValue(VALID.body);
    expect(screen.getByRole('button', { name: fr.submit })).toBeEnabled();
  });

  it('erreur 500 : message serveur, saisie conservee', async () => {
    fetchMock.mockResolvedValue(json(500, {}));
    setup();
    fill();
    submit();
    expect(await screen.findByText(fr['status.server'])).toBeInTheDocument();
    expect(screen.getByLabelText(fr['label.email'])).toHaveValue(VALID.email);
  });
});

describe('Contact : anti double envoi', () => {
  it('un double clic rapide n\'envoie qu\'une requete et desactive le bouton', async () => {
    let resolve;
    fetchMock.mockReturnValue(new Promise((r) => (resolve = r)));
    setup();
    fill();
    const form = screen.getByRole('button', { name: fr.submit }).closest('form');
    fireEvent.submit(form);
    fireEvent.submit(form); // second envoi avant tout re-rendu
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const btn = await screen.findByRole('button', { name: fr.sending });
    expect(btn).toHaveAttribute('aria-disabled', 'true');
    resolve(json(201, { ok: true }));
    expect(await screen.findByText(fr['status.success'])).toBeInTheDocument();
    expect(screen.getByRole('button', { name: fr.submit })).toBeEnabled();
  });
});

describe('Contact : validation locale', () => {
  it('champs vides : aucune requete, erreurs annoncees, focus sur le premier champ', () => {
    setup();
    submit();
    expect(fetchMock).not.toHaveBeenCalled();
    const name = screen.getByLabelText(fr['label.name']);
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(document.getElementById(name.getAttribute('aria-describedby'))).toHaveTextContent(fr['error.required']);
    expect(name).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent(fr['status.invalid']);
  });

  it('e-mail mal forme : message dedie', () => {
    setup();
    fill({ ...VALID, email: 'pas-un-email' });
    submit();
    expect(fetchMock).not.toHaveBeenCalled();
    const email = screen.getByLabelText(fr['label.email']);
    expect(document.getElementById(email.getAttribute('aria-describedby'))).toHaveTextContent(fr['error.email']);
  });
});

describe('Contact : honeypot', () => {
  it('est masque aux lecteurs d\'ecran, hors tabulation, sans autocompletion et vide par defaut', () => {
    setup();
    const trap = document.getElementById('contact-website');
    expect(trap).toHaveValue('');
    expect(trap).toHaveAttribute('tabindex', '-1');
    expect(trap).toHaveAttribute('autocomplete', 'off');
    expect(trap.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.queryByRole('textbox', { name: fr['label.website'] })).toBeNull(); // absent de l'arbre d'accessibilite
  });

  it('un champ piege rempli est transmis tel quel au serveur (qui l\'ecarte)', async () => {
    fetchMock.mockResolvedValue(json(201, { ok: true }));
    setup();
    fill();
    fireEvent.change(document.getElementById('contact-website'), { target: { value: 'spam' } });
    submit();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).website).toBe('spam');
  });
});

describe('Contact : page', () => {
  it('un seul h1, labels lies, liens sociaux sûrs et badge e-mail provisoire (DEV)', () => {
    setup();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const l of ['label.name', 'label.email', 'label.subject', 'label.body']) {
      expect(screen.getByLabelText(fr[l])).toBeRequired();
    }
    const gh = screen.getByRole('link', { name: /GitHub/ });
    expect(gh).toHaveAttribute('href', 'https://github.com/Mohamedademm');
    expect(gh).toHaveAttribute('rel', 'noopener noreferrer');
    expect(document.querySelector('[data-provisional="contact.email"]')).not.toBeNull();
    expect(document.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it('hors DEV : pas de badge provisoire', () => {
    vi.stubEnv('DEV', false);
    setup();
    expect(document.querySelector('[data-provisional]')).toBeNull();
  });
});

describe('Contact : accessibilite T8.6', () => {
  const focusBtn = () => {
    const b = screen.getByRole('button', { name: fr.submit });
    b.focus();
    return b;
  };
  it('garde le focus apres succes', async () => {
    fetchMock.mockResolvedValue(json(201, { ok: true }));
    setup();
    fill();
    const b = focusBtn();
    fireEvent.submit(b.closest('form'));
    await screen.findByText(fr['status.success']);
    expect(document.activeElement).not.toBe(document.body);
    expect(b).toHaveFocus();
  });
  it.each([[429, 'status.rate'], [500, 'status.server']])('garde le focus apres %i', async (code, key) => {
    fetchMock.mockResolvedValue(json(code, {}));
    setup();
    fill();
    const b = focusBtn();
    fireEvent.submit(b.closest('form'));
    await screen.findByText(fr[key]);
    expect(b).toHaveFocus();
  });
  it('le bouton n\'est jamais disabled pendant l\'envoi (le focus ne saute pas)', async () => {
    let resolve;
    fetchMock.mockReturnValue(new Promise((r) => (resolve = r)));
    setup();
    fill();
    const b = focusBtn();
    fireEvent.submit(b.closest('form'));
    const sending = await screen.findByRole('button', { name: fr.sending });
    expect(sending).not.toHaveAttribute('disabled');
    expect(sending).toHaveFocus();
    resolve(json(201, { ok: true }));
    await screen.findByText(fr['status.success']);
  });
  it('n\'envoie qu\'une fois en double clic', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    setup();
    fill();
    submit();
    const b = await screen.findByRole('button', { name: fr.sending });
    fireEvent.click(b);
    fireEvent.click(b);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('email spellcheck off', () => {
    setup();
    expect(screen.getByLabelText(fr['label.email'])).toHaveAttribute('spellcheck', 'false');
  });
  it('envoi vide : une seule region live', () => {
    const { container } = setup();
    submit();
    const form = container.querySelector('form');
    expect(form.querySelectorAll('[aria-live],[role="status"],[role="alert"]')).toHaveLength(1);
  });
});
