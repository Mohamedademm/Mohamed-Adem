import { pathToFileURL } from 'node:url';
import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createAuthRouter } from './routes/auth.js';
import { createProjectsRouter } from './routes/projects.js';
import { createSiteRouter } from './routes/site.js';
import { createCvRouter } from './routes/cv.js';
import { createBackupRouter } from './routes/backup.js';
import { createContactRouter } from './routes/contact.js';
import { createImportGithubRouter } from './routes/importGithub.js';

/**
 * The real application assembly (used by start() and by the startup tests).
 * Order matters: import-github BEFORE /api/projects/:slug.
 */
export function buildServerApp({ env, repos, github }) {
  return createApp({
    env,
    register(app) {
      app.use('/api/auth', createAuthRouter({ env }));
      app.use('/api/projects/import-github', createImportGithubRouter({ env, github }));
      app.use('/api/projects', createProjectsRouter({ env, repos }));
      app.use('/api/site', createSiteRouter({ env, repos }));
      app.use('/api/cv', createCvRouter({ env, repos }));
      app.use('/api/admin', createBackupRouter({ env, repos }));
      app.use('/api', createContactRouter({ env, repos }));
    },
  });
}

/** Connect MongoDB (explicit failure), build real repositories, listen. */
export async function start({ env = loadEnv() } = {}) {
  const { default: mongoose } = await import('mongoose');
  const { createMongoRepositories } = await import('./repositories/index.js');
  try {
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  } catch (err) {
    // Never print the URI (may embed credentials).
    throw new Error(`MongoDB connection failed (${err?.name ?? 'Error'}); refusing to start`);
  }
  const repos = await createMongoRepositories();
  const app = buildServerApp({ env, repos });
  return app.listen(env.PORT, () => {
    console.log(`API listening on http://localhost:${env.PORT}`);
  });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  start().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
