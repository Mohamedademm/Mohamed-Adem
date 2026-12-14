// Entree SERVEUR du prerendu (T6.1) : render(url) -> { html, head, chunk, lang }. Utilisee seulement par scripts/prerender.mjs
// (et les tests). Le <head> vient de buildHead (meme fonction que Seo.jsx) ; le HTML de prerender() de react-dom/static.
import { prerender } from 'react-dom/static';
import { StaticRouter } from 'react-router-dom';
import App from './App.jsx';
import snapshot from './content/projects.snapshot.json';
import { DEFAULT_LANG } from './i18n/langs.js';
import { splitLangPath } from './i18n/paths.js';
import { buildHead } from './seo/head.js';
import { personLd, projectLd } from './seo/jsonld.js';
import { projectMeta } from './seo/meta.js';

const escText = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => escText(s).replace(/"/g, '&quot;');

/** Balise de buildHead -> HTML echappe. Hors <title>, chaque balise porte data-seo-default : Seo.jsx la remplace au montage. */
export function tagToHtml({ tag, attrs = {}, text }) {
  if (tag === 'title') return `<title>${escText(text)}</title>`;
  const a = Object.entries(attrs).map(([k, v]) => ` ${k}="${escAttr(v)}"`).join('');
  // JSON-LD : deja serialise par serializeLd (< echappe) : texte brut, jamais re-echappe.
  if (tag === 'script') return `<script${a} data-seo-default>${text}</script>`;
  return `<${tag}${a} data-seo-default>`;
}

const CHUNKS = { home: 'Home', about: 'About', projects: 'Projects', contact: 'Contact', resume: 'Resume', project: 'ProjectDetail', notFound: 'NotFound' };

/** Parametres du head et chunk lazy d'une URL publique ('/fr/about/', '/', '/404/'). */
export function pageSpec(url) {
  if (url === '/') return { head: { route: 'root', lang: DEFAULT_LANG, path: '/', root: true, refresh: true }, lang: DEFAULT_LANG, chunk: null };
  const { lang, rest } = splitLangPath(url);
  if (!lang) return { head: { route: 'notFound', lang: DEFAULT_LANG, path: '/404', noindex: true }, lang: DEFAULT_LANG, chunk: CHUNKS.notFound };
  const m = /^\/projects\/([^/]+)$/.exec(rest);
  if (m) {
    const project = snapshot.find((p) => p.slug === m[1]);
    if (!project) throw new Error(`projet inconnu du snapshot : ${m[1]}`);
    return { head: { ...projectMeta(project, lang), route: 'projects', lang, path: rest, jsonLd: [projectLd(project, lang)] }, lang, chunk: CHUNKS.project };
  }
  const route = { '/': 'home', '/about': 'about', '/projects': 'projects', '/contact': 'contact', '/resume': 'resume' }[rest];
  if (!route) throw new Error(`route non prerendue : ${url}`);
  return { head: { route, lang, path: rest, jsonLd: route === 'home' ? [personLd()] : [] }, lang, chunk: CHUNKS[route] };
}

async function readAll(stream) {
  const reader = stream.getReader();
  const dec = new TextDecoder();
  let out = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    out += dec.decode(value, { stream: true });
  }
  return out + dec.decode();
}

export async function render(url) {
  const spec = pageSpec(url);
  const { prelude } = await prerender(
    <StaticRouter location={url}>
      <App />
    </StaticRouter>,
    // Jamais de segment "outline" (> 12,8 Ko) : il laisserait le squelette visible sans JS et le contenu dans un bloc cache.
    { progressiveChunkSize: Infinity },
  );
  const html = await readAll(prelude);
  const head = buildHead(spec.head).map(tagToHtml).join('\n    ');
  return { html, head, chunk: spec.chunk ? `src/pages/${spec.chunk}.jsx` : null, lang: spec.lang };
}
