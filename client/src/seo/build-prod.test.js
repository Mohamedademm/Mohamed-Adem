// @vitest-environment node
import { describe, it, expect, afterAll } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkSiteUrl, checkProvisional, checkOutDir, scanForbidden, apiConfigured, buildEnv } from '../../../scripts/build-prod.mjs';

const script = fileURLToPath(new URL('../../../scripts/build-prod.mjs', import.meta.url));
const runScript = (env) => spawnSync(process.execPath, [script], { env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' });

// Un build complet lance en synchrone bloque le worker Vitest au-dela de 60 s ("Timeout calling onTaskUpdate") : asynchrone.
const runBuild = (env) =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script], { env });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('error', reject);
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });

const rootDir = fileURLToPath(new URL('../../../', import.meta.url));
const realDist = join(rootDir, 'client/dist');
const outDir = mkdtempSync(join(tmpdir(), 'build-prod-out-'));
// Empreinte du vrai client/dist (fichiers, tailles, mtime) : la suite ne doit pas le toucher.
const fingerprint = (d) => {
  if (!existsSync(d)) return 'absent';
  const out = [];
  const walk = (p) => { for (const n of readdirSync(p).sort()) { const f = join(p, n); const st = statSync(f); if (st.isDirectory()) walk(f); else out.push(`${f}:${st.size}:${st.mtimeMs}`); } };
  walk(d);
  return out.join('\n');
};
const distBefore = fingerprint(realDist);
afterAll(() => {
  rmSync(outDir, { recursive: true, force: true });
  if (fingerprint(realDist) !== distBefore) throw new Error('client/dist a ete modifie par la suite de tests');
});

