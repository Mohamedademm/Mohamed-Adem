import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { isProduction } from './config/env.js';

/**
 * Build the Express app without listening (testable with supertest).
 * `register(app)` lets later phases mount routes before the 404 handler.
 */
export function createApp({ env, register } = {}) {
  if (!env) throw new Error('createApp requires a validated env');
  const isProd = isProduction(env);
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', Number.isInteger(env.TRUST_PROXY) ? env.TRUST_PROXY : 0);
  app.use(helmet());
  app.use(cors({ origin: [new URL(env.CLIENT_ORIGIN).origin], credentials: true }));
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 300,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: { code: 'RATE_LIMITED', message: 'Too many requests' } },
    }),
  );
  app.use('/api', (_req, res, next) => {
    res.set('X-Robots-Tag', 'noindex, nofollow');
    next();
  });
  // Default JSON limit 100 Ko. The one exception: the admin import (1 Mo, parsed in its own router AFTER auth + CSRF).
  const jsonParser = express.json({ limit: '100kb' });
  app.use((req, res, next) => (req.path === '/api/admin/import' ? next() : jsonParser(req, res, next)));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  if (register) register(app);

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
  });

  // eslint-disable-next-line no-unused-vars -- Express needs the 4-arg signature
  app.use((err, _req, res, _next) => {
    const status =
      Number.isInteger(err?.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
    // body-parser errors carry a `type`: never echo their (parser-specific) message.
    const parserError = typeof err?.type === 'string' && status < 500;
    const body = {
      error: {
        code: status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST',
        message:
          status >= 500
            ? isProd
              ? 'Internal server error'
              : err.message
            : parserError
              ? status === 413
                ? 'Request body too large'
                : 'Invalid request body'
              : 'Bad request', // never echo library codes/messages (zlib, express, attacker input)
      },
    };
    if (!isProd) body.error.stack = err.stack;
    if (status === 500) console.error(isProd ? `[error] ${err.name}` : err);
    res.status(status).json(body);
  });

  return app;
}
