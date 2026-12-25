import 'dotenv/config';
import path from 'path';
import fs from 'fs';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import apiRouter from './server/routes/api.ts';
import { initDatabase } from './server/db.ts';

async function bootstrap() {
  await initDatabase();

  const app = express();
  app.set('trust proxy', 1);

  // Production-ready CORS middleware supporting CLIENT_URL (comma-separated origins)
  const allowedOrigins = (process.env.CLIENT_URL || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use((req, res, next) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin.replace(/\/+$/, '') : '';
    const isDevLocal =
      process.env.NODE_ENV !== 'production' &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    const isAllowed = !origin || allowedOrigins.includes(origin) || isDevLocal;

    if (origin && isAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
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

  app.use('/api', apiRouter);

  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const distAssets = path.join(distDir, 'src', 'assets');
    if (fs.existsSync(distAssets)) {
      app.use('/src/assets', express.static(distAssets));
    }
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Global error handler — never leak stack traces to clients
  app.use((err: Error, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(`[${req.method} ${req.path}]`, err.message);
    if (res.headersSent) return;
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  app.listen(port, '0.0.0.0', () => {
    console.log(`Creative Craft Studio API & server listening on port ${port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
