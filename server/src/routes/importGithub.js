import { Router } from 'express';
import { csrf } from '../middleware/csrf.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { createGithubService } from '../services/github.js';

/**
 * Mount BEFORE the projects router:
 * app.use('/api/projects/import-github', createImportGithubRouter({ env })).
 * The request body is ignored on purpose (owner is fixed in config).
 */
export function createImportGithubRouter({ env, github } = {}) {
  const service = github ?? createGithubService({ token: env.GITHUB_TOKEN });
  const router = Router();
  router.post('/', requireAdmin(env), csrf(env), async (_req, res, next) => {
    try {
      const items = await service.listDrafts();
      res.json({ items });
    } catch (err) {
      if (err?.name === 'GithubError') {
        if (err.retryAfter) res.set('Retry-After', String(err.retryAfter));
        return res.status(err.status).json({ error: { code: err.code, message: err.message } });
      }
      next(err);
    }
  });
  return router;
}
