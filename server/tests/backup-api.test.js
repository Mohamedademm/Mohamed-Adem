import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createBackupRouter } from '../src/routes/backup.js';
import { createMemoryRepositories } from '../src/repositories/memory.js';
import { siteSeed } from '../src/seed/site.seed.js';
import { hasForbiddenKey } from '../src/schemas/backup.js';
import { sectionSchemas } from '../src/schemas/site.js';
import { env, CSRF, cookie, validProject, seedMessage } from './admin-helpers.js';

const silent = () => {};
const mk = async ({ projects = 2, audit = silent } = {}) => {
  const repos = createMemoryRepositories();
  for (let i = 0; i < projects; i += 1) await repos.projects.create(validProject(`p-${i}`, { order: i }));
  const app = createApp({
    env,
    register: (a) => a.use('/api/admin', createBackupRouter({ env, repos, audit })),
  });
  return { app, repos };
};
const exp = (app, q = '') => request(app).get(`/api/admin/export${q}`).set('Cookie', cookie());
const imp = (app, body, { q = 'dryRun=1', token, auth = true, csrf = true, raw = false } = {}) => {
  let r = request(app).post(`/api/admin/import?${q}`);
  if (auth) r = r.set('Cookie', cookie());
  if (csrf) r = r.set(CSRF);
  if (token) r = r.set('X-Import-Token', token);
  return raw ? r.set('Content-Type', 'application/json').send(body) : r.send(body);
};
const emptyDiff = { site: [], projects: { added: [], changed: [], removed: [] } };

