import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { sql } from 'drizzle-orm';
import { apiRouter } from './server/api.ts';
import { db } from './server/db.ts';
import { getDb } from './server/db/connection.ts';
import { isPostgresMode } from './server/db/flags.ts';

async function startServer() {
  const app = express();
  // Dynamic port binding from Render with local development fallback
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  app.use(express.json());

  // Safe production HTTP request logger (never logs headers, bodies, tokens, or credentials)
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
  app.get('/api/health', async (req, res) => {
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
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[SERVER] Production web service listening on 0.0.0.0:${PORT} (PORT=${PORT})`);
  });

  // Initialize PostgreSQL database connection and synchronize data
  db.initPostgres()
    .then(() => {
      console.log('[SERVER] PostgreSQL persistence initialized and synchronized successfully.');
    })
    .catch((err: any) => {
      console.error('[SERVER] PostgreSQL initialization warning:', err.message);
    });
}

startServer();

