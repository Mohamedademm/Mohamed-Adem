import { Router } from 'express';
import { createCvController } from '../controllers/cv.js';
import { csrf } from '../middleware/csrf.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { pdfUpload } from '../middleware/pdfUpload.js';
import { createUploadLimiter } from '../middleware/uploadLimiter.js';

/** Mount with: app.use('/api/cv', createCvRouter({ env, repos })). `audit` logs actions, never content. */
export function createCvRouter({ env, repos, audit = defaultAudit, uploadLimiter } = {}) {
  const router = Router();
  const ctrl = createCvController(repos, { audit });
  const admin = [requireAdmin(env), csrf(env)];
  const limiters = uploadLimiter ?? createUploadLimiter();

  router.get('/', ctrl.getPublicMeta);
  router.get('/file', ctrl.getPublicFile);
  // Fixed paths BEFORE /:id.
  router.get('/admin', ...admin, ctrl.list);
  router.get('/admin/:id/file', ...admin, ctrl.getAdminFile);
  router.put('/', ...admin, ...limiters, pdfUpload(), ctrl.upload);
  router.post('/:id/publish', ...admin, ctrl.publish);
  router.delete('/:id', ...admin, ctrl.remove);
  return router;
}

function defaultAudit(entry) {
  console.info(`[audit] ${JSON.stringify({ at: new Date().toISOString(), ...entry })}`);
}