describe('export / import global', () => {
  it('export sans cookie 401', async () => {
    const { app } = await mk();
    expect((await request(app).get('/api/admin/export')).status).toBe(401);
  });

  it('export sans messages par defaut', async () => {
    const { app, repos } = await mk();
    await seedMessage(repos, { email: 'secret.visitor@example.test' });
    const res = await exp(app);
    expect(res.status).toBe(200);
    expect(res.body.messages).toBeUndefined();
    const raw = JSON.stringify(res.body);
    expect(raw).not.toContain('secret.visitor@example.test');
    expect(raw).not.toMatch(/passwordHash|ipHash|JWT_SECRET/);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="portfolio-export-\d{4}-\d{2}-\d{2}\.json"$/);
    expect(res.body.formatVersion).toBe(1);
    expect(res.body.projects).toHaveLength(2);
    expect(res.body.projects[0]._id).toBeUndefined();
  });

  it('export ?messages=1 explicite avec avertissement, sans ipHash', async () => {
    const { app, repos } = await mk();
    await seedMessage(repos, { email: 'secret.visitor@example.test' });
    const res = await exp(app, '?messages=1');
    expect(res.body.messages).toHaveLength(1);
    expect(res.body.warning).toMatch(/tiers|third/i);
    expect(JSON.stringify(res.body)).not.toContain('ipHash');
  });

  it('round-trip sans diff', async () => {
    const { app, repos } = await mk();
    await repos.site.save({ ...structuredClone(siteSeed), toConfirm: [] }, 0);
    const dump = (await exp(app)).body;
    const res = await imp(app, dump);
    expect(res.status).toBe(200);
    expect(res.body.dryRun).toBe(true);
    expect(res.body.diff).toEqual(emptyDiff);
    expect(typeof res.body.token).toBe('string');
  });

  it('round-trip avec contenu jamais enregistre (graine, version 0) sans diff', async () => {
    const { app } = await mk({ projects: 0 });
    const res = await imp(app, (await exp(app)).body);
    expect(res.body.diff).toEqual(emptyDiff);
  });

  it('dryRun=1 ne modifie rien et dit ce qui change', async () => {
    const { app, repos } = await mk();
    const dump = (await exp(app)).body;
    dump.projects[0].role = 'Autre role';
    dump.projects.pop();
    dump.projects.push(validProject('nouveau', { order: 9 }));
    dump.site.footer.text.fr = 'Pied modifie';
    const res = await imp(app, dump);
    expect(res.status).toBe(200);
    expect(res.body.diff.site).toEqual(['footer']);
    expect(res.body.diff.projects).toEqual({ added: ['nouveau'], changed: ['p-0'], removed: ['p-1'] });
    expect((await repos.projects.getBySlug('p-0')).role).toBe('Developer');
    expect(await repos.site.get()).toBeNull();
  });

  it('import sans dry-run prealable refuse', async () => {
    const { app, repos } = await mk();
    const dump = (await exp(app)).body;
    dump.projects = [];
    const res = await imp(app, dump, { q: 'dryRun=0&allowEmptyProjects=1' });
    expect(res.status).toBe(428);
    expect(res.body.error.code).toBe('CONFIRMATION_REQUIRED');
    expect(await repos.projects.count()).toBe(2);
  });

  it('import refuse un jeton forge ou lie a un autre contenu', async () => {
    const { app, repos } = await mk();
    const dump = (await exp(app)).body;
    const other = structuredClone(dump);
    other.projects = [];
    const { token } = (await imp(app, other, { q: 'dryRun=1&allowEmptyProjects=1' })).body;
    expect((await imp(app, dump, { q: 'dryRun=0', token })).status).toBe(403);
    expect((await imp(app, other, { q: 'dryRun=0&allowEmptyProjects=1', token: 'x.y' })).status).toBe(403);
    expect(await repos.projects.count()).toBe(2);
  });

  it('import avec jeton valide applique, puis un second dry-run est vide', async () => {
    const { app, repos } = await mk();
    const dump = (await exp(app)).body;
    dump.projects = [validProject('seul', { order: 1 })];
    dump.site.footer.text.en = 'Footer changed';
    const { token } = (await imp(app, dump)).body;
    const res = await imp(app, dump, { q: 'dryRun=0', token });
    expect(res.status).toBe(200);
    expect(res.body.applied).toBe(true);
    expect((await repos.projects.list({ includeDrafts: true })).map((p) => p.slug)).toEqual(['seul']);
    expect((await repos.site.get()).footer.text.en).toBe('Footer changed');
    expect((await imp(app, dump)).body.diff).toEqual(emptyDiff);
  });

  it('import refuse si le contenu a change depuis le dry-run (409)', async () => {
    const { app, repos } = await mk();
    const dump = (await exp(app)).body;
    dump.site.footer.text.fr = 'Pied A';
    const { token } = (await imp(app, dump)).body;
    await repos.site.save({ ...structuredClone(siteSeed), toConfirm: [] }, 0); // version 0 -> 1
    expect((await imp(app, dump, { q: 'dryRun=0', token })).status).toBe(409);
  });

  it('jeton lie aux projets : projet cree par un autre appel apres l apercu => 409, rien n est supprime', async () => {
    const { app, repos } = await mk();
    const dump = (await exp(app)).body;
    dump.projects = dump.projects.filter((p) => p.slug !== 'p-0'); // l apercu supprime a
    const { token } = (await imp(app, dump)).body;
    await repos.projects.create(validProject('b', { order: 5 })); // un autre appel cree b
    const res = await imp(app, dump, { q: 'dryRun=0', token });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('VERSION_CONFLICT');
    expect((await repos.projects.list({ includeDrafts: true })).map((p) => p.slug).sort()).toEqual(['b', 'p-0', 'p-1']);
  });

  it('jeton lie aux projets : projet modifie apres l apercu => 409', async () => {
    const { app, repos } = await mk();
    const dump = (await exp(app)).body;
    dump.projects[1].role = 'Lead';
    const { token } = (await imp(app, dump)).body;
    await repos.projects.update('p-0', { role: 'Modifie ailleurs' });
    expect((await imp(app, dump, { q: 'dryRun=0', token })).status).toBe(409);
  });

  it('import limite en debit (429 RATE_LIMITED) sans toucher aux autres routes admin', async () => {
    const { app } = await mk();
    let last;
    for (let i = 0; i < 31; i += 1) last = await imp(app, { bad: true });
    expect(last.status).toBe(429);
    expect(last.body.error.code).toBe('RATE_LIMITED');
    expect((await exp(app)).status).toBe(200);
  });

  it('dryRun absent ou invalide = 400', async () => {
    const { app } = await mk();
    const dump = (await exp(app)).body;
    expect((await imp(app, dump, { q: '' })).status).toBe(400);
    expect((await imp(app, dump, { q: 'dryRun=2' })).status).toBe(400);
  });

  it('import refuse les cles $ et __proto__', async () => {
    const { app, repos } = await mk();
    const dump = JSON.stringify((await exp(app)).body);
    const withOp = dump.replace('"role":"Developer"', '"role":{"$ne":1}');
    expect(withOp).not.toBe(dump);
    expect((await imp(app, withOp, { raw: true })).status).toBe(400);
    const withProto = dump.replace(/^\{/, '{"__proto__":{"polluted":true},');
    const r2 = await imp(app, withProto, { raw: true });
    expect(r2.status).toBe(400);
    const nested = dump.replace('"stack":["React"]', '"stack":["React"],"__proto__":{"x":1}');
    expect((await imp(app, nested, { raw: true })).status).toBe(400);
    const dotted = dump.replace('"role":"Developer"', '"role":"Developer","a.b":1');
    expect((await imp(app, dotted, { raw: true })).status).toBe(400);
    expect({}.polluted).toBeUndefined();
    expect(await repos.projects.count()).toBe(2);
  });

  it('import refuse les champs inconnus, les URL javascript: et les doublons de slug', async () => {
    const { app } = await mk();
    const base = (await exp(app)).body;
    const a = structuredClone(base);
    a.extra = 1;
    expect((await imp(app, a)).status).toBe(400);
    const b = structuredClone(base);
    b.site.social = [{ id: 'x', label: 'X', url: 'javascript:alert(1)', order: 1 }];
    expect((await imp(app, b)).status).toBe(400);
    const c = structuredClone(base);
    c.projects.push(structuredClone(c.projects[0]));
    expect((await imp(app, c)).status).toBe(400);
    const d = structuredClone(base);
    d.formatVersion = 2;
    expect((await imp(app, d)).status).toBe(400);
  });

  it('import ignore les messages du fichier (jamais reinjectes)', async () => {
    const { app, repos } = await mk();
    await seedMessage(repos);
    const dump = (await exp(app, '?messages=1')).body;
    const res = await imp(app, dump);
    expect(res.status).toBe(200);
    expect(res.body.ignoredMessages).toBe(1);
    const { token } = res.body;
    await imp(app, dump, { q: 'dryRun=0', token });
    expect(await repos.messages.count()).toBe(1);
  });

  it('import sans cookie 401, sans CSRF 403', async () => {
    const { app } = await mk();
    const dump = (await exp(app)).body;
    expect((await imp(app, dump, { auth: false })).status).toBe(401);
    expect((await imp(app, dump, { csrf: false })).status).toBe(403);
  });

  it('fichier > 1 Mo = 413', async () => {
    const { app } = await mk();
    const big = JSON.stringify({ format: 'x', pad: 'a'.repeat(1024 * 1024 + 10) });
    expect((await imp(app, big, { raw: true })).status).toBe(413);
  });

  it('accepte un export de plus de 100 Ko (limite JSON globale contournee pour cette route seule)', async () => {
    const { app } = await mk({ projects: 0 });
    const dump = (await exp(app)).body;
    dump.projects = Array.from({ length: 40 }, (_, i) =>
      validProject(`gros-${i}`, { order: i, problem: { fr: 'a'.repeat(2000), en: 'b'.repeat(2000) } }),
    );
    expect(JSON.stringify(dump).length).toBeGreaterThan(100 * 1024);
    const res = await imp(app, dump);
    expect(res.status).toBe(200);
    expect(res.body.diff.projects.added).toHaveLength(40);
  });

  it('les autres routes gardent la limite de 100 Ko', async () => {
    const { app } = await mk();
    const r = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ pad: 'a'.repeat(120 * 1024) }));
    expect(r.status).toBe(413);
  });
});

