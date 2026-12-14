import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createCvRouter } from '../src/routes/cv.js';
import { createMemoryRepositories } from '../src/repositories/memory.js';
import { MAX_PDF_BYTES, validatePdfBytes } from '../src/schemas/cv.js';
import { env, CSRF, cookie } from './admin-helpers.js';

const pdf = (extra = '', { version = '1.4', eof = true } = {}) =>
  Buffer.from(`%PDF-${version}\n1 0 obj\n<< /Type /Catalog ${extra} >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n${eof ? '%%EOF\n' : ''}`, 'latin1');
const sha = (b) => createHash('sha256').update(b).digest('hex');

const mk = (opts = {}) => {
  const repos = createMemoryRepositories();
  const logs = [];
  const app = createApp({
    env,
    register: (a) => a.use('/api/cv', createCvRouter({ env, repos, audit: (e) => logs.push(e), ...opts })),
  });
  return { app, repos, logs };
};
const upload = (app, body, { auth = true, csrf = true, type = 'application/pdf' } = {}) => {
  let r = request(app).put('/api/cv');
  if (auth) r = r.set('Cookie', cookie());
  if (csrf) r = r.set(CSRF);
  if (type) r = r.set('Content-Type', type);
  return r.send(body);
};
const admin = (r) => r.set('Cookie', cookie()).set(CSRF);
const bin = (r) => r.buffer(true).parse((res, cb) => {
  const chunks = [];
  res.on('data', (c) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
});

describe('CV upload validation', () => {
  it('refuse un corps sans magic bytes %PDF-', async () => {
    const { app } = mk();
    const res = await upload(app, Buffer.from('MZ\x90\x00 not a pdf\n%%EOF'));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PDF');
  });

  it('refuse un HTML renomme en pdf (type application/pdf, contenu HTML)', async () => {
    const { app } = mk();
    const res = await upload(app, Buffer.from('<html><script>alert(1)</script></html>%%EOF'));
    expect(res.status).toBe(400);
  });

  it('refuse un PDF sans %%EOF final et une version > 2.0', async () => {
    const { app } = mk();
    expect((await upload(app, pdf('', { eof: false }))).status).toBe(400);
    expect((await upload(app, pdf('', { version: '2.1' }))).status).toBe(400);
    expect((await upload(app, pdf('', { version: '9.9' }))).status).toBe(400);
    expect((await upload(app, pdf('', { version: '2.0' }))).status).toBe(201);
  });

  it.each(['/JavaScript', '/JS (x)', '/Launch', '/OpenAction', '/AA <<>>', '/EmbeddedFile'])(
    'refuse un PDF contenant %s',
    async (marker) => {
      const { app } = mk();
      const res = await upload(app, pdf(marker));
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('ACTIVE_CONTENT');
    },
  );

  it('accepte une police a sous-ensemble /AAAAAA+Arial (pas de faux positif)', () => {
    expect(validatePdfBytes(pdf('/BaseFont /AAAAAA+Arial /JSON')).ok).toBe(true);
  });

  it('refuse > 5 Mo (413) et accepte pile 5 Mo', async () => {
    const { app } = mk();
    const big = Buffer.concat([pdf(), Buffer.alloc(MAX_PDF_BYTES)]);
    const res = await upload(app, big);
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    const head = Buffer.from('%PDF-1.4\n');
    const tail = Buffer.from('\n%%EOF\n');
    const exact = Buffer.concat([head, Buffer.alloc(MAX_PDF_BYTES - head.length - tail.length, 0x20), tail]);
    expect(exact.length).toBe(MAX_PDF_BYTES);
    expect((await upload(app, exact)).status).toBe(201);
  });

  it('refuse Content-Type text/html (415), et le type absent', async () => {
    const { app } = mk();
    const res = await upload(app, pdf(), { type: 'text/html' });
    expect(res.status).toBe(415);
    expect(res.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    expect((await upload(app, pdf(), { type: 'application/pdf-x' })).status).toBe(415);
    expect((await upload(app, pdf(), { type: 'application/octet-stream' })).status).toBe(415);
  });

  it('refuse un corps compresse (Content-Encoding) : pas de bombe de decompression', async () => {
    const { app } = mk();
    const res = await request(app)
      .put('/api/cv')
      .set('Cookie', cookie())
      .set(CSRF)
      .set('Content-Type', 'application/pdf')
      .set('Content-Encoding', 'gzip')
      .send(gzipSync(pdf()));
    expect(res.status).toBe(415);
  });

  it('refuse un corps vide (400)', async () => {
    const { app } = mk();
    const res = await upload(app, Buffer.alloc(0));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('EMPTY_BODY');
  });

  it('sans session 401 / sans CSRF 403', async () => {
    const { app, repos } = mk();
    expect((await upload(app, pdf(), { auth: false })).status).toBe(401);
    expect((await upload(app, pdf(), { csrf: false })).status).toBe(403);
    expect(await repos.cv.list()).toHaveLength(0);
  });

  it('11e envoi en une heure 429 (limite par IP et par compte)', async () => {
    const { app } = mk();
    for (let i = 0; i < 10; i += 1) {
      expect((await upload(app, pdf(`/N${i}`))).status).toBe(201);
    }
    const res = await upload(app, pdf('/N11'));
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });

  it('ignore tout nom de fichier du client : le nom servi est genere', async () => {
    const { app, repos } = mk();
    await repos.site.save(
      { profile: { name: 'Éloïse Dupont-Martin' } },
      0,
    );
    const res = await request(app)
      .put('/api/cv')
      .set('Cookie', cookie())
      .set(CSRF)
      .set('Content-Type', 'application/pdf')
      .set('Content-Disposition', 'attachment; filename="../../etc/passwd.pdf"')
      .set('X-File-Name', '../evil.pdf')
      .send(pdf());
    expect(res.status).toBe(201);
    expect(JSON.stringify(res.body)).not.toMatch(/passwd|evil/);
    await admin(request(app).post(`/api/cv/${res.body.cv.id}/publish`));
    const file = await request(app).get('/api/cv/file?download=1');
    expect(file.headers['content-disposition']).toBe('attachment; filename="CV-eloise-dupont-martin.pdf"');
  });

  it('meme PDF deja publie = 200 sans nouvelle version', async () => {
    const { app, repos } = mk();
    const body = pdf();
    const first = await upload(app, body);
    await admin(request(app).post(`/api/cv/${first.body.cv.id}/publish`));
    const again = await upload(app, body);
    expect(again.status).toBe(200);
    expect(again.body.duplicate).toBe(true);
    expect(await repos.cv.list()).toHaveLength(1);
  });
});

describe('CV publication et service', () => {
  const publish = async (app, body) => {
    const up = await upload(app, body);
    const pub = await admin(request(app).post(`/api/cv/${up.body.cv.id}/publish`));
    expect(pub.status).toBe(200);
    return up.body.cv.id;
  };

  it('brouillon non servi en public (404), visible pour l admin', async () => {
    const { app } = mk();
    const body = pdf('/Draft');
    const up = await upload(app, body);
    expect(up.body.cv.status).toBe('draft');
    expect((await request(app).get('/api/cv')).status).toBe(404);
    expect((await request(app).get('/api/cv/file')).status).toBe(404);
    expect((await request(app).get(`/api/cv/admin/${up.body.cv.id}/file`)).status).toBe(401);
    const file = await bin(admin(request(app).get(`/api/cv/admin/${up.body.cv.id}/file`)));
    expect(file.status).toBe(200);
    expect(file.body.equals(body)).toBe(true);
    expect(file.headers['cache-control']).toContain('no-store');
  });

  it('GET /api/cv/file renvoie nosniff, application/pdf et les octets exacts', async () => {
    const { app } = mk();
    const body = pdf('/Exact');
    await publish(app, body);
    const res = await bin(request(app).get('/api/cv/file'));
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-disposition']).toMatch(/^inline; filename="CV[a-z0-9-]*\.pdf"$/);
    expect(res.headers['cache-control']).toBe('public, max-age=300, must-revalidate');
    expect(res.headers['x-robots-tag']).toContain('noindex');
    expect(res.headers.etag).toBe(`"${sha(body)}"`);
    expect(sha(res.body)).toBe(sha(body));
    const cached = await request(app).get('/api/cv/file').set('If-None-Match', res.headers.etag);
    expect(cached.status).toBe(304);
  });

  it('?download=1 sert en attachment, jamais d injection d en-tete', async () => {
    const { app } = mk();
    await publish(app, pdf());
    const res = await request(app).get('/api/cv/file?download=1%0d%0aX-Evil:1');
    expect(res.headers['x-evil']).toBeUndefined();
    expect(res.headers['content-disposition']).toMatch(/^inline;/); // only the exact value "1" downloads
    const dl = await request(app).get('/api/cv/file?download=1');
    expect(dl.headers['content-disposition']).toMatch(/^attachment; filename="CV[a-z0-9-]*\.pdf"$/);
  });

  it('GET /api/cv ne renvoie que taille, empreinte et date (jamais d octets ni d id)', async () => {
    const { app } = mk();
    const body = pdf('/Meta');
    await publish(app, body);
    const res = await request(app).get('/api/cv');
    expect(Object.keys(res.body.cv).sort()).toEqual(['publishedAt', 'sha256', 'size']);
    expect(res.body.cv.sha256).toBe(sha(body));
    expect(res.body.cv.size).toBe(body.length);
  });

  it('publier une 4e version archive l ancienne, en garde 3 archivees au plus et retablit en un clic', async () => {
    const { app, repos } = mk();
    const ids = [];
    for (let i = 0; i < 5; i += 1) ids.push(await publish(app, pdf(`/V${i}`)));
    const list = await repos.cv.list();
    expect(list.filter((c) => c.status === 'published').map((c) => c.id)).toEqual([ids[4]]);
    expect(list.filter((c) => c.status === 'archived')).toHaveLength(3);
    expect(list.find((c) => c.id === ids[0])).toBeUndefined();
    // retablir une archive
    const back = await admin(request(app).post(`/api/cv/${ids[2]}/publish`));
    expect(back.status).toBe(200);
    expect((await repos.cv.getPublished()).id).toBe(ids[2]);
  });

  it('supprime un brouillon, refuse de supprimer la version publiee (409)', async () => {
    const { app, repos } = mk();
    const pubId = await publish(app, pdf('/P'));
    const draft = await upload(app, pdf('/D'));
    expect((await admin(request(app).delete(`/api/cv/${pubId}`))).status).toBe(409);
    expect((await admin(request(app).delete(`/api/cv/${draft.body.cv.id}`))).status).toBe(204);
    expect(await repos.cv.list()).toHaveLength(1);
  });

  it('publier / supprimer / lister : sans session 401, sans CSRF 403', async () => {
    const { app } = mk();
    const up = await upload(app, pdf());
    const id = up.body.cv.id;
    expect((await request(app).post(`/api/cv/${id}/publish`).set(CSRF)).status).toBe(401);
    expect((await request(app).post(`/api/cv/${id}/publish`).set('Cookie', cookie())).status).toBe(403);
    expect((await request(app).delete(`/api/cv/${id}`).set('Cookie', cookie())).status).toBe(403);
    expect((await request(app).delete(`/api/cv/${id}`).set(CSRF)).status).toBe(401);
    expect((await request(app).get('/api/cv/admin')).status).toBe(401);
  });

  it('id invalide ou inconnu = 404 (pas d erreur serveur, pas d injection)', async () => {
    const { app } = mk();
    for (const id of ['nope', '%24ne', '..%2F..%2Fx', '00000000-0000-0000-0000-000000000000']) {
      expect((await admin(request(app).post(`/api/cv/${id}/publish`))).status).toBe(404);
      expect((await admin(request(app).get(`/api/cv/admin/${id}/file`))).status).toBe(404);
    }
  });

  it('journal d audit sans contenu du fichier', async () => {
    const { app, logs } = mk();
    await publish(app, pdf('/Audit'));
    expect(logs.map((l) => l.action)).toEqual(['cv.upload', 'cv.publish']);
    expect(JSON.stringify(logs)).not.toContain('%PDF');
  });

  it('au plus 3 brouillons conserves', async () => {
    const { app, repos } = mk();
    for (let i = 0; i < 5; i += 1) await upload(app, pdf(`/D${i}`));
    expect(await repos.cv.list()).toHaveLength(3);
  });
});

describe('CV montage dans l application reelle', () => {
  it('buildServerApp expose /api/cv (404 JSON sans CV publie, pas la page 404 generique)', async () => {
    const { buildServerApp } = await import('../src/server.js');
    const app = buildServerApp({ env, repos: createMemoryRepositories(), github: {} });
    const res = await request(app).get('/api/cv');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('No CV published');
  });
});
