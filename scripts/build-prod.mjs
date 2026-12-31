// Build de production : `npm run build:prod`. Echoue (code 1) si une condition de publication manque.
//  1. VITE_SITE_URL obligatoire (https, pas example.invalid) ; 2. registre provisoire vide (sauf ALLOW_PROVISIONAL=1) ;
//  3. build client ; 4. ecrit sitemap/robots avec l'hote reel DANS client/dist (aucun fichier suivi modifie) ;
//  5. aucun 'example.invalid' dans dist ; 6. verify-dist (hors ligne) : pages, canonical/hreflang, noindex, liens, sitemap, robots, og:image.
// `npm run build` reste le build dev/CI (hote factice tolere).
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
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

// Dossiers que --emptyOutDir ne doit jamais vider (ni eux, ni un parent, ni un sous-dossier).
const SOURCE_DIRS = ['client/src', 'client/public', 'server', 'scripts', 'docs', '.git', '.github', 'node_modules'];

/** Chemin reel, liens et jonctions resolus, meme si la fin du chemin n'existe pas encore. */
function realPath(p) {
  if (existsSync(p)) return realpathSync.native(p);
  const parent = dirname(p);
  return parent === p ? p : join(realPath(parent), basename(p));
}

/** child est parent lui-meme ou se trouve dedans. */
function isInside(parent, child) {
  const r = relative(parent, child);
  return r !== '..' && !r.startsWith(`..${sep}`) && !isAbsolute(r);
}

/** BUILD_PROD_OUTDIR : { ok, error? }. Accepte un dossier absent, vide ou une ancienne sortie de build, hors des sources. */
export function checkOutDir(dir, root) {
  const out = realPath(resolve(dir));
  const rootReal = realPath(resolve(root));
  const refuse = (why) => ({ ok: false, error: `BUILD_PROD_OUTDIR refuse (${out}) : ${why}. Le build vide ce dossier.` });
  // Chemin reseau (UNC) : il peut designer les sources sans que la comparaison de chemins le voie.
  if (/^[\\/]{2}(?![?.][\\/])/.test(out) || /^\\\\[?.]\\UNC\\/i.test(out)) return refuse('chemin reseau (UNC) interdit');
  if (isInside(out, rootReal)) return refuse('il contient la racine du projet');
  for (const s of SOURCE_DIRS) {
    const src = realPath(join(rootReal, s));
    if (isInside(out, src) || isInside(src, out)) return refuse(`il contient ou touche le dossier source ${s}`);
  }
  if (!existsSync(out)) return { ok: true };
  if (!statSync(out).isDirectory()) return refuse('ce n est pas un dossier');
  const names = readdirSync(out);
  const oldBuild = ['index.html', 'theme-init.js', 'assets'].every((n) => names.includes(n));
  return names.length === 0 || oldBuild ? { ok: true } : refuse('dossier non vide qui n est pas une ancienne sortie de build');
}

/** Vrai si l'hebergement reecrit /api vers un serveur (meme origine, cookie SameSite=Strict). */
export const apiConfigured = (cfg) => (cfg.rewrites ?? []).some((r) => r.source.startsWith('/api'));

/** Variables des builds enfants. VITE_NO_API toujours pose : une valeur heritee du shell ne decide de rien. */
export const buildEnv = ({ base, noindex, hosting }) => ({
  VITE_SITE_URL: base,
  VITE_NO_API: apiConfigured(hosting) ? '' : '1',
  ...(noindex ? { VITE_NOINDEX: '1' } : {}),
});

function fail(msg) {
  process.stderr.write(`build:prod ECHEC : ${msg}\n`);
  process.exit(1);
}

function run(args, env) {
  // cwd = client : Tailwind/PostCSS cherchent leur config depuis le repertoire courant (sinon CSS de production vide de styles).
  const r = spawnSync(process.execPath, args, { stdio: 'inherit', cwd: join(dirname(fileURLToPath(import.meta.url)), '../client'), env: { ...process.env, NODE_ENV: 'production', ...env } });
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
  const env = buildEnv({ base: url.base, noindex, hosting: JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')) });
  // BUILD_PROD_OUTDIR : sortie alternative (les tests ne doivent jamais ecraser client/dist). NODE_ENV=production force pour les enfants.
  const dist = process.env.BUILD_PROD_OUTDIR ? resolve(process.env.BUILD_PROD_OUTDIR) : join(root, 'client/dist');
  if (process.env.BUILD_PROD_OUTDIR) {
    const out = checkOutDir(dist, root);
    if (!out.ok) fail(out.error);
  }
  run([join(root, 'node_modules/vite/bin/vite.js'), 'build', join(root, 'client'), '--outDir', dist, '--emptyOutDir'], env);
  writeSeoFiles(dist, url.base, { noindex });
  run([join(root, 'scripts/prerender.mjs'), dist], env);
  const hits = scanForbidden(dist);
  if (hits.length) fail(`${FORBIDDEN_HOST} present dans dist : ${hits.join(', ')}`);
  const errs = verifyDist(dist, { base: url.base, noindex, slugs: readSlugs(root) });
  if (errs.length) fail(`verify-dist : ${errs.length} violation(s) : ` + errs.slice(0, 30).map((e) => `[${e.rule}] ${e.file} ${e.detail}`).join(' ; '));
  process.stdout.write(`build:prod OK (${url.base})\n`);
}