describe('build:prod garde-fous', () => {
  it('buildEnv : VITE_NO_API suit vercel.json, et ecrase une valeur heritee', () => {
    expect(buildEnv({ base: 'https://a.test', noindex: false, hosting: {} }).VITE_NO_API).toBe('1');
    const api = { rewrites: [{ source: '/api/(.*)', destination: 'https://api.test/$1' }] };
    expect(buildEnv({ base: 'https://a.test', noindex: false, hosting: api }).VITE_NO_API).toBe('');
  });

  it('apiConfigured : vrai seulement si vercel.json reecrit /api', () => {
    expect(apiConfigured({ rewrites: [{ source: '/admin/(.*)', destination: '/admin/index.html' }] })).toBe(false);
    expect(apiConfigured({})).toBe(false);
    expect(apiConfigured({ rewrites: [{ source: '/api/(.*)', destination: 'https://api.test/api/$1' }] })).toBe(true);
  });

  it('VITE_SITE_URL : absent, http, invalide ou example.invalid refuses ; https reel accepte', () => {
    for (const bad of [undefined, '', 'pas une url', 'http://monsite.fr', 'https://example.invalid', 'https://a.example.invalid/'])
      expect(checkSiteUrl(bad).ok, String(bad)).toBe(false);
    for (const bad2 of ['https://user:pw@a.test', 'https://a.test/x?y=1#z', 'https://a.test/x']) expect(checkSiteUrl(bad2).ok, bad2).toBe(false); // C3
    expect(checkSiteUrl('https://monsite.fr/')).toEqual({ ok: true, base: 'https://monsite.fr' });
  });

  it('registre provisoire : echoue s il est non vide, sauf ALLOW_PROVISIONAL=1', () => {
    const e = [{ id: 'home.intro' }];
    expect(checkProvisional(e, undefined).ok).toBe(false);
    expect(checkProvisional(e, '0').ok).toBe(false);
    expect(checkProvisional(e, '1').ok).toBe(true);
    expect(checkProvisional([], undefined).ok).toBe(true);
  });

  it('scanForbidden trouve example.invalid dans dist, y compris en sous-dossier', () => {
    const d = mkdtempSync(join(tmpdir(), 'dist-'));
    mkdirSync(join(d, 'assets'));
    writeFileSync(join(d, 'ok.html'), 'rien');
    expect(scanForbidden(d)).toEqual([]);
    writeFileSync(join(d, 'assets', 'a.js'), 'x="https://example.invalid/"');
    expect(scanForbidden(d)).toHaveLength(1);
  });

  it('le script sort en code 1 sans VITE_SITE_URL, ou avec example.invalid, avant tout build', () => {
    for (const env of [{}, { VITE_SITE_URL: 'https://example.invalid' }, { VITE_SITE_URL: 'http://x.fr' }]) {
      const r = runScript(env);
      expect(r.status).toBe(1);
      expect(r.stderr).toMatch(/build:prod ECHEC/);
    }
  });

  it('le script sort en code 1 sur registre provisoire non vide avec une URL valide', () => {
    const r = runScript({ VITE_SITE_URL: 'https://monsite.fr' });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/provisoire/);
  });

  it('build:prod echoue sans VITE_SITE_URL', () => {
    const r = runScript({});
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('VITE_SITE_URL est obligatoire');
  });

  // Appels purs : jamais de build lance sur la racine ou un dossier source.
  it('BUILD_PROD_OUTDIR : refuse la racine, un parent, un dossier source ou un dossier dans les sources', () => {
    for (const p of ['.', '..', '../..', 'client', 'client/src', 'client/public', 'client/public/out', 'server', 'server/src', 'scripts', 'docs', '.git', 'node_modules'])
      expect(checkOutDir(join(rootDir, p), rootDir).ok, p).toBe(false);
    expect(checkOutDir(join(rootDir, 'client/dist-autre-inexistant'), rootDir).ok).toBe(true);
  });

  it.runIf(process.platform === 'win32')('BUILD_PROD_OUTDIR : refuse un chemin reseau (UNC)', () => {
    expect(checkOutDir('//localhost/c$/temp/nouvelle-sortie', rootDir).error).toMatch(/UNC/);
  });

  it('BUILD_PROD_OUTDIR : accepte absent, vide ou ancienne sortie de build ; refuse tout autre contenu', () => {
    const d = mkdtempSync(join(tmpdir(), 'outdir-'));
    try {
      expect(checkOutDir(join(d, 'absent'), rootDir).ok).toBe(true);
      expect(checkOutDir(d, rootDir).ok).toBe(true);
      writeFileSync(join(d, 'index.html'), 'x');
      expect(checkOutDir(d, rootDir).ok).toBe(false);
      expect(checkOutDir(join(d, 'index.html'), rootDir).ok).toBe(false);
      writeFileSync(join(d, 'theme-init.js'), 'x');
      mkdirSync(join(d, 'assets'));
      expect(checkOutDir(d, rootDir).ok).toBe(true);
    } finally { rmSync(d, { recursive: true, force: true }); }
  });

  it('le script refuse un BUILD_PROD_OUTDIR non vide : le fichier temoin survit', async () => {
    const d = mkdtempSync(join(tmpdir(), 'temoin-'));
    try {
      writeFileSync(join(d, 'temoin.txt'), 'a garder');
      const r = await runBuild({ ...process.env, VITE_SITE_URL: 'https://exemple.test', ALLOW_PROVISIONAL: '1', BUILD_PROD_OUTDIR: d });
      expect(existsSync(join(d, 'temoin.txt'))).toBe(true);
      expect(r.status).toBe(1);
      expect(r.stderr).toMatch(/BUILD_PROD_OUTDIR/);
    } finally { rmSync(d, { recursive: true, force: true }); }
  }, 300000);

  it('build:prod ne modifie aucun fichier suivi (ALLOW_PROVISIONAL=1 : noindex partout, sitemap vide, pages prerendues, verify-dist vert)', async () => {
    const root = fileURLToPath(new URL('../../../', import.meta.url));
    const status = () => spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).stdout;
    const before = status();
    const r = await runBuild({ ...process.env, VITE_SITE_URL: 'https://exemple.test', ALLOW_PROVISIONAL: '1', BUILD_PROD_OUTDIR: outDir });
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain('build:prod OK');
    const dist = outDir;
    // D4 : contenu provisoire autorise => rien n'est indexable (sitemap vide, Disallow: /, balise robots noindex, pas de canonical).
    expect(readFileSync(join(dist, 'sitemap.xml'), 'utf8')).not.toContain('<url>');
    expect(readFileSync(join(dist, 'sitemap.xml'), 'utf8')).not.toContain('example.invalid');
    const about = readFileSync(join(dist, 'en/about/index.html'), 'utf8');
    expect(about).toContain('name="robots" content="noindex, follow"');
    expect(about).not.toContain('rel="canonical"');
    expect(about).not.toContain('example.invalid');
    expect(readFileSync(join(dist, '404.html'), 'utf8')).toContain('noindex');
    expect(readFileSync(join(dist, 'robots.txt'), 'utf8')).toContain('Sitemap: https://exemple.test/sitemap.xml');
    // Le build ne doit rien changer : l'etat avant et apres est identique (propre apres commit, ou modifs en cours).
    expect(status()).toBe(before);
    expect(readFileSync(join(dist, 'robots.txt'), 'utf8')).toContain('User-agent: *\nDisallow: /\n');
    // Le CSS de production contient les utilitaires Tailwind (le build tourne depuis client/, ou la config est trouvee).
    const css = readdirSync(join(dist, 'assets')).find((f) => f.endsWith('.css'));
    expect(statSync(join(dist, 'assets', css)).size).toBeGreaterThan(15000);
    // Build de production (pas de dev) : vendor-react < 350 Ko brut.
    const vendor = readdirSync(join(dist, 'assets')).find((f) => f.startsWith('vendor-react') && f.endsWith('.js'));
    expect(statSync(join(dist, 'assets', vendor)).size).toBeLessThan(350000);
  }, 300000);

  it('apres la suite de tests, client/dist n est pas modifie', () => {
    expect(fingerprint(realDist)).toBe(distBefore);
  });
});
