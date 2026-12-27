import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import Cv from './index.jsx';
import { json, mountPage, stubFetch } from '../Messages/testUtils.jsx';

const ID_PUB = 'a'.repeat(24);
const ID_OLD = 'b'.repeat(24);
const ID_DRAFT = 'c'.repeat(24);
const meta = (id, status, over = {}) => ({
  id,
  status,
  sha256: `${id[0]}1234567890abcdef`.padEnd(64, '0'),
  size: 130729,
  uploadedAt: '2026-12-01T10:00:00.000Z',
  publishedAt: status === 'draft' ? null : '2026-12-02T10:00:00.000Z',
  ...over,
});
const pdfBlob = () => ({ ok: true, status: 200, blob: async () => new Blob(['%PDF-1.4'], { type: 'application/pdf' }) });
const pdfFile = (name = 'cv.pdf', type = 'application/pdf') => new File(['%PDF-1.4 x'], name, { type });

beforeEach(() => {
  localStorage.setItem('lang', 'en');
  window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const listRoute = (items) => ['GET', '/api/cv/admin', () => json(200, { items })];
const fileRoute = ['GET', '/api/cv/admin/', () => pdfBlob()];
const fileInput = () => screen.getByLabelText('Choose a file');

describe('Admin CV', () => {
  it('refuse un fichier non PDF avec le message du serveur', async () => {
    stubFetch([
      ['PUT', '/api/cv', () => json(400, { error: { code: 'INVALID_PDF', message: 'File is not a valid PDF' } })],
      listRoute([]),
    ]);
    mountPage(<Cv />);
    await screen.findByText('No version yet.');
    fireEvent.change(fileInput(), { target: { files: [pdfFile()] } });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('File is not a valid PDF');
  });

  it('controle local : un .exe n envoie aucune requete', async () => {
    const calls = stubFetch([listRoute([])]);
    mountPage(<Cv />);
    await screen.findByText('No version yet.');
    fireEvent.change(fileInput(), { target: { files: [pdfFile('a.exe', 'application/x-msdownload')] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Only a PDF file can be uploaded.');
    expect(calls.some((c) => c.method === 'PUT')).toBe(false);
  });

  it('envoi en corps brut avec X-Requested-With', async () => {
    const calls = stubFetch([['PUT', '/api/cv', () => json(201, { cv: meta(ID_DRAFT, 'draft') })], listRoute([]), fileRoute]);
    mountPage(<Cv />);
    await screen.findByText('No version yet.');
    const file = pdfFile();
    fireEvent.change(fileInput(), { target: { files: [file] } });
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true));
    const put = calls.find((c) => c.method === 'PUT');
    expect(put.init.body).toBe(file);
    expect(put.init.headers['Content-Type']).toBe('application/pdf');
    expect(put.init.headers['x-requested-with']).toBe('portfolio');
    expect(put.init.credentials).toBe('include');
  });

  it('affiche le brouillon sans le publier', async () => {
    const calls = stubFetch([fileRoute, listRoute([meta(ID_DRAFT, 'draft')])]); // la route fichier d'abord : meme prefixe que la liste
    const { container } = mountPage(<Cv />);
    await waitFor(() => expect(container.querySelector('object[type="application/pdf"]')).not.toBeNull());
    expect(container.querySelector('object').getAttribute('data')).toBe('blob:preview');
    expect(calls.some((c) => c.url.includes(`/api/cv/admin/${ID_DRAFT}/file`))).toBe(true);
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    expect(screen.getByRole('button', { name: 'Publish this version' })).toBeDisabled();
  });

  it('publier exige la case a cocher', async () => {
    const calls = stubFetch([
      ['POST', `/api/cv/${ID_DRAFT}/publish`, () => json(200, { cv: meta(ID_DRAFT, 'published') })],
      listRoute([meta(ID_DRAFT, 'draft')]),
      fileRoute,
    ]);
    mountPage(<Cv />);
    const button = await screen.findByRole('button', { name: 'Publish this version' });
    fireEvent.click(button);
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    fireEvent.click(screen.getByRole('checkbox', { name: /contains only the information I want to make public/ }));
    expect(button).toBeEnabled();
    fireEvent.click(button);
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.url.endsWith(`/${ID_DRAFT}/publish`))).toBe(true));
    expect(calls.find((c) => c.method === 'POST').init.headers['x-requested-with']).toBe('portfolio');
  });

  it('changer de version selectionnee remet la confirmation de publication a zero', async () => {
    const ID_DRAFT2 = 'd'.repeat(24);
    stubFetch([listRoute([meta(ID_DRAFT, 'draft'), meta(ID_DRAFT2, 'draft')]), fileRoute]);
    mountPage(<Cv />);
    const box = await screen.findByRole('checkbox', { name: /contains only the information I want to make public/ });
    fireEvent.click(box);
    expect(box).toBeChecked();
    fireEvent.click(screen.getAllByRole('button', { name: 'Preview' }).at(-1));
    expect(screen.getByRole('checkbox', { name: /contains only the information I want to make public/ })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Publish this version' })).toBeDisabled();
  });

  it('supprimer le brouillon confirme ne confirme pas le brouillon suivant', async () => {
    const ID_DRAFT2 = 'd'.repeat(24);
    let items = [meta(ID_DRAFT, 'draft'), meta(ID_DRAFT2, 'draft')];
    const calls = stubFetch([
      ['DELETE', `/api/cv/${ID_DRAFT}`, () => {
        items = items.slice(1);
        return { ok: true, status: 204, json: async () => null };
      }],
      ['GET', `/api/cv/admin/`, () => pdfBlob()],
      ['GET', '/api/cv/admin', () => json(200, { items })],
    ]);
    mountPage(<Cv />);
    const name = /contains only the information I want to make public/;
    fireEvent.click(await screen.findByRole('checkbox', { name }));
    expect(screen.getByRole('checkbox', { name })).toBeChecked();
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Preview' })).toHaveLength(1));
    expect(screen.getByRole('checkbox', { name })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Publish this version' })).toBeDisabled();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('retablir une version archivee apres confirmation', async () => {
    const calls = stubFetch([
      ['POST', `/api/cv/${ID_OLD}/publish`, () => json(200, { cv: meta(ID_OLD, 'published') })],
      listRoute([meta(ID_PUB, 'published'), meta(ID_OLD, 'archived')]),
      fileRoute,
    ]);
    mountPage(<Cv />);
    const row = (await screen.findByText('Archived')).closest('li');
    fireEvent.click(within(row).getByRole('button', { name: 'Restore' }));
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.url.endsWith(`/${ID_OLD}/publish`))).toBe(true));
  });

  it('supprimer une version demande confirmation ; la version publiee n a pas de bouton', async () => {
    const calls = stubFetch([
      ['DELETE', `/api/cv/${ID_OLD}`, () => ({ ok: true, status: 204, json: async () => null })],
      listRoute([meta(ID_PUB, 'published'), meta(ID_OLD, 'archived')]),
      fileRoute,
    ]);
    mountPage(<Cv />);
    const published = (await screen.findByText('Published', { selector: 'li span, li strong, li p' })).closest('li');
    expect(within(published).queryByRole('button', { name: 'Delete' })).toBeNull();
    const row = screen.getByText('Archived').closest('li');
    fireEvent.click(within(row).getByRole('button', { name: 'Delete' }));
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE')).toBe(true));
  });

  it('exporter le CV publie telecharge le fichier (?download=1)', async () => {
    const calls = stubFetch([listRoute([meta(ID_PUB, 'published')]), fileRoute]);
    mountPage(<Cv />);
    fireEvent.click(await screen.findByRole('button', { name: 'Export the published CV' }));
    await waitFor(() => expect(calls.some((c) => c.url.includes(`/api/cv/admin/${ID_PUB}/file?download=1`))).toBe(true));
  });
});
