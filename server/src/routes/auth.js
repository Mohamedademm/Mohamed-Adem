import { Router } from 'express';
import cookieParser from 'cookie-parser';
import { createAuthController } from '../controllers/auth.js';
import { createLoginLimiter } from '../middleware/loginLimiter.js';
import { createAccountThrottle } from '../middleware/accountThrottle.js';
import { csrf } from '../middleware/csrf.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

/** Mount with: app.use('/api/auth', createAuthRouter({ env })). */
export function createAuthRouter({
  env,
  loginLimiter = createLoginLimiter(),
  throttle = createAccountThrottle(),
}) {
  const router = Router();
  const ctrl = createAuthController(env, { throttle });
  router.use(csrf(env));
  router.post('/login', loginLimiter, ctrl.login);
  router.post('/logout', cookieParser(), ctrl.logout);
  router.get(
    '/me',
    requireAdmin(env),
    (_req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    },
    ctrl.me,
  );
  return router;
}
