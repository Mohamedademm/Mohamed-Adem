import { describe, expect, it } from 'vitest';
import { asAdmin, cookie, makeApp, request, seedMessage } from './admin-helpers.js';

const ID_OK_UNKNOWN = 'a'.repeat(24);

async function setup(n = 3) {
  const ctx = makeApp();
  const ids = [];
  for (let i = 0; i < n; i += 1) {
    ids.push((await seedMessage(ctx.repos, { subject: `S${i}`, body: `<img src=x onerror=alert(${i})>` }))._id);
  }
  return { ...ctx, ids };
}

describe('admin messages', () => {
  it('list: 401 without cookie, paginated with total/unread, no ipHash, no-store', async () => {
    const { app, ids } = await setup(5);
    expect((await request(app).get('/api/messages')).status).toBe(401);
    await asAdmin(request(app).patch(`/api/messages/${ids[0]}`)).send({ read: true });
    const res = await asAdmin(request(app).get('/api/messages?page=2&limit=2'));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ page: 2, limit: 2, total: 5, unread: 4 });
    expect(res.body.messages).toHaveLength(2);
    expect(JSON.stringify(res.body)).not.toContain('ipHash');
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('GET /:id returns the message verbatim (body is data, not interpreted)', async () => {
    const { app, ids } = await setup(1);
    const res = await asAdmin(request(app).get(`/api/messages/${ids[0]}`));
    expect(res.status).toBe(200);
    expect(res.body.message).toEqual({
      id: ids[0],
      name: 'Visitor',
      email: 'visitor@example.test',
      subject: 'S0',
      body: '<img src=x onerror=alert(0)>',
      read: false,
      createdAt: expect.any(String),
    });
  });

  it('PATCH toggles read true then false and the list reflects it', async () => {
    const { app, ids } = await setup(2);
    const a = await asAdmin(request(app).patch(`/api/messages/${ids[0]}`)).send({ read: true });
    expect(a.status).toBe(200);
    expect(a.body.message.read).toBe(true);
    expect((await asAdmin(request(app).get('/api/messages'))).body.unread).toBe(1);
    const b = await asAdmin(request(app).patch(`/api/messages/${ids[0]}`)).send({ read: false });
    expect(b.body.message.read).toBe(false);
    expect((await asAdmin(request(app).get('/api/messages'))).body.unread).toBe(2);
  });

  it.each([
    [{}],
    [{ read: 'true' }],
    [{ read: 1 }],
    [{ read: true, body: 'tampered' }],
    [{ body: 'tampered' }],
    [{ $set: { read: true } }],
    [{ read: true, name: 'x' }],
  ])('PATCH refuses anything but {read: boolean}: %j', async (payload) => {
    const { app, ids } = await setup(1);
    const res = await asAdmin(request(app).patch(`/api/messages/${ids[0]}`)).send(payload);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const still = await asAdmin(request(app).get(`/api/messages/${ids[0]}`));
    expect(still.body.message).toMatchObject({ body: '<img src=x onerror=alert(0)>', name: 'Visitor', read: false });
  });

  it('DELETE removes the message (200 {ok:true}) then 404', async () => {
    const { app, ids } = await setup(2);
    const del = await asAdmin(request(app).delete(`/api/messages/${ids[0]}`));
    expect(del.status).toBe(200);
    expect(del.body).toEqual({ ok: true });
    expect((await asAdmin(request(app).get(`/api/messages/${ids[0]}`))).status).toBe(404);
    expect((await asAdmin(request(app).delete(`/api/messages/${ids[0]}`))).status).toBe(404);
    expect((await asAdmin(request(app).get('/api/messages'))).body.total).toBe(1);
  });

  it('every route answers 401 without cookie (JSON body)', async () => {
    const { app, ids } = await setup(1);
    for (const [method, url] of [
      ['get', '/api/messages'],
      ['get', `/api/messages/${ids[0]}`],
      ['patch', `/api/messages/${ids[0]}`],
      ['delete', `/api/messages/${ids[0]}`],
    ]) {
      const res = await request(app)[method](url).set('X-Requested-With', 'portfolio').send({ read: true });
      expect(res.status, `${method} ${url}`).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    }
  });

  it('mutations without the CSRF header answer 403 and change nothing', async () => {
    const { app, ids } = await setup(1);
    const p = await request(app).patch(`/api/messages/${ids[0]}`).set('Cookie', cookie()).send({ read: true });
    expect(p.status).toBe(403);
    expect(p.body.error.code).toBe('CSRF_REJECTED');
    const d = await request(app).delete(`/api/messages/${ids[0]}`).set('Cookie', cookie());
    expect(d.status).toBe(403);
    expect(d.body.error.code).toBe('CSRF_REJECTED');
    const still = await asAdmin(request(app).get(`/api/messages/${ids[0]}`));
    expect(still.body.message.read).toBe(false);
  });

  it('a foreign Origin is refused even with the header', async () => {
    const { app, ids } = await setup(1);
    const res = await asAdmin(request(app).delete(`/api/messages/${ids[0]}`)).set('Origin', 'https://evil.test');
    expect(res.status).toBe(403);
  });

  it.each([['abc'], ['123'], ['%24ne'], ['..%2F..'], ['g'.repeat(24)], ['a'.repeat(25)], [ID_OK_UNKNOWN]])(
    'invalid or unknown id %s answers the same normalised 404',
    async (id) => {
      const { app } = await setup(1);
      for (const [method, body] of [['get'], ['patch', { read: true }], ['delete']]) {
        const res = await asAdmin(request(app)[method](`/api/messages/${id}`)).send(body);
        expect(res.status, `${method} ${id}`).toBe(404);
        expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Message not found' } });
      }
    },
  );
});
