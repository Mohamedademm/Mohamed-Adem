// Prerendu statique : `node scripts/prerender.mjs [dist]` (defaut client/dist), apres `vite build` (manifeste requis).
// Build SSR dans un dossier temporaire de l'OS ; ecrit seulement dans dist (confinement verifie par resolveInside).
// L'environnement (VITE_SITE_URL, VITE_NOINDEX) est celui du build client : memes valeurs, sinon canonical incoherents.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';
import process from 'node:process';
import { build } from 'vite';
import { listPages, resolveInside, assertSlug } from './lib/routes.mjs';

const rootDir = fileURLToPath(new URL('../', import.meta.url));
const clientDir = join(rootDir, 'client');

export function readSlugs() {
  const snapshot = JSON.parse(readFileSync(join(clientDir, 'src/content/projects.snapshot.json'), 'utf8'));
  return snapshot.filter((p) => p.published !== false).map((p) => assertSlug(p.slug));
}

/** Chunks a precharger pour une route : le chunk lui-meme + ses imports statiques (recursif) + leurs CSS. */
export function preloadsFor(manifest, key) {
  const files = new Set();
  const css = new Set();
  const seen = new Set();
  const visit = (k) => {
    const c = manifest[k];
    if (!c || seen.has(k)) return;
    seen.add(k);
    files.add(c.file);
    (c.css ?? []).forEach((f) => css.add(f));
    (c.imports ?? []).forEach(visit);
  };
  visit(key);
  return { files: [...files], css: [...css] };
}

const templateOf = (html) => {
  if (!html.includes('<div id="root"></div>')) throw new Error('dist deja prerendu (ou gabarit inattendu) : relancer vite build avant le prerendu');
  return html;
};

/** Injecte head, preloads et HTML dans le gabarit. Remplacements par fonction : jamais de motif $& dans le contenu. */
export function assemble(template, { html, head, lang, kind, preload }) {
  const links = [
    ...preload.files.map((f) => `<link rel="modulepreload" crossorigin href="/${f}">`),
    ...preload.css.filter((f) => !template.includes(`href="/${f}"`)).map((f) => `<link rel="stylesheet" crossorigin href="/${f}">`),
  ].join('\n    ');
  let out = template
    .replace(/<title>[\s\S]*?<\/title>\s*/, () => '')
    .replace(/<meta\b[^>]*\bdata-seo-default\b[^>]*>\s*/g, () => '')
    .replace(/<html lang="[^"]*"/, () => `<html lang="${lang}"`)
    .replace('</head>', () => `  ${head}\n    ${links}\n  </head>`)
    .replace('<div id="root"></div>', () => `<div id="root"${kind === '404' ? ' data-hydrate="0"' : ''}>${html}</div>`)
    // Une seule h1 par page : celle du <noscript> du gabarit devient un paragraphe.
    .replace(/(<noscript>[\s\S]*?)<h1>([\s\S]*?)<\/h1>/, (_m, a, b) => `${a}<p><strong>${b}</strong></p>`);
  if (!out.includes('<noscript>')) throw new Error('noscript perdu');
  return out;
}

/**
 * Coquille de l'administration (rendu client seul) : #root vide, noindex, aucune redirection.
 * index.html ne peut pas servir de repli : apres prerendu c'est la redirection vers /fr/.
 */
export function adminShell(template) {
  return template
    .replace(/<title>[\s\S]*?<\/title>\s*/, () => '')
    .replace(/<meta\b[^>]*\bdata-seo-default\b[^>]*>\s*/g, () => '')
    .replace('</head>', () => '  <title>Administration</title>\n    <meta name="robots" content="noindex, nofollow">\n  </head>');
}

/** Build SSR autonome (ssr.noExternal) dans outDir (dossier temporaire) ; retourne le chemin du module serveur. */
export async function buildServerBundle(outDir) {
  await build({
    root: clientDir,
    configFile: join(clientDir, 'vite.config.js'),
    logLevel: 'error',
    build: {
      ssr: 'src/entry-server.jsx',
      outDir,
      emptyOutDir: true,
      manifest: false,
      copyPublicDir: false,
      rollupOptions: { output: { entryFileNames: 'entry-server.mjs', inlineDynamicImports: true } },
    },
  });
  return join(outDir, 'entry-server.mjs');
}

export async function prerenderSite(dist = join(clientDir, 'dist')) {
  const template = templateOf(readFileSync(join(dist, 'index.html'), 'utf8'));
  const manifestPath = join(dist, '.vite/manifest.json');
  if (!existsSync(manifestPath)) throw new Error('manifeste absent : vite build doit tourner avec build.manifest');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const pages = listPages(readSlugs());

  const tmp = mkdtempSync(join(tmpdir(), 'prerender-ssr-'));
  try {
    const entry = await buildServerBundle(tmp);
    const { render } = await import(pathToFileURL(entry).href);
    for (const page of pages) {
      const r = await render(page.url);
      const preload = r.chunk ? preloadsFor(manifest, r.chunk) : { files: [], css: [] };
      const file = resolveInside(dist, page.file);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, assemble(template, { ...r, kind: page.kind, preload }), 'utf8');
    }
    const admin = resolveInside(dist, 'admin/index.html');
    mkdirSync(dirname(admin), { recursive: true });
    writeFileSync(admin, adminShell(template), 'utf8');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  return pages.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  prerenderSite(process.argv[2] ? resolve(process.argv[2]) : undefined)
    .then((n) => {
      // Le manifeste Vite ne doit pas etre publie.
      rmSync(join(process.argv[2] ? resolve(process.argv[2]) : join(rootDir, 'client/dist'), '.vite'), { recursive: true, force: true });
      process.stdout.write(`prerender: ${n} pages
`);
    })
    .catch((e) => {
      process.stderr.write(`prerender ECHEC : ${e.message}\n`);
      process.exit(1);
    });
}
