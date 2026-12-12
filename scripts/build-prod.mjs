// Build de production : `npm run build:prod`. Echoue (code 1) si une condition de publication manque.
//  1. VITE_SITE_URL obligatoire (https, pas example.invalid) ; 2. registre provisoire vide (sauf ALLOW_PROVISIONAL=1) ;
//  3. build client ; 4. ecrit sitemap/robots avec l'hote reel DANS client/dist (aucun fichier suivi modifie) ;
//  5. aucun 'example.invalid' dans dist ; 6. verify-dist (hors ligne) : pages, canonical/hreflang, noindex, liens, sitemap, robots, og:image.
// `npm run build` reste le build dev/CI (hote factice tolere).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';
import { spawnSync } from 'node:child_process';
import process from 'node:process';
import { writeSeoFiles } from './gen-sitemap.mjs';
import { PROVISIONAL } from '../client/src/content/provisional.js';
import { readSlugs, verifyDist } from './verify-dist.mjs';

export const FORBIDDEN_HOST = 'example.invalid';

/** Retourne { ok, base?, error? } : https obligatoire, hote reel. */
export function checkSiteUrl(raw) {
  const v = String(raw ?? '').trim().replace(/\/+$/, '');
  if (!v) return { ok: false, error: 'VITE_SITE_URL est obligatoire pour build:prod.' };
  let u;
  try { u = new URL(v); } catch { return { ok: false, error: 'VITE_SITE_URL n est pas une URL valide.' }; }
  if (u.protocol !== 'https:') return { ok: false, error: 'VITE_SITE_URL doit etre en https.' };
  if (u.hostname === FORBIDDEN_HOST || u.hostname.endsWith(`.${FORBIDDEN_HOST}`)) return { ok: false, error: `VITE_SITE_URL ne doit pas etre ${FORBIDDEN_HOST}.` };
  // Origine seule : ni identifiants, ni chemin, ni query, ni fragment (publies tels quels dans canonical/sitemap/robots).
  if (u.origin !== v) return { ok: false, error: 'VITE_SITE_URL doit etre une origine seule (https://hote), sans identifiants, chemin, query ni fragment.' };
  return { ok: true, base: v };
}

/** Echoue tant que le registre contient des entrees, sauf ALLOW_PROVISIONAL=1. */
export function checkProvisional(entries, allow) {
  if (entries.length === 0 || allow === '1') return { ok: true };
  return { ok: false, error: `${entries.length} contenu(s) provisoire(s) restent (${entries.map((e) => e.id).join(', ')}). ALLOW_PROVISIONAL=1 pour passer outre.` };
}

/** Liste les fichiers de dir dont le contenu contient FORBIDDEN_HOST. */
export function scanForbidden(dir) {
  const hits = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (readFileSync(p).includes(FORBIDDEN_HOST)) hits.push(p);
    }
  };
  walk(dir);
  return hits;
}

function fail(msg) {
  process.stderr.write(`build:prod ECHEC : ${msg}\n`);
  process.exit(1);
}

function run(args, env) {
  // cwd = client : Tailwind/PostCSS cherchent leur config depuis le repertoire courant (sinon CSS de production vide de styles).
  const r = spawnSync(process.execPath, args, { stdio: 'inherit', cwd: join(dirname(fileURLToPath(import.meta.url)), '../client'), env: { ...process.env, ...env } });
  if (r.status !== 0) fail(`commande en echec : node ${args.join(' ')}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = checkSiteUrl(process.env.VITE_SITE_URL);
  if (!url.ok) fail(url.error);
  const prov = checkProvisional(PROVISIONAL, process.env.ALLOW_PROVISIONAL);
  if (!prov.ok) fail(prov.error);
  const root = fileURLToPath(new URL('../', import.meta.url));
  // D4 : ALLOW_PROVISIONAL=1 => build noindex (balise robots, Disallow: /, sitemap vide), jamais indexable.
  const noindex = process.env.ALLOW_PROVISIONAL === '1';
  const env = { VITE_SITE_URL: url.base, ...(noindex ? { VITE_NOINDEX: '1' } : {}) };
  run([join(root, 'node_modules/vite/bin/vite.js'), 'build', join(root, 'client')], env);
  writeSeoFiles(join(root, 'client/dist'), url.base, { noindex });
  run([join(root, 'scripts/prerender.mjs'), join(root, 'client/dist')], env);
  const hits = scanForbidden(join(root, 'client/dist'));
  if (hits.length) fail(`${FORBIDDEN_HOST} present dans dist : ${hits.join(', ')}`);
  const errs = verifyDist(join(root, 'client/dist'), { base: url.base, noindex, slugs: readSlugs(root) });
  if (errs.length) fail(`verify-dist : ${errs.length} violation(s) : ` + errs.slice(0, 30).map((e) => `[${e.rule}] ${e.file} ${e.detail}`).join(' ; '));
  process.stdout.write(`build:prod OK (${url.base})\n`);
}
