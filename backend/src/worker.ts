// Proceso aparte para enviar correos: `npm run worker` (en producción `node dist/worker.js`).
// Úsalo con MAIL_WORKER=0 en la API para que la API no envíe correos y solo los encole.
import { pool } from './db';
import { log } from './logger';
import { migrate } from './migrate';
import { startMailWorker, stopMailWorker } from './mail-worker';
import { transport } from './mailer';

async function main() {
  if (!transport) throw new Error('SMTP_HOST no está configurado: no hay nada que enviar.');
  await migrate();
  startMailWorker();
  const stop = () => { stopMailWorker(); pool.end().finally(() => process.exit(0)); };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
main().catch((e) => { log.error('No se pudo iniciar el trabajador de correos', e); process.exit(1); });
