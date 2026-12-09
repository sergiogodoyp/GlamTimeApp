import 'express-async-errors';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { ApiError } from './core';
import { sweep, startScheduler } from './sweep';
import { router as authRouter } from './routes-auth';
import { router as clientRouter } from './routes-client';
import { router as adminRouter } from './routes-admin';
import { router as testRouter, seed } from './seed';
import { q, acquire, createSchema, pool } from './db';

export const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

// Una petición a la vez por proceso (mismo comportamiento que el motor síncrono original); entre réplicas lo cubre pg_advisory_xact_lock en tx().
app.use('/api', async (_req, res, next) => {
  const rel = await acquire();
  let done = false;
  const free = () => { if (!done) { done = true; rel(); } };
  res.on('finish', free); res.on('close', free);
  try {
    await sweep(); // vencimientos con la hora del servidor antes de atender cada petición
    next();
  } catch (e) { free(); next(e); }
});
app.use('/api/test', testRouter);
app.use('/api/admin', adminRouter);
app.use('/api', authRouter);
app.use('/api', clientRouter);
app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Frontend Angular compilado (si existe)
const dist = path.join(__dirname, '..', '..', 'frontend', 'dist', 'glamtime', 'browser');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use('/api', (_req, _res, next) => next(new ApiError(404, 'NOT_FOUND', 'Recurso no encontrado.')));
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ApiError) return void res.status(err.status).json({ code: err.code, message: err.message, ...err.extra });
  if (err?.type === 'entity.parse.failed') return void res.status(400).json({ code: 'BAD_JSON', message: 'JSON inválido.' });
  console.error(err);
  res.status(500).json({ code: 'INTERNAL', message: 'Error interno del servidor.' });
});

async function main() {
  const port = Number(process.env.PORT ?? 3000);
  for (let i = 0; ; i++) {
    try { await createSchema(); break; } catch (e) { if (i >= 30) throw e; console.log('Esperando a PostgreSQL…'); await new Promise((r) => setTimeout(r, 1000)); }
  }
  if (process.env.SEED_DEMO === '1' && !(await q.get(`SELECT 1 FROM establishment`))) await seed('base');
  startScheduler();
  const server = app.listen(port, () => console.log(`GlamTime API en http://localhost:${port}${process.env.TEST_MODE === '1' ? ' (TEST_MODE)' : ''}`));
  const stop = () => server.close(() => pool.end().finally(() => process.exit(0)));
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
