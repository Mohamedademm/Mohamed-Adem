// Processus enfant du test d'hydratation : build SSR reel puis rendu des URLs (JSON sur stdout).
import process from 'node:process';
import { pathToFileURL } from 'node:url';
const [prerenderUrl, urls, outDir] = process.argv.slice(2);
const p = await import(prerenderUrl);
const entry = await p.buildServerBundle(outDir);
const m = await import(pathToFileURL(entry).href);
const o = {};
for (const u of JSON.parse(urls)) o[u] = (await m.render(u)).html;
process.stdout.write(JSON.stringify(o));
