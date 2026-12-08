import { describe, expect, it } from 'vitest';
import { asAdmin, cookie, makeApp, request, validProject } from './admin-helpers.js';
import { projectCreateSchema, projectUpdateSchema } from '../src/schemas/project.js';

async function setup() {
  const ctx = makeApp();
  await ctx.repos.projects.create(validProject('live-one', { order: 2, published: true }));
  await ctx.repos.projects.create(validProject('draft-one', { order: 1, published: false }));
  await ctx.repos.projects.create(validProject('legacy-one', { order: 3 })); // no published field
  return ctx;
}

describe('admin projects: listing and drafts', () => {
  it('admin list includes drafts and exposes published/_id', async () => {
    const { app } = await setup();
    const res = await asAdmin(request(app).get('/api/projects/admin'));
    expect(res.status).toBe(200);
    expect(res.body.items.map((p) => p.slug)).toEqual(['draft-one', 'live-one', 'legacy-one']);
    expect(res.body.items[0].published).toBe(false);
    expect(res.body.items[0]).toHaveProperty('_id');
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('public list never returns a draft (legacy docs without the field stay public)', async () => {
    const { app } = await setup();
    const res = await request(app).get('/api/projects');
    expect(res.body.items.map((p) => p.slug)).toEqual(['live-one', 'legacy-one']);
    expect(JSON.stringify(res.body)).not.toContain('draft-one');
  });

  it('public detail of a draft is a normalised 404, admin detail works', async () => {
    const { app } = await setup();
    const pub = await request(app).get('/api/projects/draft-one');
    expect(pub.status).toBe(404);
    expect(pub.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
    const adm = await asAdmin(request(app).get('/api/projects/admin/draft-one'));
    expect(adm.status).toBe(200);
    expect(adm.body.project.published).toBe(false);
    const miss = await asAdmin(request(app).get('/api/projects/admin/nope'));
    expect(miss.status).toBe(404);
    expect(miss.body.error.code).toBe('NOT_FOUND');
  });

  it('public tech filter does not leak drafts', async () => {
    const { app } = await setup();
    const res = await request(app).get('/api/projects?tech=react');
    expect(res.body.items.map((p) => p.slug)).not.toContain('draft-one');
  });

  it('admin list needs a session (401) and rejects unknown params (400)', async () => {
    const { app } = await setup();
    expect((await request(app).get('/api/projects/admin')).status).toBe(401);
    expect((await request(app).get('/api/projects/admin/draft-one')).status).toBe(401);
    const bad = await asAdmin(request(app).get('/api/projects/admin?x=1'));
    expect(bad.status).toBe(400);
  });

  it('a draft created through the API stays hidden publicly', async () => {
    const { app } = await setup();
    const c = await asAdmin(request(app).post('/api/projects')).send(validProject('new-draft', { published: false }));
    expect(c.status).toBe(201);
    expect(c.body.project.published).toBe(false);
    expect((await request(app).get('/api/projects/new-draft')).status).toBe(404);
  });

  it('PUT can publish; DELETE without session is 401', async () => {
    const { app } = await setup();
    const up = await asAdmin(request(app).put('/api/projects/draft-one')).send({ published: true });
    expect(up.status).toBe(200);
    expect(up.body.project.published).toBe(true);
    expect((await request(app).get('/api/projects/draft-one')).status).toBe(200);
    expect((await request(app).delete('/api/projects/draft-one')).status).toBe(401);
  });

  it('mutations without the CSRF header answer 403 CSRF_REJECTED with a JSON body', async () => {
    const { app } = await setup();
    for (const [method, url] of [
      ['post', '/api/projects'],
      ['put', '/api/projects/live-one'],
      ['delete', '/api/projects/live-one'],
    ]) {
      const res = await request(app)[method](url).set('Cookie', cookie()).send({});
      expect(res.status, `${method} ${url}`).toBe(403);
      expect(res.body.error.code).toBe('CSRF_REJECTED');
    }
  });

  it('reserves the slugs that collide with API routes', async () => {
    const { app } = await setup();
    for (const slug of ['admin', 'import-github']) {
      const res = await asAdmin(request(app).post('/api/projects')).send(validProject(slug));
      expect(res.status).toBe(400);
      expect(res.body.error.details.slug).toBeDefined();
    }
  });
});

describe('admin projects: published / order / featured validation', () => {
  it('create defaults: published true, featured false, order 0', () => {
    const { order, ...rest } = validProject('x');
    void order;
    const r = projectCreateSchema.parse(rest);
    expect(r.published).toBe(true);
    expect(r.featured).toBe(false);
    expect(r.order).toBe(0);
  });

  it.each([
    ['published', 'yes'],
    ['published', 1],
    ['published', null],
    ['featured', 'true'],
    ['featured', 0],
    ['order', -1],
    ['order', 10001],
    ['order', 1.5],
    ['order', '3'],
    ['order', Number.NaN],
  ])('rejects %s=%j', (field, value) => {
    expect(projectCreateSchema.safeParse(validProject('x', { [field]: value })).success).toBe(false);
    expect(projectUpdateSchema.safeParse({ [field]: value }).success).toBe(false);
  });

  it.each([
    ['published', false],
    ['featured', true],
    ['order', 0],
    ['order', 10000],
  ])('accepts %s=%j', (field, value) => {
    expect(projectCreateSchema.safeParse(validProject('x', { [field]: value })).success).toBe(true);
    expect(projectUpdateSchema.safeParse({ [field]: value }).success).toBe(true);
  });

  it('API answers 400 with per-field details for bad published/order', async () => {
    const { app } = await setup();
    const res = await asAdmin(request(app).put('/api/projects/live-one')).send({ published: 'no', order: 99999 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(res.body.error.details).sort()).toEqual(['order', 'published']);
  });

  it('update strict: unknown field and slug change are rejected', async () => {
    const { app } = await setup();
    expect((await asAdmin(request(app).put('/api/projects/live-one')).send({ isAdmin: true })).status).toBe(400);
    expect((await asAdmin(request(app).put('/api/projects/live-one')).send({ slug: 'other' })).status).toBe(400);
  });

  it('PUT with only {featured} keeps published/order untouched', async () => {
    const { app } = await setup();
    const res = await asAdmin(request(app).put('/api/projects/draft-one')).send({ featured: true });
    expect(res.body.project).toMatchObject({ featured: true, published: false, order: 1 });
  });
});
