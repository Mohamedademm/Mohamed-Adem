import { describe, expect, it } from 'vitest';
import { projectCreateSchema, projectUpdateSchema } from '../../../../server/src/schemas/project.js';
import { emptyForm, fromProject, toPayload, validateProject } from './project.js';

const bi = (t) => ({ fr: t, en: t });
const base = () => ({
  slug: 'mon-projet',
  title: bi('Titre'), summary: bi('Resume'), problem: bi('P'), solution: bi('S'), result: bi('R'),
  stack: ['React'], role: 'Dev', repos: ['https://github.com/o/r'],
  demo: { type: 'live', url: 'https://exemple.test/demo' },
  media: [{ url: 'https://exemple.test/a.png', alt: bi('alt') }],
  featured: false, published: true, order: 0, toConfirm: false,
});
const mut = (fn) => { const b = base(); fn(b); return b; };
const long = (n) => 'x'.repeat(n);
const gh = (n) => Array.from({ length: n }, (_, i) => `https://github.com/o/r${i}`);

const CASES = {
  valide: base(),
  'slug vide': mut((b) => { b.slug = ''; }),
  'slug 80': mut((b) => { b.slug = 'a'.repeat(80); }),
  'slug 81': mut((b) => { b.slug = 'a'.repeat(81); }),
  'slug majuscule': mut((b) => { b.slug = 'Abc'; }),
  'slug espace': mut((b) => { b.slug = 'a b'; }),
  'slug admin': mut((b) => { b.slug = 'admin'; }),
  'slug import-github': mut((b) => { b.slug = 'import-github'; }),
  'titre 120': mut((b) => { b.title.fr = long(120); }),
  'titre 121': mut((b) => { b.title.en = long(121); }),
  'titre blanc': mut((b) => { b.title.fr = '   '; }),
  'titre en manquant': mut((b) => { delete b.title.en; }),
  'resume 500': mut((b) => { b.summary.fr = long(500); }),
  'resume 501': mut((b) => { b.summary.fr = long(501); }),
  'probleme 2000': mut((b) => { b.problem.fr = long(2000); }),
  'probleme 2001': mut((b) => { b.problem.en = long(2001); }),
  'solution 2001': mut((b) => { b.solution.fr = long(2001); }),
  'resultat vide': mut((b) => { b.result.fr = ''; }),
  'stack 30': mut((b) => { b.stack = Array.from({ length: 30 }, (_, i) => `t${i}`); }),
  'stack 31': mut((b) => { b.stack = Array.from({ length: 31 }, (_, i) => `t${i}`); }),
  'stack item 40': mut((b) => { b.stack = [long(40)]; }),
  'stack item 41': mut((b) => { b.stack = [long(41)]; }),
  'stack item vide': mut((b) => { b.stack = ['']; }),
  'role vide': mut((b) => { b.role = ''; }),
  'role 120': mut((b) => { b.role = long(120); }),
  'role 121': mut((b) => { b.role = long(121); }),
  'repos 10': mut((b) => { b.repos = gh(10); }),
  'repos 11': mut((b) => { b.repos = gh(11); }),
  'repo gitlab': mut((b) => { b.repos = ['https://gitlab.com/o/r']; }),
  'repo http': mut((b) => { b.repos = ['http://github.com/o/r']; }),
  'repo javascript': mut((b) => { b.repos = ['javascript:alert(1)']; }),
  'repo www': mut((b) => { b.repos = ['https://www.github.com/o/r']; }),
  'demo none': mut((b) => { b.demo = { type: 'none' }; }),
  'demo type inconnu': mut((b) => { b.demo = { type: 'iframe' }; }),
  'demo javascript': mut((b) => { b.demo.url = 'javascript:alert(1)'; }),
  'demo data': mut((b) => { b.demo.url = 'data:text/html,<b>x</b>'; }),
  'demo relative': mut((b) => { b.demo.url = '/x'; }),
  'demo http': mut((b) => { b.demo.url = 'http://exemple.test/'; }),
  'demo url 501': mut((b) => { b.demo.url = `https://e.test/${long(500)}`; }),
  'media javascript': mut((b) => { b.media[0].url = 'javascript:alert(1)'; }),
  'media alt manquant': mut((b) => { delete b.media[0].alt.en; }),
  'media alt 201': mut((b) => { b.media[0].alt.fr = long(201); }),
  'media 20': mut((b) => { b.media = Array.from({ length: 20 }, () => base().media[0]); }),
  'media 21': mut((b) => { b.media = Array.from({ length: 21 }, () => base().media[0]); }),
  'order -1': mut((b) => { b.order = -1; }),
  'order 10000': mut((b) => { b.order = 10000; }),
  'order 10001': mut((b) => { b.order = 10001; }),
  'order 1.5': mut((b) => { b.order = 1.5; }),
  'order NaN': mut((b) => { b.order = Number.NaN; }),
  'featured texte': mut((b) => { b.featured = 'oui'; }),
};

