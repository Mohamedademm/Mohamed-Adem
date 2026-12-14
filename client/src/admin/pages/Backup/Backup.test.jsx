import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import Backup from './index.jsx';
import { json, mountPage, stubFetch } from '../Messages/testUtils.jsx';

beforeEach(() => {
  localStorage.setItem('lang', 'en');
  window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const jsonFile = (text, name = 'export.json') => new File([text], name, { type: 'application/json' });
const CONFIRM_EN = 'I understand this replaces the current content.';
const input = () => screen.getByLabelText('Choose a JSON file');
const diff = (over = {}) => ({ site: ['about'], projects: { added: ['new-one'], changed: [], removed: ['old-one'] }, ...over });
const dry = (d = diff()) => ({ dryRun: true, diff: d, ignoredMessages: 2, token: 'tok.1.mac', expiresInSeconds: 600 });

describe('Admin Sauvegarde', () => {
  it('import affiche le diff avant de confirmer, puis applique avec le jeton', async () => {
    const calls = stubFetch([
      ['POST', '/api/admin/import?dryRun=1', () => json(200, dry())],
      ['POST', '/api/admin/import?dryRun=0', () => json(200, { applied: true, diff: diff() })],
    ]);
    mountPage(<Backup />);
    fireEvent.change(input(), { target: { files: [jsonFile('{"site":{},"projects":[]}')] } });
    expect(await screen.findByText('new-one')).toBeInTheDocument();
    expect(screen.getByText('old-one')).toBeInTheDocument();
    expect(screen.getByText('about')).toBeInTheDocument();
    expect(screen.getByText(/ignored: 2/)).toBeInTheDocument();
    expect(calls.some((c) => c.url.endsWith('dryRun=0'))).toBe(false);
    fireEvent.click(screen.getByRole('checkbox', { name: CONFIRM_EN }));
    fireEvent.click(screen.getByRole('button', { name: 'Apply the import' }));
    await waitFor(() => expect(calls.some((c) => c.url.endsWith('dryRun=0'))).toBe(true));
    const apply = calls.find((c) => c.url.endsWith('dryRun=0'));
    expect(apply.init.headers['x-import-token']).toBe('tok.1.mac');
    expect(apply.init.headers['x-requested-with']).toBe('portfolio');
    expect(JSON.parse(apply.init.body)).toEqual({ site: {}, projects: [] });
    expect(await screen.findByText('Import applied.')).toBeInTheDocument();
  });

  it('diff vide : rien a importer, pas de bouton Appliquer', async () => {
    stubFetch([['POST', '/api/admin/import?dryRun=1', () => json(200, dry({ site: [], projects: { added: [], changed: [], removed: [] } }))]]);
    mountPage(<Backup />);
    fireEvent.change(input(), { target: { files: [jsonFile('{}')] } });
    expect(await screen.findByText(/Nothing to import/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apply the import' })).toBeNull();
  });

  it('JSON invalide : erreur locale, aucune requete', async () => {
    const calls = stubFetch([]);
    mountPage(<Backup />);
    fireEvent.change(input(), { target: { files: [jsonFile('{pas du json')] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('This file is not valid JSON.');
    expect(calls).toHaveLength(0);
  });

  it('erreur serveur 400 de l import : libelle local selon le code (pas le message anglais du serveur), pas de bouton Appliquer', async () => {
    stubFetch([['POST', '/api/admin/import?dryRun=1', () => json(400, { error: { code: 'VALIDATION_ERROR', message: 'Invalid request body' } })]]);
    mountPage(<Backup />);
    fireEvent.change(input(), { target: { files: [jsonFile('{}')] } });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The file content is not valid for an import.');
    expect(alert).not.toHaveTextContent('Invalid request body');
    expect(screen.queryByRole('button', { name: 'Apply the import' })).toBeNull();
  });

  it('erreur serveur 400 en francais : libelle FR', async () => {
    localStorage.setItem('lang', 'fr');
    stubFetch([['POST', '/api/admin/import?dryRun=1', () => json(400, { error: { code: 'VALIDATION_ERROR', message: 'Invalid request body' } })]]);
    mountPage(<Backup />);
    fireEvent.change(screen.getByLabelText(/JSON/), { target: { files: [jsonFile('{}')] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Le contenu du fichier est invalide pour un import.');
  });

  it('Appliquer reste desactive tant que la case de confirmation n est pas cochee, et aucun POST dryRun=0 sans elle', async () => {
    const calls = stubFetch([
      ['POST', '/api/admin/import?dryRun=1', () => json(200, dry())],
      ['POST', '/api/admin/import?dryRun=0', () => json(200, { applied: true, diff: diff() })],
    ]);
    mountPage(<Backup />);
    fireEvent.change(input(), { target: { files: [jsonFile('{}')] } });
    const apply = await screen.findByRole('button', { name: 'Apply the import' });
    expect(apply).toBeDisabled();
    fireEvent.click(apply);
    expect(calls.some((c) => c.url.endsWith('dryRun=0'))).toBe(false);
    fireEvent.click(screen.getByRole('checkbox', { name: CONFIRM_EN }));
    expect(apply).toBeEnabled();
    fireEvent.click(screen.getByRole('checkbox', { name: CONFIRM_EN }));
    expect(apply).toBeDisabled();
  });

  it('Annuler l import : ferme le diff, aucun POST dryRun=0, la confirmation repart decochee au fichier suivant', async () => {
    const calls = stubFetch([['POST', '/api/admin/import?dryRun=1', () => json(200, dry())]]);
    mountPage(<Backup />);
    fireEvent.change(input(), { target: { files: [jsonFile('{}')] } });
    await screen.findByText('new-one');
    fireEvent.click(screen.getByRole('checkbox', { name: CONFIRM_EN }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel the import' }));
    expect(screen.queryByText('new-one')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Import cancelled');
    fireEvent.change(input(), { target: { files: [jsonFile('{}')] } });
    await screen.findByText('new-one');
    expect(screen.getByRole('checkbox', { name: CONFIRM_EN })).not.toBeChecked();
    expect(calls.some((c) => c.url.endsWith('dryRun=0'))).toBe(false);
  });

  it('export : sans messages par defaut, avec messages=1 seulement si coche', async () => {
    const blob = { ok: true, status: 200, blob: async () => new Blob(['{}'], { type: 'application/json' }) };
    const calls = stubFetch([['GET', '/api/admin/export', () => blob]]);
    mountPage(<Backup />);
    fireEvent.click(screen.getByRole('button', { name: 'Export everything (JSON)' }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].url).toBe('/api/admin/export');
    fireEvent.click(screen.getByRole('checkbox', { name: /visitor messages/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Export everything (JSON)' }));
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1].url).toBe('/api/admin/export?messages=1');
  });
});