describe('import coherent et liste vide', () => {
  it("echec de replaceAll n'ecrit pas le site", async () => {
    const { app, repos } = await mk();
    const dump = (await exp(app)).body;
    dump.site.footer.text.fr = 'Pied modifie';
    dump.projects[0].role = 'Autre role';
    const { token } = (await imp(app, dump)).body;
    repos.projects.replaceAll = async () => {
      throw new Error('boom');
    };
    const res = await imp(app, dump, { q: 'dryRun=0', token });
    expect(res.status).toBe(500);
    expect(await repos.site.get()).toBeNull();
    expect((await repos.projects.getBySlug('p-0')).role).toBe('Developer');
  });

  it("echec de l'ecriture du site restaure les projets", async () => {
    const audit = vi.fn();
    const { app, repos } = await mk({ audit });
    const before = (await exp(app)).body.projects;
    const dump = (await exp(app)).body;
    dump.site.footer.text.fr = 'Pied modifie';
    dump.projects = [validProject('seul', { order: 1 })];
    const { token } = (await imp(app, dump)).body;
    const slugs = async () => (await repos.projects.list({ includeDrafts: true })).map((p) => p.slug).sort();
    let seenAtSiteWrite;
    repos.site.save = async () => {
      seenAtSiteWrite = await slugs(); // les projets sont deja remplaces : il y a bien quelque chose a restaurer
      throw new Error('boom');
    };
    expect((await imp(app, dump, { q: 'dryRun=0', token })).status).toBe(500);
    expect(seenAtSiteWrite).toEqual(['seul']);
    expect(await slugs()).toEqual(['p-0', 'p-1']);
    expect((await exp(app)).body.projects).toEqual(before);
    expect(audit).not.toHaveBeenCalledWith(expect.objectContaining({ action: 'backup.import.rollback-failed' }));
  });

  it('ecriture partielle des projets : la liste d origine est restauree', async () => {
    const { app, repos } = await mk();
    const before = (await exp(app)).body.projects;
    const dump = (await exp(app)).body;
    dump.projects = [validProject('seul', { order: 1 })];
    const { token } = (await imp(app, dump)).body;
    const replaceAll = repos.projects.replaceAll;
    let calls = 0;
    repos.projects.replaceAll = async (list) => {
      calls += 1;
      await replaceAll(list);
      if (calls === 1) throw new Error('boom a mi-parcours');
    };
    expect((await imp(app, dump, { q: 'dryRun=0', token })).status).toBe(500);
    expect((await exp(app)).body.projects).toEqual(before);
  });

  it('restauration des projets en echec : audit et log sans donnees sensibles', async () => {
    const audit = vi.fn();
    const { app, repos } = await mk({ audit });
    const dump = (await exp(app)).body;
    dump.site.footer.text.fr = 'Pied modifie';
    dump.projects = [validProject('seul', { order: 1 })];
    const { token } = (await imp(app, dump)).body;
    const replaceAll = repos.projects.replaceAll;
    let calls = 0;
    repos.projects.replaceAll = async (list) => {
      calls += 1;
      if (calls === 1) return replaceAll(list);
      throw new TypeError('mongodb://user:s3cret@host/db');
    };
    repos.site.save = async () => {
      throw new Error('boom');
    };
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const res = await imp(app, dump, { q: 'dryRun=0', token });
      expect(res.status).toBe(500);
      expect(calls).toBe(2);
      expect(audit).toHaveBeenCalledWith({ action: 'backup.import.rollback-failed', error: 'TypeError' });
      expect(log).toHaveBeenCalledWith('[backup] import rollback failed: TypeError');
      expect(JSON.stringify([log.mock.calls.map((c) => c.map(String)), audit.mock.calls, res.body])).not.toContain('s3cret');
    } finally {
      log.mockRestore();
    }
  });

  it('import sans projets refuse sans drapeau', async () => {
    const { app, repos } = await mk();
    const dump = (await exp(app)).body;
    dump.projects = [];
    const dry = await imp(app, dump);
    expect(dry.status).toBe(400);
    expect(dry.body.error.code).toBe('EMPTY_PROJECTS');
    expect(await repos.projects.count()).toBe(2);
  });

  it('import sans projets accepte avec drapeau lie au jeton', async () => {
    const { app, repos } = await mk();
    const dump = (await exp(app)).body;
    dump.projects = [];
    const { token } = (await imp(app, dump, { q: 'dryRun=1&allowEmptyProjects=1' })).body;
    expect((await imp(app, dump, { q: 'dryRun=0', token })).status).toBe(403);
    const ok = await imp(app, dump, { q: 'dryRun=0&allowEmptyProjects=1', token });
    expect(ok.status).toBe(200);
    expect(await repos.projects.count()).toBe(0);
  });
});

