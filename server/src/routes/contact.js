import { Router } from 'express';
import { createContactController } from '../controllers/contact.js';
import { csrf } from '../middleware/csrf.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

/** Mount with: app.use('/api', createContactRouter({ env, repos })). */
export function createContactRouter({ env, repos, now }) {
  const router = Router();
  const ctrl = createContactController({ env, repos, now });
  router.post('/contact', csrf(env), ctrl.submit);
  router.get('/messages', requireAdmin(env), ctrl.list);
  return router;
}
