import 'dotenv/config';
import express from 'express';
import path from 'path';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createServer as createViteServer } from 'vite';
import { sql } from 'drizzle-orm';
import { apiRouter } from './server/api.ts';
import { db } from './server/db.ts';
import { getDb } from './server/db/connection.ts';
import { isPostgresMode } from './server/db/flags.ts';

async function startServer() {
  const app = express();
  // Dynamic port binding from Render with local development fallback
  const PORT = Number(process.env.PORT) || 3000;

  // 1. Disable technology disclosure headers
  app.disable('x-powered-by');

  // Trust proxy for proper IP resolution behind reverse proxies (Render / Cloud Run / Nginx)
  app.set('trust proxy', 1);

  // 2. HTTP Security Headers via Helmet
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:', 'blob:'],
          fontSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'", 'https:', 'wss:'],
          frameAncestors: ["'self'", 'https://*.run.app', 'https://*.google.com', 'https://*.googleusercontent.com'],
        },
      },
      crossOriginEmbedderPolicy: false,
      frameguard: false, // Frame policy delegated to CSP frame-ancestors for AI Studio preview compatibility
    })
  );

  // 2b. Global Path Traversal & Dotfile Access Mitigation
  app.use((req, res, next) => {
    const rawUrl = (req.originalUrl || req.url || req.path || '').toLowerCase();
    let decoded = '';
    try {
      decoded = decodeURIComponent(rawUrl).toLowerCase();
    } catch {
      decoded = rawUrl;
    }
    const p = (req.path || '').toLowerCase();

    const isSuspicious =
      p.startsWith('/.') ||
      p.includes('/..') ||
      p.includes('..%2f') ||
      p.includes('%2e%2e') ||
      p.includes('/etc/') ||
      p.includes('passwd') ||
      p.includes('win.ini') ||
      p.includes('/proc/') ||
      rawUrl.startsWith('/.') ||
      rawUrl.includes('/.') ||
      rawUrl.includes('/..') ||
      rawUrl.includes('..%2f') ||
      rawUrl.includes('%2e%2e') ||
      rawUrl.includes('/etc/') ||
      rawUrl.includes('passwd') ||
      decoded.startsWith('/.') ||
      decoded.includes('/.') ||
      decoded.includes('/..') ||
      decoded.includes('..') ||
      decoded.includes('/etc/') ||
      decoded.includes('passwd');

    if (isSuspicious) {
      res.status(403).json({ error: 'Access denied: Path traversal or dotfile access prohibited.' });
      return;
    }
    next();
  });

  // 3. Strict Request Body Size Limits (mitigates unbounded body memory exhaustion)
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // 3b. Malformed JSON Body Parsing Error Handler
  app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && 'status' in err && (err as any).status === 400) {
      res.status(400).json({ error: 'Malformed JSON payload.' });
      return;
    }
    next(err);
  });

  // 4. Rate Limiting Middleware (reusing express-rate-limit without duplicate middleware)
  const isProd = process.env.NODE_ENV === 'production';
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: isProd ? 60 : 500, // 60 attempts in production, 500 in dev/test to allow comprehensive automated security test suites
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please wait 15 minutes before retrying.' },
  });

  const credentialActionLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Rate limit exceeded for credential actions. Please try again later.' },
  });

  const passwordChangeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many password change attempts. Please wait before retrying.' },
  });

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 600, // 600 requests per minute per IP (safe for bulk attendance operations)
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Rate limit exceeded. Please slow down your requests.' },
  });

  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/change-password', passwordChangeLimiter);
  app.use('/api/credentials/reset-password', credentialActionLimiter);
  app.use('/api/credentials/approve', credentialActionLimiter);
  app.use('/api/credentials/reject', credentialActionLimiter);
  app.use('/api', apiLimiter);

  // 5. Safe production HTTP request logger (never logs headers, bodies, tokens, or credentials)
  app.use((req, res, next) => {
    if (req.path === '/api/health') return next();
    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      console.log(`[HTTP] ${req.method} ${req.path} ${res.statusCode} (${duration}ms)`);
    });
    next();
  });

  // Fast, lightweight health check endpoint for Render monitoring
  app.get('/api/health', async (_req, res) => {
    try {
      let dbStatus = 'connected';
      if (isPostgresMode() || process.env.DATA_BACKEND === 'postgres') {
        const pg = getDb();
        await pg.execute(sql`SELECT 1`);
        dbStatus = 'connected';
      } else {
        dbStatus = db.isPostgresReady() ? 'connected' : 'in-memory';
      }
      res.json({
        status: 'ok',
        database: dbStatus,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(503).json({
        status: 'error',
        database: 'disconnected',
        error: 'Database service unavailable',
        timestamp: new Date().toISOString(),
      });
    }
  });

  // Mount API routes
  app.use('/api', apiRouter);

  // Fallback for unhandled API routes (ensures API callers never receive index.html)
  app.all('/api/*', (req, res) => {
    res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
  });

  // Vite middleware for development vs Static build serving for production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    // Reject requests attempting to traverse or read hidden dotfiles (.env, .git, etc.)
    app.use((req, res, next) => {
      if (req.path.startsWith('/.') || req.path.includes('/..')) {
        res.status(403).json({ error: 'Access denied' });
        return;
      }
      next();
    });
    app.use(express.static(distPath, { dotfiles: 'ignore' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Initialize PostgreSQL database connection and synchronize data
  try {
    await db.initPostgres();
    console.log('[SERVER] PostgreSQL persistence initialized and synchronized successfully.');
  } catch (err: any) {
    console.error('[SERVER] PostgreSQL initialization warning:', err.message);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[SERVER] Production web service listening on 0.0.0.0:${PORT} (PORT=${PORT})`);
  });
}

startServer();