describe("e-mail du contenu (injection d'en-tete mailto)", () => {
  const c = (value) =>
    sectionSchemas.contact.safeParse({ email: { value, visible: true }, phone: { value: '', visible: false }, city: '' });
  it('refuse ?, &, espaces et retours ligne', () => {
    for (const v of ['a@b.co?cc=x', 'a@b.co&bcc=x', 'a@b.co?subject=hi', 'a b@c.co', 'a@b.co\nBcc: x@y.zz', 'a@b.co\r\nx', 'a@b .co']) {
      expect(c(v).success, v).toBe(false);
    }
    expect(c('jean.dupont@example.test').success).toBe(true);
  });
});

describe('hasForbiddenKey (defense en profondeur, independante du schema strict)', () => {
  it('detecte $, point, __proto__, constructor, prototype a toute profondeur', () => {
    expect(hasForbiddenKey({ a: { b: [{ $ne: 1 }] } })).toBe(true);
    expect(hasForbiddenKey({ 'a.b': 1 })).toBe(true);
    expect(hasForbiddenKey(JSON.parse('{"x":{"__proto__":{"y":1}}}'))).toBe(true);
    expect(hasForbiddenKey({ constructor: 1 })).toBe(true);
    expect(hasForbiddenKey({ prototype: 1 })).toBe(true);
    expect(hasForbiddenKey({ a: { b: ['ok', { c: 1 }] } })).toBe(false);
  });
  it('refuse une imbrication excessive', () => {
    let o = { v: 1 };
    for (let i = 0; i < 30; i += 1) o = { n: o };
    expect(hasForbiddenKey(o)).toBe(true);
  });
});
