// Genere les snapshots du client depuis les seeds serveur (source de verite) :
//  - client/src/content/projects.snapshot.json
//  - client/src/content/site.snapshot.json (T9.6) : vue PUBLIQUE du contenu, sans meta ni valeur email/phone.
// Usage : node scripts/gen-snapshot.mjs   (aucun acces reseau ni base de donnees)
import { writeFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import process from 'node:process';
import { projectsSeed } from '../server/src/seed/projects.seed.js';
import { siteSeed } from '../server/src/seed/site.seed.js';
import { toPublicSite } from '../server/src/controllers/site.js';

const write = (name, data) => {
  const out = fileURLToPath(new URL(`../client/src/content/${name}`, import.meta.url));
  writeFileSync(out, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  return out;
};

const items = [...projectsSeed].sort((a, b) => a.order - b.order);
process.stdout.write(`snapshot: ${items.length} projets -> ${write('projects.snapshot.json', items)}\n`);

/** Vue publique + filtre explicite : jamais de cle email/phone dans le snapshot (D6), quelle que soit leur visibilite. */
export function siteSnapshot(seed) {
  const pub = toPublicSite({ ...JSON.parse(JSON.stringify(seed)), meta: { version: 0, updatedAt: null } });
  delete pub.meta;
  pub.contact = { city: pub.contact.city };
  return pub;
}

const site = siteSnapshot(siteSeed);
process.stdout.write(`snapshot: contenu du site -> ${write('site.snapshot.json', site)}\n`);
