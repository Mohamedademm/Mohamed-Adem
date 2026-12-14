import { Router, json } from 'express';
import { createBackupController } from '../controllers/backup.js';
import { csrf } from '../middleware/csrf.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { MAX_IMPORT_BYTES } from '../schemas/backup.js';

/**
 * Mount with: app.use('/api/admin', createBackupRouter({ env, repos })).
 * Paths: GET /export, POST /import?dryRun=1|0. The import body limit (1 Mo) is set here;
 * createApp skips its 100 Ko parser for this one path (BACKUP_IMPORT_PATH).
 */
export const BACKUP_IMPORT_PATH = '/api/admin/import';

export function createBackupRouter({ env, repos, audit = defaultAudit }) {
  const router = Router();
  const ctrl = createBackupController(repos, { env, audit });
  const admin = [requireAdmin(env), csrf(env)];

  router.get('/export', ...admin, ctrl.export);
  // Auth and CSRF run BEFORE the large body is parsed.
  router.post('/import', ...admin, json({ limit: MAX_IMPORT_BYTES }), ctrl.import);
  return router;
}

function defaultAudit(entry) {
  console.info(`[audit] ${JSON.stringify({ at: new Date().toISOString(), ...entry })}`);
}
