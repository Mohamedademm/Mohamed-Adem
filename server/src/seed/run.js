import { pathToFileURL } from 'node:url';
import { projectCreateSchema } from '../schemas/project.js';
import { projectsSeed } from './projects.seed.js';

export const FORCE_FLAG = '--force-i-know';

export class SeedRefusedError extends Error {}

/** Refuse Atlas URIs and production unless the explicit flag is given. */
export function assertSafeTarget({ uri, nodeEnv, argv = [] }) {
  if (argv.includes(FORCE_FLAG)) return;
  if (String(uri ?? '').includes('mongodb+srv')) {
    throw new SeedRefusedError(`Refusing to seed an Atlas (mongodb+srv) database without ${FORCE_FLAG}`);
  }
  if (nodeEnv === 'production') {
    throw new SeedRefusedError(`Refusing to seed with NODE_ENV=production without ${FORCE_FLAG}`);
  }
}

/** Idempotent upsert by slug. Returns the number of projects in the store. */
export async function seedProjects(repos, projects = projectsSeed) {
  for (const raw of projects) {
    const data = projectCreateSchema.parse(raw);
    const { slug, ...patch } = data;
    const updated = await repos.projects.update(slug, patch);
    if (!updated) await repos.projects.create(data);
  }
  return repos.projects.count();
}

export async function main({ env = process.env, argv = process.argv.slice(2) } = {}) {
  assertSafeTarget({ uri: env.MONGODB_URI, nodeEnv: env.NODE_ENV, argv });
  if (!env.MONGODB_URI) throw new SeedRefusedError('MONGODB_URI is required');
  const { default: mongoose } = await import('mongoose');
  const { createMongoRepositories } = await import('../repositories/index.js');
  await mongoose.connect(env.MONGODB_URI);
  try {
    const count = await seedProjects(await createMongoRepositories());
    console.log(`Seed done: ${count} projects`);
  } finally {
    await mongoose.disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err instanceof SeedRefusedError ? err.message : 'Seed failed');
    process.exit(1);
  });
}
