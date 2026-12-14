import { Router } from 'express';
import { createSiteController } from '../controllers/site.js';
import { csrf } from '../middleware/csrf.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

/** Mount with: app.use('/api/site', createSiteRouter({ env, repos })). */
export function createSiteRouter({ env, repos }) {
  const router = Router();
  const ctrl = createSiteController(repos);
  const admin = [requireAdmin(env), csrf(env)];

  router.get('/', ctrl.getPublic);
  router.get('/admin', ...admin, ctrl.getAdmin);
  router.put('/admin', ...admin, ctrl.update);
  return router;
}
