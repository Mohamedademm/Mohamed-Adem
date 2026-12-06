import { Router } from 'express';
import { createProjectsController } from '../controllers/projects.js';
import { csrf } from '../middleware/csrf.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

/** Mount with: app.use('/api/projects', createProjectsRouter({ env, repos })). */
export function createProjectsRouter({ env, repos }) {
  const router = Router();
  const ctrl = createProjectsController(repos);
  const admin = [requireAdmin(env), csrf(env)];

  router.get('/', ctrl.list);
  router.get('/:slug', ctrl.get);
  router.post('/', ...admin, ctrl.create);
  router.put('/:slug', ...admin, ctrl.update);
  router.delete('/:slug', ...admin, ctrl.remove);
  return router;
}
