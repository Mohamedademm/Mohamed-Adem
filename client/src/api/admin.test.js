import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApiError, adminApi, CSRF_HEADER, CSRF_VALUE, request } from './admin.js';

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
let fetchMock;
beforeEach(() => {
  fetchMock = vi.fn().mockImplementation(async () => json(200, { ok: true }));
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const lastInit = () => fetchMock.mock.calls.at(-1)[1];

describe('api/admin : CSRF et cookies', () => {
  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('%s envoie l\'en-tete CSRF', async (m) => {
    await request(m, '/api/x', { body: m === 'DELETE' ? undefined : { a: 1 } });
    expect(lastInit().headers[CSRF_HEADER]).toBe(CSRF_VALUE);
  });

  it('GET n\'envoie pas l\'en-tete CSRF', async () => {
    await request('GET', '/api/x');
    expect(lastInit().headers[CSRF_HEADER]).toBeUndefined();
  });

  it('credentials: include sur chaque appel, corps JSON seulement s\'il y en a un', async () => {
    await adminApi.me();
    expect(lastInit().credentials).toBe('include');
    expect(lastInit().body).toBeUndefined();
    await adminApi.login('a@b.invalid', 'pw');
    expect(lastInit().credentials).toBe('include');
    expect(JSON.parse(lastInit().body)).toEqual({ email: 'a@b.invalid', password: 'pw' });
    expect(fetchMock.mock.calls.at(-1)[0]).toBe('/api/auth/login');
  });

  it('aucun stockage navigateur utilise', async () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    await adminApi.login('a@b.invalid', 'pw');
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('api/admin : erreurs normalisees', () => {
  it('401 : {status, code, message}, jamais le corps brut', async () => {
    fetchMock.mockResolvedValue(json(401, { error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' }, stack: 'SECRET-TRACE' }));
    const err = await adminApi.me().catch((e) => e);
    expect(err).toBeInstanceOf(AdminApiError);
    expect(err).toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    expect(JSON.stringify(err)).not.toContain('SECRET-TRACE');
  });

  it('corps non JSON : code generique selon le statut', async () => {
    fetchMock.mockResolvedValue(new Response('<html>boom</html>', { status: 502 }));
    const err = await adminApi.get('/api/x').catch((e) => e);
    expect(err).toMatchObject({ status: 502, code: 'SERVER_ERROR' });
    expect(err.message).not.toContain('boom');
  });

  it('400 : champs nettoyes (listes de textes seulement)', async () => {
    fetchMock.mockResolvedValue(json(400, { error: { code: 'VALIDATION_ERROR', message: 'bad', fields: { slug: ['trop court', 3], x: 'nope' } } }));
    const err = await adminApi.post('/api/projects', {}).catch((e) => e);
    expect(err.fields).toEqual({ slug: ['trop court'], x: ['nope'] });
  });

  it('400 : contrat reel du serveur (error.details = chaine par champ) lu dans err.fields', async () => {
    fetchMock.mockResolvedValue(json(400, { error: { code: 'VALIDATION_ERROR', message: 'bad', details: { 'title.fr': 'Required', _: 'Unrecognized key', n: 3 } } }));
    const err = await adminApi.post('/api/projects', {}).catch((e) => e);
    expect(err.fields).toEqual({ 'title.fr': ['Required'], _: ['Unrecognized key'] });
  });

  it('code non conforme remplace par un code generique', async () => {
    fetchMock.mockResolvedValue(json(403, { error: { code: '<script>alert(1)</script>', message: 'x' } }));
    expect((await adminApi.get('/api/x').catch((e) => e)).code).toBe('FORBIDDEN');
  });

  it('reseau : status 0, NETWORK_ERROR', async () => {
    fetchMock.mockRejectedValue(new TypeError('offline'));
    expect(await adminApi.me().catch((e) => e)).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });
});
