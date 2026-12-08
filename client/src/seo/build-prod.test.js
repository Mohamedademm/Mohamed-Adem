// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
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

  it('build:prod ecrit l hote reel dans dist sans toucher aux fichiers suivis (client/public)', () => {
    const root = fileURLToPath(new URL('../../../', import.meta.url));
    const status = () => spawnSync('git', ['status', '--porcelain', 'client/public'], { cwd: root, encoding: 'utf8' }).stdout;
    const before = status();
    const r = spawnSync(process.execPath, [script], { env: { ...process.env, VITE_SITE_URL: 'https://exemple.test', ALLOW_PROVISIONAL: '1' }, encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
    const dist = join(root, 'client/dist');
    expect(readFileSync(join(dist, 'sitemap.xml'), 'utf8')).toContain('https://exemple.test/en/about/');
    expect(readFileSync(join(dist, 'sitemap.xml'), 'utf8')).not.toContain('example.invalid');
    expect(readFileSync(join(dist, 'robots.txt'), 'utf8')).toContain('Sitemap: https://exemple.test/sitemap.xml');
    // Le build ne doit rien changer : l'etat avant et apres est identique (propre apres commit, ou modifs en cours).
    expect(status()).toBe(before);
    expect(readFileSync(join(dist, 'robots.txt'), 'utf8')).toContain('Disallow: /admin');
  }, 120000);
});
