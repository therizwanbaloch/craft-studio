import express from 'express';
import apiRouter from './routes/api.js';
import { ensureDatabase } from './db.js';
import { verifyCookieCsrf } from './middleware.js';

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);

  // Production-ready CORS middleware supporting CLIENT_URL (comma-separated origins)
  const allowedOrigins = (process.env.CLIENT_URL || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use((req, res, next) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin.replace(/\/+$/, '') : '';
    const host = typeof req.headers.host === 'string' ? req.headers.host : '';
    const isSameHost = origin && host ? origin.replace(/^https?:\/\//, '') === host : false;
    const isDevLocal =
      process.env.NODE_ENV !== 'production' &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    const isAllowed = !origin || isSameHost || allowedOrigins.includes(origin) || isDevLocal;

    if (origin && isAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }

    if (req.method === 'OPTIONS') {
      res.status(isAllowed ? 204 : 403).end();
      return;
    }

    next();
  });

  // Basic security headers suited for AI Studio iframe runtime & production
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '8mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Ensure database is initialized once per warm instance (required for Vercel serverless cold starts)
  app.use('/api', async (_req, _res, next) => {
    try {
      await ensureDatabase();
      next();
    } catch (err) {
      next(err);
    }
  });

  app.use('/api', verifyCookieCsrf);
  app.use('/api', apiRouter);

  // Return JSON 404 for unknown API endpoints instead of falling through to HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Global error handler — never leak stack traces to clients
  app.use((err: Error, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(`[${req.method} ${req.path}]`, err.message);
    if (res.headersSent) return;
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return app;
}
