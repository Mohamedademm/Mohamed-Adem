// Verification hors ligne de client/dist apres build:prod. Aucun reseau, aucune ecriture.
// `node scripts/verify-dist.mjs [dist]` : VITE_SITE_URL (https) obligatoire ; ALLOW_PROVISIONAL=1 => mode noindex (D4).
// Mode noindex : pas de canonical ni hreflang (head.js ne les emet pas), robots noindex partout, Disallow: /, sitemap vide.
// Mode indexable : canonical + hreflang reciproques (fr, en, x-default), robots "index", sitemap complet, /admin interdit.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import process from 'node:process';
import { LANGS, listPages } from './lib/routes.mjs';

const HOSTS_FORBIDDEN = 'example.invalid';
const read = (p) => readFileSync(p, 'utf8');

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const attrsOf = (s) => Object.fromEntries([...s.matchAll(/([\w:-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const tagsOf = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b([^>]*)>`, 'gi'))].map((m) => attrsOf(m[1]));
const metaContent = (html, key, val) => tagsOf(html, 'meta').find((a) => a[key] === val)?.content;

/** Coquille SPA de l'admin : seule page admin admise, #root vide et noindex (aucun contenu prerendu). */
function isAdminShell(source) {
  const html = source.replace(/<!--[\s\S]*?-->/g, '');
  const body = html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? '';
  // Le corps ne contient que #root vide (et le <noscript> du gabarit).
  if (body.replace(/<noscript>[\s\S]*?<\/noscript>/gi, '').trim() !== '<div id="root"></div>') return false;
  if ([...html.matchAll(/<script\b([^>]*)>/gi)].some((m) => !attrsOf(m[1]).src)) return false;
  return /noindex/.test(metaContent(html, 'name', 'robots') ?? '') && !/http-equiv="refresh"/i.test(html);
}

/** Fichier de dist pour un chemin public ('/fr/about/' -> fr/about/index.html), ou null s'il n'existe pas. */
function fileFor(dist, pathname) {
  const rel = decodeURIComponent(pathname).replace(/^\/+/, '');
  if (rel.split('/').includes('..')) return null;
  const direct = join(dist, rel);
  if (rel && !rel.endsWith('/') && existsSync(direct) && statSync(direct).isFile()) return direct;
  const idx = join(dist, rel, 'index.html');
  return existsSync(idx) ? idx : null;
}

// Donnees personnelles et liens de suivi : par defaut tout e-mail, mailto:, numero et tel: est refuse (aucune valeur "visible" n'est publiee dans le HTML prerendu).
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.(?!(?:png|jpe?g|webp|avif|svg|gif|woff2?|css|js)\b)[A-Za-z]{2,}/;
const PHONE_RE = /(?:\btel:|\+\d[\d .()-]{7,}\d|(?<![\d.])0\d(?:[ .-]?\d{2}){4}(?![\d]))/i;
function scanPrivacy(txt, file, isJs, bad) {
  if (txt.includes('S0umyajit')) bad('S0umyajit', file);
  // Le JS contient legitimement "tel:", "mailto:", "utm_" (composants, nettoyeur d'URL) et des nombres : seuls le HTML et les fichiers de donnees sont fouilles.
  if (!isJs) {
    if (EMAIL_RE.test(txt) || /\bmailto:/i.test(txt)) bad('e-mail', file);
    if (PHONE_RE.test(txt)) bad('telephone', file);
    if (txt.includes('igsh=')) bad('igsh=', file);
    if (/utm_/i.test(txt)) bad('utm_', file);
  }
}

/** JSON-LD : un noeud Person n'a ni e-mail ni telephone ; sameAs = https sans identifiants ni suivi. */
function checkPersonLd(node, file, bad) {
  if (Array.isArray(node)) return node.forEach((n) => checkPersonLd(n, file, bad));
  if (!node || typeof node !== 'object') return;
  const types = [].concat(node['@type'] ?? []);
  if (types.includes('Person')) {
    if (['email', 'telephone', 'phone', 'faxNumber'].some((k) => k in node)) bad('JSON-LD Person avec donnee personnelle', file);
    for (const u of [].concat(node.sameAs ?? [])) {
      let url = null;
      try { url = new globalThis.URL(String(u)); } catch { /* invalide */ }
      if (!url || url.protocol !== 'https:' || url.username || url.password) bad('sameAs non sur', file, String(u));
    }
  }
  for (const v of Object.values(node)) if (v && typeof v === 'object') checkPersonLd(v, file, bad);
}

/** Retourne la liste des violations { rule, file, detail } ; vide = dist valide. */
export function verifyDist(dist, { base, noindex = false, slugs = [] }) {
  const errs = [];
  const bad = (rule, file, detail = '') => errs.push({ rule, file, detail });
  const rel = (p) => p.slice(dist.length + 1).replace(/\\/g, '/');
  const root = base.replace(/\/+$/, '');
  const pages = listPages(slugs);

  // Regles sur tous les fichiers.
  for (const f of walk(dist)) {
    const txt = read(f);
    if (txt.includes(HOSTS_FORBIDDEN)) bad('example.invalid', rel(f));
    if (/\.(html|js|css|xml|txt|json|svg|webmanifest|map)$/i.test(f)) scanPrivacy(txt, rel(f), /\.(js|map)$/i.test(f), bad);
    if (rel(f) === 'admin/index.html' && isAdminShell(txt)) continue;
    if (/^(admin|api)(\/|$)/.test(rel(f))) bad(rel(f).startsWith('admin') ? '/admin indexable' : '/api indexable', rel(f), 'page prerendue interdite dans dist');
  }

  const htmlByUrl = new Map();
  for (const p of pages) {
    const file = join(dist, p.file);
    if (!existsSync(file)) { bad('page absente', p.file); continue; }
    htmlByUrl.set(p.url, read(file));
  }

  for (const p of pages) {
    const html = htmlByUrl.get(p.url);
    if (html === undefined) continue;
    const f = p.file;
    const expectedLang = p.kind === 'page' ? p.url.split('/')[1] : LANGS[0];

    // Contenu provisoire / residus de dev (dans le HTML seulement : les bundles JS contiennent legitimement ces chaines).
    if (html.includes('localhost')) bad('localhost', f);
    if (html.includes('data-site-url-pending')) bad('data-site-url-pending', f);
    if (!noindex && html.includes('Texte provisoire')) bad('Texte provisoire', f);

    const h1 = (html.match(/<h1[\s>]/g) ?? []).length;
    if (h1 !== 1) bad('h1 absent ou multiple', f, `${h1} h1`);

    const lang = html.match(/<html\b[^>]*\slang="([^"]*)"/)?.[1];
    if (lang !== expectedLang) bad('html lang different de l URL', f, `${lang} != ${expectedLang}`);

    const robots = metaContent(html, 'name', 'robots') ?? '';
    const links = tagsOf(html, 'link');
    const canonical = links.find((a) => a.rel === 'canonical');
    const alternates = links.filter((a) => a.rel === 'alternate' && a.hreflang);

    if (p.kind === '404' && !/noindex/.test(robots)) bad('404 sans noindex', f);
    if (noindex) {
      if (!/noindex/.test(robots)) bad('mode noindex incomplet', f, 'robots sans noindex');
      if (canonical || alternates.length) bad('mode noindex incomplet', f, 'canonical ou hreflang present');
    } else if (p.kind !== '404') {
      if (/noindex/.test(robots)) bad('page indexable marquee noindex', f);
      if (!canonical) bad('canonical absent', f);
      else {
        // La racine "/" est une redirection : son canonical est la page par defaut.
        const want = p.kind === 'root' ? `${root}/${LANGS[0]}/` : `${root}${p.url}`;
        if (canonical.href !== want) bad('canonical absent', f, `canonical ${canonical.href} != ${want}`);
      }
      if (p.kind === 'page') {
        const map = Object.fromEntries(alternates.map((a) => [a.hreflang, a.href]));
        const missing = [...LANGS, 'x-default'].filter((h) => !map[h]);
        if (missing.length) bad('hreflang non reciproque', f, `manquant : ${missing.join(', ')}`);
        else {
          if (map[expectedLang] !== canonical?.href) bad('hreflang non reciproque', f, 'pas d auto-reference');
          for (const h of LANGS) {
            const target = map[h];
            const tUrl = target.startsWith(root) ? target.slice(root.length) : null;
            const tHtml = tUrl ? htmlByUrl.get(tUrl) : undefined;
            const back = tHtml ? tagsOf(tHtml, 'link').filter((a) => a.rel === 'alternate' && a.hreflang) : [];
            if (!back.some((a) => a.hreflang === expectedLang && a.href === `${root}${p.url}`)) bad('hreflang non reciproque', f, `${h} ne renvoie pas vers cette page`);
          }
        }
      }
    }

    // Favicon declare (<link rel="icon">) et fichier present dans dist.
    const icon = links.find((a) => /(^|\s)icon(\s|$)/.test(a.rel ?? ''));
    if (!icon?.href) bad('favicon absent', f, 'link rel=icon non declare');
    else if (!/^(https?:)?\/\//.test(icon.href) && !fileFor(dist, icon.href.split(/[?#]/)[0])) bad('favicon absent', f, `fichier manquant : ${icon.href}`);

    // theme-init.js charge en script externe (pas d'inline : CSP) et present dans dist.
    const scripts = [...html.matchAll(/<script\b([^>]*)>/gi)].map((m) => attrsOf(m[1]));
    if (!scripts.some((a) => a.src === '/theme-init.js' && a.type !== 'module')) bad('theme-init absent', f, 'script externe /theme-init.js manquant');
    const inline = scripts.filter((a) => a.src === undefined && a.type !== 'application/ld+json');
    if (inline.length) bad('script inline', f, `${inline.length} script(s) sans src`);

    // CSP : ni <style> inline ni attribut on*= (gestionnaires d'evenements) dans le HTML prerendu. Aucun cas legitime connu ; a justifier ici si un jour necessaire.
    if (/<style[\s>]/i.test(html)) bad('style inline', f, 'balise <style> presente');
    for (const m of html.matchAll(/<[a-zA-Z][^>]*>/g)) {
      const names = [...m[0].replace(/"[^"]*"|'[^']*'/g, '""').matchAll(/\son[a-z]+(?=\s*=)/gi)].map((x) => x[0].trim());
      if (names.length) bad('attribut on*', f, names.join(', '));
    }

    // JSON-LD parsable.
    for (const m of html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
      try { checkPersonLd(JSON.parse(m[1]), f, bad); } catch { bad('JSON-LD non parsable', f); }
    }

    // Liens internes (a, link, script) : le fichier cible doit exister dans dist ; /admin est servi par l'application, pas par dist.
    for (const m of html.matchAll(/<(?:a|link|script)\b[^>]*?\s(?:href|src)="(\/[^"]*)"/g)) {
      const path = m[1].split(/[?#]/)[0];
      if (path.startsWith('//') || path === '/admin' || path.startsWith('/admin/')) continue;
      if (path === '/api/cv/file') continue; // T9.8 : seul le telechargement du CV passe par le rewrite same-origin ; tout autre lien /api/ est une erreur
      if (!fileFor(dist, path)) bad('lien interne sans cible', f, m[1]);
    }

    // og:image presente, et fichier present si elle pointe vers notre hote.
    const ogImage = metaContent(html, 'property', 'og:image');
    if (!ogImage) bad('og:image absente', f);
    else if (ogImage.startsWith(`${root}/`) && !fileFor(dist, ogImage.slice(root.length))) bad('og:image absente', f, `fichier manquant : ${ogImage}`);
  }

  if (!existsSync(join(dist, 'theme-init.js'))) bad('theme-init absent', 'theme-init.js', 'fichier absent de dist');

  // robots.txt et sitemap.xml.
  const robotsFile = join(dist, 'robots.txt');
  const robotsTxt = existsSync(robotsFile) ? read(robotsFile) : '';
  const sitemapFile = join(dist, 'sitemap.xml');
  const sitemap = existsSync(sitemapFile) ? read(sitemapFile) : null;
  const locs = sitemap ? [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]) : [];
  const blocksAll = /^Disallow:\s*\/\s*$/m.test(robotsTxt);

  if (!/^Disallow: \/api\/\r?$/m.test(robotsTxt)) bad('/api indexable', 'robots.txt', 'Disallow: /api/ absent');
  // Sans barre finale : "Disallow: /admin/" seul laisserait "/admin" explorable.
  if (!/^Disallow: \/admin\r?$/m.test(robotsTxt)) bad('/admin indexable', 'robots.txt', 'Disallow: /admin absent');
  if (noindex) {
    if (!blocksAll) bad('mode noindex incomplet', 'robots.txt', 'Disallow: / absent');
    if (locs.length) bad('mode noindex incomplet', 'sitemap.xml', 'sitemap non vide');
  } else {
    if (sitemap === null) bad('loc du sitemap sans fichier', 'sitemap.xml', 'sitemap absent');
    if (blocksAll) bad('/admin indexable', 'robots.txt', 'Disallow: / bloque tout le site');
  }
  if (!noindex && sitemap !== null) {
    const have = new Set(locs);
    for (const p of pages) if (p.kind === 'page' && !have.has(root + p.url)) bad('sitemap incomplet', 'sitemap.xml', p.url);
  }
  for (const loc of locs) {
    if (!loc.startsWith(`${root}/`)) { bad('loc du sitemap sans fichier', 'sitemap.xml', loc); continue; }
    const path = loc.slice(root.length);
    if (/^\/api(\/|$)/.test(path)) bad('/api indexable', 'sitemap.xml', loc);
    else if (/^\/admin(\/|$)/.test(path)) bad('/admin indexable', 'sitemap.xml', loc);
    else if (!fileFor(dist, path)) bad('loc du sitemap sans fichier', 'sitemap.xml', loc);
  }
  return errs;
}

/** Slugs des projets publies, lus dans le snapshot du client (hors ligne). */
export function readSlugs(rootDir) {
  const snap = JSON.parse(read(join(rootDir, 'client/src/content/projects.snapshot.json')));
  return snap.filter((p) => p.published !== false).map((p) => p.slug);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const dist = process.argv[2] ? resolve(process.argv[2]) : join(rootDir, 'client/dist');
  const base = String(process.env.VITE_SITE_URL ?? '').trim();
  if (!/^https:\/\/[^\s/]+/.test(base)) {
    process.stderr.write('verify-dist ECHEC : VITE_SITE_URL (https) obligatoire.\n');
    process.exit(1);
  }
  let errs;
  try {
    errs = verifyDist(dist, { base, noindex: process.env.ALLOW_PROVISIONAL === '1', slugs: readSlugs(rootDir) });
  } catch (e) {
    process.stderr.write(`verify-dist ECHEC : ${e.message}\n`);
    process.exit(1);
  }
  if (errs.length) {
    process.stderr.write(`verify-dist ECHEC : ${errs.length} violation(s)\n${errs.slice(0, 30).map((e) => `  [${e.rule}] ${e.file} ${e.detail}`).join('\n')}\n`);
    process.exit(1);
  }
  process.stdout.write('verify-dist OK\n');
}
