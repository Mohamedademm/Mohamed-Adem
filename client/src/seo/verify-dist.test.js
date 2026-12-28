// @vitest-environment node
// Un fixture de dist valide (mode indexable ou noindex) ; chaque regle a un fixture casse qui la declenche.
import { describe, it, expect, afterAll } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { verifyDist } from '../../../scripts/verify-dist.mjs';
import { listPages } from '../../../scripts/lib/routes.mjs';

const BASE = 'https://portfolio-ci.test';
const SLUGS = ['demo'];
const made = [];
afterAll(() => made.forEach((d) => rmSync(d, { recursive: true, force: true })));

const pageHtml = (p, { noindex }) => {
  const lang = p.kind === 'page' ? p.url.split('/')[1] : 'fr';
  const path = p.url.replace(/^\/(fr|en)\//, '/');
  const robots = noindex || p.kind === '404' ? 'noindex, follow' : 'index, follow';
  const seo = [];
  if (!noindex && p.kind !== '404') {
    seo.push(`<link rel="canonical" href="${BASE}${p.kind === 'root' ? '/fr/' : p.url}">`);
    if (p.kind === 'page') {
      seo.push(`<link rel="alternate" hreflang="fr" href="${BASE}/fr${path}">`, `<link rel="alternate" hreflang="en" href="${BASE}/en${path}">`, `<link rel="alternate" hreflang="x-default" href="${BASE}/fr${path}">`);
    }
  }
  return `<!doctype html>
<html lang="${lang}">
<head>
<title>${p.url}</title>
<meta name="robots" content="${robots}">
<meta property="og:image" content="${BASE}/og/default.jpg">
${seo.join('\n')}
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<script src="/theme-init.js"></script>
<script type="application/ld+json">[{"@context":"https://schema.org","@type":"Person"}]</script>
<script type="module" src="/assets/app.js"></script>
</head>
<body><div id="root"><h1>Titre ${p.url}</h1><a href="/fr/">accueil</a><a href="/en/about/?tech=x">a propos</a><a href="/admin/login">admin</a></div></body>
</html>`;
};

/** Cree un dist valide dans un dossier temporaire. */
function fixture(mode) {
  const noindex = mode === 'noindex';
  const dist = mkdtempSync(join(tmpdir(), 'verify-dist-'));
  made.push(dist);
  const put = (rel, txt) => { mkdirSync(dirname(join(dist, rel)), { recursive: true }); writeFileSync(join(dist, rel), txt); };
  const pages = listPages(SLUGS);
  for (const p of pages) put(p.file, pageHtml(p, { noindex }));
  put('assets/app.js', 'console.log("Texte provisoire localhost data-site-url-pending")');
  put('og/default.jpg', 'jpg');
  put('favicon.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>');
  put('theme-init.js', 'document.documentElement.dataset.theme="dark";');
  const locs = noindex ? [] : pages.filter((p) => p.kind === 'page').map((p) => `${BASE}${p.url}`);
  put('sitemap.xml', `<?xml version="1.0"?><urlset>${locs.map((l) => `<url><loc>${l}</loc></url>`).join('')}</urlset>`);
  put('robots.txt', `User-agent: *\n${noindex ? 'Disallow: /\n' : 'Allow: /\n'}Disallow: /api/\nDisallow: /admin\n\nSitemap: ${BASE}/sitemap.xml\n`);
  return { dist, put, file: (rel) => join(dist, rel), edit: (rel, fn) => writeFileSync(join(dist, rel), fn(readFileSync(join(dist, rel), 'utf8'))) };
}

const rules = (fx, mode) => verifyDist(fx.dist, { base: BASE, noindex: mode === 'noindex', slugs: SLUGS }).map((e) => e.rule);

/** Casse un dist valide avec `mutate`, retourne les regles declenchees. */
const broken = (mode, mutate) => {
  const fx = fixture(mode);
  mutate(fx);
  return rules(fx, mode);
};

describe('verify-dist : fixtures valides', () => {
  it('verify-dist: accepte un dist indexable valide', () => expect(verifyDist(fixture('indexable').dist, { base: BASE, slugs: SLUGS })).toEqual([]));
  it('verify-dist: accepte un dist noindex valide (sans canonical ni hreflang)', () => expect(verifyDist(fixture('noindex').dist, { base: BASE, noindex: true, slugs: SLUGS })).toEqual([]));
});

describe('verify-dist : une regle, un fixture casse', () => {
  it('verify-dist: rejette example.invalid', () => {
    expect(broken('indexable', (f) => f.edit('assets/app.js', (s) => `${s};"https://example.invalid/"`))).toContain('example.invalid');
  });
  it('verify-dist: rejette localhost', () => {
    expect(broken('indexable', (f) => f.edit('fr/about/index.html', (s) => s.replace('accueil', 'http://localhost:5173')))).toContain('localhost');
  });
  it('verify-dist: rejette data-site-url-pending', () => {
    expect(broken('indexable', (f) => f.edit('fr/index.html', (s) => s.replace('<html ', '<html data-site-url-pending ')))).toContain('data-site-url-pending');
  });
  it('verify-dist: rejette Texte provisoire (sauf mode noindex)', () => {
    const mut = (f) => f.edit('fr/index.html', (s) => s.replace('accueil', 'Texte provisoire : x'));
    expect(broken('indexable', mut)).toContain('Texte provisoire');
    expect(broken('noindex', mut)).not.toContain('Texte provisoire');
  });
  it('verify-dist: rejette page absente', () => {
    expect(broken('indexable', (f) => rmSync(f.file('en/about/index.html')))).toContain('page absente');
  });
  it('verify-dist: rejette h1 absent ou multiple', () => {
    expect(broken('indexable', (f) => f.edit('fr/about/index.html', (s) => s.replace('<h1>', '<h2>').replace('</h1>', '</h2>')))).toContain('h1 absent ou multiple');
    expect(broken('indexable', (f) => f.edit('fr/about/index.html', (s) => s.replace('<h1>', '<h1>a</h1><h1>')))).toContain('h1 absent ou multiple');
  });
  it('verify-dist: rejette canonical absent', () => {
    expect(broken('indexable', (f) => f.edit('fr/about/index.html', (s) => s.replace(/<link rel="canonical"[^>]*>/, '')))).toContain('canonical absent');
  });
  it('verify-dist: rejette hreflang non reciproque', () => {
    expect(broken('indexable', (f) => f.edit('en/about/index.html', (s) => s.replace(/<link rel="alternate" hreflang="fr"[^>]*>/, '')))).toContain('hreflang non reciproque');
    expect(broken('indexable', (f) => f.edit('fr/projects/demo/index.html', (s) => s.replace(`${BASE}/en/projects/demo/`, `${BASE}/en/projects/ailleurs/`)))).toContain('hreflang non reciproque');
  });
  it('verify-dist: rejette html lang different de l URL', () => {
    expect(broken('indexable', (f) => f.edit('en/contact/index.html', (s) => s.replace('lang="en"', 'lang="fr"')))).toContain('html lang different de l URL');
  });
  it('verify-dist: rejette 404 sans noindex', () => {
    expect(broken('indexable', (f) => f.edit('404.html', (s) => s.replace('noindex, follow', 'index, follow')))).toContain('404 sans noindex');
  });
  it('verify-dist: rejette JSON-LD non parsable', () => {
    expect(broken('indexable', (f) => f.edit('fr/index.html', (s) => s.replace('"Person"}]', '"Person"')))).toContain('JSON-LD non parsable');
  });
  it('verify-dist: rejette lien interne sans cible', () => {
    expect(broken('indexable', (f) => f.edit('fr/index.html', (s) => s.replace('</div></body>', '<a href="/fr/inconnu/">x</a></div></body>')))).toContain('lien interne sans cible');
    expect(broken('indexable', (f) => rmSync(f.file('assets/app.js')))).toContain('lien interne sans cible');
  });
  it('verify-dist: exempte /api/cv/file mais rejette tout autre lien /api/', () => {
    const add = (href) => (f) => f.edit('fr/index.html', (s) => s.replace('</div></body>', `<a href="${href}">x</a></div></body>`));
    expect(broken('indexable', add('/api/cv/file'))).not.toContain('lien interne sans cible');
    expect(broken('indexable', add('/api/cv/file?lang=fr'))).not.toContain('lien interne sans cible');
    expect(broken('indexable', add('/api/autre'))).toContain('lien interne sans cible');
    expect(broken('indexable', add('/api/cv/file/../secret'))).toContain('lien interne sans cible');
  });
  it('verify-dist: rejette loc du sitemap sans fichier', () => {
    expect(broken('indexable', (f) => f.edit('sitemap.xml', (s) => s.replace('</urlset>', `<url><loc>${BASE}/fr/fantome/</loc></url></urlset>`)))).toContain('loc du sitemap sans fichier');
  });
  it('verify-dist: rejette sitemap incomplet', () => {
    expect(broken('indexable', (f) => f.edit('sitemap.xml', (s) => s.split('<url>').filter((u) => !u.includes('/fr/about/</loc>')).join('<url>')))).toContain('sitemap incomplet');
    expect(broken('indexable', (f) => f.edit('sitemap.xml', () => '<urlset></urlset>'))).toContain('sitemap incomplet');
  });
  it('verify-dist: rejette /admin indexable', () => {
    expect(broken('indexable', (f) => f.edit('robots.txt', (s) => s.replace('Disallow: /admin\n', '')))).toContain('/admin indexable');
    expect(broken('indexable', (f) => f.edit('robots.txt', (s) => s.replace('Disallow: /api/\n', '')))).toContain('/api indexable');
    expect(broken('noindex', (f) => f.edit('robots.txt', (s) => s.replace('Disallow: /api/\n', '')))).toContain('/api indexable');
    expect(broken('noindex', (f) => f.edit('robots.txt', (s) => s.replace('Disallow: /admin\n', '')))).toContain('/admin indexable');
    expect(broken('indexable', (f) => f.edit('sitemap.xml', (s) => s.replace('</urlset>', `<url><loc>${BASE}/admin/</loc></url></urlset>`)))).toContain('/admin indexable');
  });
  it('verify-dist: admet la coquille admin vide et noindex, rien d autre sous /admin', () => {
    const shell = '<!doctype html><html lang="fr"><head><meta name="robots" content="noindex, nofollow"></head><body><div id="root"></div></body></html>';
    const withAdmin = (name, html) => broken('indexable', (f) => {
      mkdirSync(join(f.dist, 'admin'), { recursive: true });
      writeFileSync(join(f.dist, 'admin', name), html);
    });
    expect(withAdmin('index.html', shell)).not.toContain('/admin indexable');
    expect(withAdmin('index.html', shell.replace('noindex, nofollow', 'index'))).toContain('/admin indexable');
    expect(withAdmin('index.html', shell.replace('<div id="root"></div>', '<div id="root"><h1>Admin</h1></div>'))).toContain('/admin indexable');
    expect(withAdmin('login.html', shell)).toContain('/admin indexable');
    const empty = '<div id="root"></div>';
    for (const bad of [
      shell.replace(empty, `${empty}<h1>Admin</h1>`), // contenu hors #root
      shell.replace(empty, `<!-- ${empty} --><div id="root"><h1>Admin</h1></div>`), // leurre en commentaire
      shell.replace(empty, `<script>const x='${empty}'</script><div id="root"><h1>Admin</h1></div>`), // leurre en script
      shell.replace(empty, `${empty}<script>window.x=1</script>`), // script en ligne
      shell.replace('<meta name="robots" content="noindex, nofollow">', '<!-- <meta name="robots" content="noindex"> -->'),
    ])
      expect(withAdmin('index.html', bad), bad).toContain('/admin indexable');
    expect(withAdmin('index.html', shell.replace(empty, `${empty}\n<noscript><p>JavaScript requis</p></noscript>\n`))).not.toContain('/admin indexable');
  });

  it('verify-dist: rejette "Disallow: /admin/" seul (/admin resterait explorable)', () => {
    for (const mode of ['indexable', 'noindex']) {
      expect(broken(mode, (f) => f.edit('robots.txt', (s) => s.replace('Disallow: /admin\n', 'Disallow: /admin/\n'))), mode).toContain('/admin indexable');
    }
  });
  it('verify-dist: rejette og:image absente', () => {
    expect(broken('indexable', (f) => f.edit('fr/about/index.html', (s) => s.replace(/<meta property="og:image"[^>]*>/, '')))).toContain('og:image absente');
    expect(broken('indexable', (f) => rmSync(f.file('og/default.jpg')))).toContain('og:image absente');
  });
  it('verify-dist: rejette page indexable marquee noindex', () => {
    expect(broken('indexable', (f) => f.edit('fr/about/index.html', (s) => s.replace('index, follow', 'noindex, follow')))).toContain('page indexable marquee noindex');
  });
  it('verify-dist: rejette mode noindex incomplet', () => {
    expect(broken('noindex', (f) => f.edit('fr/about/index.html', (s) => s.replace('noindex, follow', 'index, follow')))).toContain('mode noindex incomplet');
    expect(broken('noindex', (f) => f.edit('robots.txt', (s) => s.replace('Disallow: /', 'Allow: /')))).toContain('mode noindex incomplet');
    expect(broken('noindex', (f) => f.edit('sitemap.xml', (s) => s.replace('</urlset>', `<url><loc>${BASE}/fr/</loc></url></urlset>`)))).toContain('mode noindex incomplet');
    expect(broken('noindex', (f) => f.edit('fr/about/index.html', (s) => s.replace('</head>', `<link rel="canonical" href="${BASE}/fr/about/"></head>`)))).toContain('mode noindex incomplet');
  });
});

describe('verify-dist : favicon et theme-init (T8.9)', () => {
  it('verify-dist: rejette favicon non declare', () => {
    expect(broken('indexable', (f) => f.edit('fr/about/index.html', (s) => s.replace(/<link rel="icon"[^>]*>/, '')))).toContain('favicon absent');
  });
  it('verify-dist: rejette favicon declare sans fichier dans dist', () => {
    expect(broken('indexable', (f) => rmSync(f.file('favicon.svg')))).toContain('favicon absent');
  });
  it('verify-dist: rejette theme-init.js absent du dist', () => {
    expect(broken('indexable', (f) => rmSync(f.file('theme-init.js')))).toContain('theme-init absent');
  });
  it('verify-dist: rejette page sans script externe theme-init.js', () => {
    expect(broken('indexable', (f) => f.edit('en/contact/index.html', (s) => s.replace('<script src="/theme-init.js"></script>', '')))).toContain('theme-init absent');
  });
  it('verify-dist: rejette script inline (hors JSON-LD)', () => {
    expect(broken('indexable', (f) => f.edit('fr/about/index.html', (s) => s.replace('</head>', '<script>window.x=1</script></head>')))).toContain('script inline');
    expect(broken('noindex', (f) => f.edit('fr/index.html', (s) => s.replace('</head>', '<script type="module">import 1</script></head>')))).toContain('script inline');
  });
});

describe('verify-dist : CSP, pas de style ni on*= (reliquat securite)', () => {
  it('verify-dist: rejette une balise style inline', () => {
    expect(broken('indexable', (f) => f.edit('fr/about/index.html', (s) => s.replace('</head>', '<style>body{color:red}</style></head>')))).toContain('style inline');
    expect(broken('noindex', (f) => f.edit('fr/index.html', (s) => s.replace('</head>', '<STYLE media="print">a{}</STYLE></head>')))).toContain('style inline');
  });
  it('verify-dist: rejette un attribut on*= (onclick, onerror)', () => {
    expect(broken('indexable', (f) => f.edit('fr/about/index.html', (s) => s.replace('<a href="/fr/">', '<a href="/fr/" onclick="x()">')))).toContain('attribut on*');
    expect(broken('indexable', (f) => f.edit('en/contact/index.html', (s) => s.replace('</div></body>', '<img src="/og/default.jpg" onerror = "x()"></div></body>')))).toContain('attribut on*');
  });
  it('verify-dist: n accuse pas a tort (texte "onclick=" ou valeur d attribut)', () => {
    const ok = (f) => f.edit('fr/about/index.html', (s) => s.replace('accueil', 'saisir onclick=x ici').replace('<a href="/fr/">', '<a href="/fr/" title="a onload=b" data-one="1">'));
    expect(broken('indexable', ok)).toEqual([]);
  });
});

describe('verify-dist : donnees personnelles et liens de suivi (T9.13)', () => {
  const addBody = (rel, html) => (f) => f.edit(rel, (s) => s.replace('</div></body>', `${html}</div></body>`));
  const ldWith = (o) => (f) => f.edit('fr/index.html', (s) => s.replace(/<script type="application\/ld\+json">.*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(o)}</script>`));
  it('verify-dist rejette un e-mail dans le HTML', () => {
    expect(broken('indexable', addBody('fr/about/index.html', '<p>ecrire a prenom.nom@exemple.fr</p>'))).toContain('e-mail');
    expect(broken('indexable', addBody('en/contact/index.html', '<a href="mailto:a@b.fr">x</a>'))).toContain('e-mail');
    expect(broken('noindex', addBody('fr/index.html', '<p>a@b.fr</p>'))).toContain('e-mail');
  });
  it('verify-dist n accuse pas a tort un nom d image en @2x', () => {
    expect(broken('indexable', addBody('fr/about/index.html', '<img src="/og/default.jpg" alt="logo@2x.png">'))).toEqual([]);
  });
  it('verify-dist rejette un numero de telephone', () => {
    expect(broken('indexable', addBody('fr/about/index.html', '<p>+33 6 12 34 56 78</p>'))).toContain('telephone');
    expect(broken('indexable', addBody('fr/about/index.html', '<p>06 12 34 56 78</p>'))).toContain('telephone');
    expect(broken('indexable', addBody('fr/about/index.html', '<a href="tel:0612345678">x</a>'))).toContain('telephone');
  });
  it('verify-dist rejette igsh=', () => {
    expect(broken('indexable', addBody('fr/about/index.html', '<a href="https://www.instagram.com/x?igsh=abc">x</a>'))).toContain('igsh=');
  });
  it('verify-dist rejette utm_', () => {
    expect(broken('indexable', addBody('en/about/index.html', '<a href="https://github.com/x?utm_source=a">x</a>'))).toContain('utm_');
  });
  it('verify-dist rejette S0umyajit', () => {
    expect(broken('indexable', addBody('fr/index.html', '<p>S0umyajit</p>'))).toContain('S0umyajit');
    expect(broken('indexable', (f) => f.edit('assets/app.js', (s) => `${s};"S0umyajit"`))).toContain('S0umyajit');
  });
  it('verify-dist: igsh= et utm_ restent permis dans le JS (le nettoyeur d URL les cite)', () => {
    expect(broken('indexable', (f) => f.edit('assets/app.js', (s) => `${s};"x?igsh=1&utm_x=2"`))).toEqual([]);
  });
  it('verify-dist rejette un JSON-LD Person avec e-mail ou telephone', () => {
    expect(broken('indexable', ldWith({ '@type': 'Person', email: 'x' }))).toContain('JSON-LD Person avec donnee personnelle');
    expect(broken('indexable', ldWith({ '@type': 'Person', telephone: '+33' }))).toContain('JSON-LD Person avec donnee personnelle');
    expect(broken('indexable', ldWith([{ '@graph': [{ '@type': 'Person', telephone: '1' }] }]))).toContain('JSON-LD Person avec donnee personnelle');
  });
  it('verify-dist rejette un sameAs non sur', () => {
    const ld = (u) => ldWith({ '@type': 'Person', sameAs: u });
    expect(broken('indexable', ld(['http://github.com/a']))).toContain('sameAs non sur');
    expect(broken('indexable', ld(['https://u:p@github.com/a']))).toContain('sameAs non sur');
    expect(broken('indexable', ld(['https://github.com/a?utm_x=1']))).toContain('utm_');
    expect(broken('indexable', ld(['https://github.com/a', 'https://www.linkedin.com/in/b']))).toEqual([]);
  });
  it('verify-dist: sitemap contient /fr/resume/ et /en/resume/ avec hreflang', () => {
    const fx = fixture('indexable');
    const sm = readFileSync(fx.file('sitemap.xml'), 'utf8');
    expect(sm).toContain(`${BASE}/fr/resume/`);
    expect(sm).toContain(`${BASE}/en/resume/`);
    expect(broken('indexable', (f) => f.edit('sitemap.xml', (s) => s.split('<url>').filter((u) => !u.includes('/en/resume/</loc>')).join('<url>')))).toContain('sitemap incomplet');
    expect(broken('indexable', (f) => f.edit('fr/resume/index.html', (s) => s.replace(/<link rel="alternate" hreflang="en"[^>]*>/, '')))).toContain('hreflang non reciproque');
  });
  it('verify-dist rejette /api indexable (sitemap)', () => {
    expect(broken('indexable', (f) => f.edit('sitemap.xml', (s) => s.replace('</urlset>', `<url><loc>${BASE}/api/cv/file</loc></url></urlset>`)))).toContain('/api indexable');
  });
  it('verify-dist rejette une page /admin ou /api prerendue en dist', () => {
    expect(broken('indexable', (f) => f.put('admin/index.html', '<html></html>'))).toContain('/admin indexable');
    expect(broken('indexable', (f) => f.put('api/index.html', '<html></html>'))).toContain('/api indexable');
  });
});

describe('verify-dist : CLI', () => {
  const script = fileURLToPath(new URL('../../../scripts/verify-dist.mjs', import.meta.url));
  it('verify-dist: la ligne de commande sort en 1 sans VITE_SITE_URL', () => {
    const r = spawnSync(process.execPath, [script, tmpdir()], { env: { PATH: process.env.PATH }, encoding: 'utf8' });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/VITE_SITE_URL/);
  });
  it('verify-dist: la ligne de commande sort en 1 sur un dist vide', () => {
    const empty = mkdtempSync(join(tmpdir(), 'verify-dist-empty-'));
    made.push(empty);
    const r = spawnSync(process.execPath, [script, empty], { env: { PATH: process.env.PATH, VITE_SITE_URL: BASE }, encoding: 'utf8' });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/page absente/);
    expect(existsSync(empty)).toBe(true);
  });
});
