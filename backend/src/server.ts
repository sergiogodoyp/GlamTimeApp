import 'express-async-errors';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { ApiError } from './core';
import { sweep, startScheduler } from './sweep';
import { router as authRouter } from './modules/auth/auth.routes';
import { router as clientRouter } from './modules/client/client.routes';
import { router as adminRouter } from './modules/admin/admin.routes';
import { router as testRouter, seed } from './seed';
import { q, acquire, pool } from './db';
import { migrate } from './migrate';
import { config } from './config';
import { log } from './logger';
import { startMailWorker, stopMailWorker } from './mail-worker';

export const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

// Registro de cada petición de la API (método, ruta, estado y duración); en QA se omite para no llenar la salida
if (!config.testMode) {
  app.use('/api', (req, res, next) => {
    const t0 = Date.now();
    res.on('finish', () => { if (req.originalUrl !== '/api/health') log.info('petición', { método: req.method, ruta: req.originalUrl.split('?')[0], estado: res.statusCode, ms: Date.now() - t0 }); });
    next();
  });
}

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
// Manejador de errores: Express lo reconoce por tener cuatro parámetros
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => { // eslint-disable-line @typescript-eslint/no-unused-vars
  if (err instanceof ApiError) return void res.status(err.status).json({ code: err.code, message: err.message, ...err.extra });
  if ((err as { type?: string } | null)?.type === 'entity.parse.failed') return void res.status(400).json({ code: 'BAD_JSON', message: 'JSON inválido.' });
  log.error('Error no controlado en una petición', err);
  res.status(500).json({ code: 'INTERNAL', message: 'Error interno del servidor.' });
});

async function main() {
  const { port } = config;
  for (let i = 0; ; i++) {
    try { await migrate(); break; } catch (e) { if (i >= 30) throw e; log.info('Esperando a PostgreSQL…'); await new Promise((r) => setTimeout(r, 1000)); }
  }
  if (config.seedDemo && !(await q.get(`SELECT 1 FROM establishment`))) await seed('base');
  startScheduler();
  if (config.mail.embeddedWorker) startMailWorker();
  const server = app.listen(port, () => log.info(`GlamTime API en http://localhost:${port}${config.testMode ? ' (TEST_MODE)' : ''}`));
  const stop = () => { stopMailWorker(); server.close(() => pool.end().finally(() => process.exit(0))); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
if (require.main === module) main().catch((e) => { log.error('No se pudo iniciar el servidor', e); process.exit(1); });
