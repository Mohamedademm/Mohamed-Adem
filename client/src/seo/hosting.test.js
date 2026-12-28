// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = (p) => fileURLToPath(new URL(`../../../${p}`, import.meta.url));
const read = (p) => readFileSync(root(p), 'utf8');
const cfg = () => JSON.parse(read('vercel.json'));
const allHeaders = (c) => c.headers.flatMap((h) => h.headers.map((x) => ({ ...x, source: h.source })));

describe('hebergement (statique, sans reseau)', () => {
  it('vercel.json valide', () => {
    const c = cfg();
    expect(c.outputDirectory).toBe('client/dist');
    expect(Array.isArray(c.headers)).toBe(true);
    for (const h of c.headers) expect(h.source.startsWith('/')).toBe(true);
  });

  it('repli /admin vers sa page dediee (slash final compris), sans rewrite /api invente', () => {
    const c = cfg();
    const r = c.rewrites ?? [];
    const admin = r.filter((x) => x.source.startsWith('/admin'));
    expect(admin.length).toBeGreaterThan(0);
    // /index.html est la redirection vers /fr/ : l'admin a sa propre coquille.
    for (const x of admin) expect(x.destination).toBe('/admin/index.html');
    // trailingSlash: true => les sous-routes arrivent en /admin/x/ ; (.*) les couvre toutes.
    expect(admin.map((x) => x.source)).toEqual(['/admin/(.*)']);
    expect(r.some((x) => x.source.startsWith('/api'))).toBe(false);
    expect(JSON.stringify({ ...c, $schema: undefined })).not.toMatch(/onrender|herokuapp|railway|https?:\/\//);
  });

  it('CSP en Report-Only, sans unsafe-inline hors style-src-attr, sans inline script', () => {
    const csp = allHeaders(cfg()).filter((h) => h.key.toLowerCase().startsWith('content-security-policy'));
    expect(csp.map((h) => h.key)).toEqual(['Content-Security-Policy-Report-Only']);
    const v = csp[0].value;
    const d = Object.fromEntries(v.split(';').map((s) => s.trim()).filter(Boolean).map((s) => { const [k, ...r] = s.split(/\s+/); return [k, r]; }));
    expect(d['default-src']).toEqual(["'self'"]);
    expect(d['object-src']).toEqual(["'self'", 'blob:']);
    expect(d['frame-ancestors']).toEqual(["'none'"]);
    expect(d['img-src']).toEqual(["'self'", 'data:']);
    expect(d['connect-src']).toEqual(["'self'"]);
    expect(d['script-src']).toEqual(["'self'"]);
    expect(d['style-src']).toEqual(["'self'"]);
    for (const [k, vals] of Object.entries(d)) {
      if (k !== 'style-src-attr') expect(vals.join(' '), k).not.toMatch(/unsafe-inline|unsafe-eval/);
    }
  });

  it('Permissions-Policy, COOP et noindex /admin', () => {
    const hs = allHeaders(cfg());
    const get = (k) => hs.filter((h) => h.key.toLowerCase() === k.toLowerCase());
    expect(get('Permissions-Policy')[0].value).toMatch(/camera=\(\)/);
    expect(get('Cross-Origin-Opener-Policy')[0].value).toBe('same-origin');
    const rb = get('X-Robots-Tag');
    expect(rb.length).toBeGreaterThan(0);
    for (const x of rb) {
      expect(x.source).toMatch(/^\/admin/);
      expect(x.value).toMatch(/noindex/);
    }
  });

  it('aucun secret dans les fichiers d hebergement ; docs et modele presents', () => {
    for (const p of ['vercel.json', 'render.yaml', '.env.example', 'docs/DEPLOIEMENT.md']) {
      expect(existsSync(root(p)), p).toBe(true);
      const t = read(p);
      expect(t, p).not.toMatch(/mongodb(\+srv)?:\/\/[^\s:@]+:[^\s@]+@(?!localhost)/);
      expect(t, p).not.toMatch(/\$2[aby]\$\d{2}\$[./A-Za-z0-9]{40,}/);
      expect(t, p).not.toMatch(/gh[pousr]_[A-Za-z0-9]{20,}|github_pat_|sk-[A-Za-z0-9]{20}/);
    }
    const r = read('render.yaml');
    expect(r).toMatch(/A1/);
    for (const m of r.matchAll(/^\s*-?\s*key:\s*(JWT_SECRET|MONGODB_URI|ADMIN_PASSWORD_HASH|GITHUB_TOKEN)\s*\n(.*)\n?/gm)) expect(m[2], m[1]).toMatch(/sync:\s*false/);
    expect(read('docs/DEPLOIEMENT.md')).toMatch(/\/api/);
  });
});