const zodKeys = (r) =>
  r.success
    ? []
    : [...new Set(r.error.issues.map((i) => (['stack', 'repos'].includes(i.path[0]) ? i.path[0] : i.path.join('.'))))].sort();

describe('validation miroir de project.js (parite avec Zod)', () => {
  for (const [name, payload] of Object.entries(CASES)) {
    it(`create : ${name}`, () => {
      const z = projectCreateSchema.safeParse(payload);
      const mine = validateProject(payload, { mode: 'create' });
      expect(mine.ok).toBe(z.success);
      expect(Object.keys(mine.errors).sort()).toEqual(zodKeys(z));
    });
  }

  it('update : slug ignore, memes bornes que projectUpdateSchema', () => {
    const { slug: _s, ...ok } = base();
    void _s;
    const { slug: _t, ...tooLong } = mut((b) => { b.title.fr = long(121); });
    void _t;
    expect(validateProject(ok, { mode: 'update' }).ok).toBe(projectUpdateSchema.safeParse(ok).success);
    expect(validateProject(tooLong, { mode: 'update' }).ok).toBe(projectUpdateSchema.safeParse(tooLong).success);
    expect(validateProject(tooLong, { mode: 'update' }).errors['title.fr']).toBeTruthy();
  });

  it('plus strict que le serveur uniquement sur les identifiants embarques dans une URL', () => {
    const p = mut((b) => { b.demo.url = 'https://user:pw@exemple.test/'; });
    expect(projectCreateSchema.safeParse(p).success).toBe(true);
    expect(validateProject(p).errors['demo.url']).toBe('url');
  });

  it('pas de blocage sur une entree pathologique (ReDoS)', () => {
    const p = mut((b) => { b.slug = `${'a-'.repeat(40)}!`; b.title.fr = ' '.repeat(100000); });
    const t = Date.now();
    validateProject(p);
    expect(Date.now() - t).toBeLessThan(200);
  });
});

describe('toPayload / fromProject', () => {
  it('formulaire vide -> payload invalide (champs requis)', () => {
    const r = validateProject(toPayload(emptyForm()));
    expect(r.ok).toBe(false);
    expect(r.errors.slug).toBe('required');
  });
  it('aller-retour : fromProject puis toPayload redonne un projet valide', () => {
    const body = toPayload(fromProject(base()), { mode: 'create' });
    expect(validateProject(body).ok).toBe(true);
    expect(body.stack).toEqual(['React']);
    expect(body.demo).toEqual({ type: 'live', url: 'https://exemple.test/demo' });
    expect(projectCreateSchema.safeParse(body).success).toBe(true);
  });
  it('edit : le slug est omis du corps', () => {
    expect('slug' in toPayload(fromProject(base()), { mode: 'edit' })).toBe(false);
  });
  it('ordre non entier saisi -> invalide', () => {
    const f = { ...fromProject(base()), order: '1e3' };
    expect(validateProject(toPayload(f)).errors.order).toBe('order');
  });
});
