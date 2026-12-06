// Genere client/src/content/projects.snapshot.json depuis le seed serveur (source de verite).
// Usage : node scripts/gen-snapshot.mjs   (aucun acces reseau ni base de donnees)
import { writeFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import process from 'node:process';
import { projectsSeed } from '../server/src/seed/projects.seed.js';

const out = fileURLToPath(new URL('../client/src/content/projects.snapshot.json', import.meta.url));
const items = [...projectsSeed].sort((a, b) => a.order - b.order);
writeFileSync(out, `${JSON.stringify(items, null, 2)}\n`, 'utf8');
process.stdout.write(`snapshot: ${items.length} projets -> ${out}\n`);
