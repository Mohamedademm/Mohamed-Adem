import { pathToFileURL } from 'node:url';
import { projectCreateSchema } from '../schemas/project.js';
import { projectsSeed } from './projects.seed.js';

export const FORCE_FLAG = '--force-i-know';

export class SeedRefusedError extends Error {}

export const OVERWRITE_FLAG = '--overwrite';
const LOCAL_URI = /^mongodb:\/\/([^@/]*@)?(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|\?|$)/i;

/** Fail-safe: only NODE_ENV development/test AND a local (non-srv) URI, unless the explicit flag is given. */
export function assertSafeTarget({ uri, nodeEnv, argv = [] }) {
  if (argv.includes(FORCE_FLAG)) return;
  if (nodeEnv !== 'development' && nodeEnv !== 'test') {
    throw new SeedRefusedError(`Refusing to seed unless NODE_ENV is development or test, without ${FORCE_FLAG}`);
  }
  if (!LOCAL_URI.test(String(uri ?? ''))) {
    throw new SeedRefusedError(`Refusing to seed a non-local database without ${FORCE_FLAG}`);
  }
}

/**
 * Creates the projects whose slug is absent. Existing projects are left untouched (admin edits and
 * unpublished drafts survive) unless { overwrite: true } (--overwrite). Returns the store size.
 */
export async function seedProjects(repos, projects = projectsSeed, { overwrite = false } = {}) {
  for (const raw of projects) {
    const data = projectCreateSchema.parse(raw);
    const { slug, ...patch } = data;
    if (await repos.projects.getBySlug(slug, { includeDrafts: true })) {
      if (overwrite) await repos.projects.update(slug, patch);
      continue;
    }
    await repos.projects.create(data);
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
    const count = await seedProjects(await createMongoRepositories(), projectsSeed, {
      overwrite: argv.includes(OVERWRITE_FLAG),
    });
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
