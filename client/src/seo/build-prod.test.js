// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkSiteUrl, checkProvisional, scanForbidden } from '../../../scripts/build-prod.mjs';

const script = fileURLToPath(new URL('../../../scripts/build-prod.mjs', import.meta.url));
const runScript = (env) => spawnSync(process.execPath, [script], { env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' });

describe('build:prod garde-fous', () => {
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

  it('build:prod ne modifie aucun fichier suivi (ALLOW_PROVISIONAL=1 : noindex partout, sitemap vide, pages prerendues, verify-dist vert)', () => {
    const root = fileURLToPath(new URL('../../../', import.meta.url));
    const status = () => spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).stdout;
    const before = status();
    const r = spawnSync(process.execPath, [script], { env: { ...process.env, VITE_SITE_URL: 'https://exemple.test', ALLOW_PROVISIONAL: '1' }, encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain('build:prod OK');
    const dist = join(root, 'client/dist');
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
  }, 300000);
});
