// Trabajador de envío de correos (RNF-06): toma los mensajes PENDING de la tabla outbox y los envía por SMTP.
// - Reclamo atómico con FOR UPDATE SKIP LOCKED: varias réplicas o procesos pueden correr el trabajador sin duplicar envíos.
// - Reintentos con espera creciente (30 s, 60 s…) hasta MAX_ATTEMPTS; luego queda FAILED con el motivo en `error`.
// - Si un proceso muere con un mensaje reclamado, se libera pasado CLAIM_TIMEOUT y se reintenta.
// Puede correr dentro de la API (por defecto) o aparte con `npm run worker` (y MAIL_WORKER=0 en la API).
import { clock } from './core';
import { q } from './db';
import { log } from './logger';
import { sendSmtp, transport } from './mailer';

export const MAX_ATTEMPTS = 3;
const POLL_MS = 5_000;
const BATCH = 5;
const CLAIM_TIMEOUT_MS = 2 * 60_000;

/** Texto del fallo: algunos errores de red (AggregateError) llegan sin mensaje, así que se usa el código o el nombre. */
export function describeError(e: unknown): string {
  if (e instanceof Error) {
    const code = (e as { code?: string }).code;
    return (e.message || code || e.name).slice(0, 300);
  }
  return String(e).slice(0, 300);
}

/** Espera antes del siguiente intento: 30 s tras el primer fallo, 60 s tras el segundo… */
export const backoffMs = (attempts: number) => 30_000 * attempts;

interface Claimed { id: number; to_email: string; subject: string; body: string; attempts: number }

async function claim(): Promise<Claimed[]> {
  const now = clock.now();
  await q.run(`UPDATE outbox SET status='PENDING', claimed_at=NULL WHERE status='SENDING' AND claimed_at < ?`, now - CLAIM_TIMEOUT_MS);
  return q.all<Claimed>(
    `UPDATE outbox SET status='SENDING', claimed_at=?
      WHERE id IN (SELECT id FROM outbox WHERE status='PENDING' AND next_attempt_at<=? ORDER BY id LIMIT ${BATCH} FOR UPDATE SKIP LOCKED)
      RETURNING id,to_email,subject,body,attempts`, now, now);
}

/** Procesa un lote; devuelve cuántos mensajes tomó (0 = no había nada). */
export async function processOutbox(): Promise<number> {
  if (!transport) return 0;
  const rows = await claim();
  for (const r of rows) {
    const attempt = r.attempts + 1;
    try {
      await sendSmtp(r.to_email, r.subject, r.body);
      await q.run(`UPDATE outbox SET status='SENT', attempts=?, error=NULL, claimed_at=NULL WHERE id=?`, attempt, r.id);
    } catch (e) {
      const motivo = describeError(e);
      log.warn('Falló un intento de envío de correo', { intento: attempt, destinatario: r.to_email, motivo });
      if (attempt >= MAX_ATTEMPTS) await q.run(`UPDATE outbox SET status='FAILED', attempts=?, error=?, claimed_at=NULL WHERE id=?`, attempt, motivo, r.id);
      else await q.run(`UPDATE outbox SET status='PENDING', attempts=?, error=?, claimed_at=NULL, next_attempt_at=? WHERE id=?`, attempt, motivo, clock.now() + backoffMs(attempt), r.id);
    }
  }
  return rows.length;
}

let timer: NodeJS.Timeout | null = null;
let running = false;
let again = false;

async function tick() {
  if (running) { again = true; return; } // ya hay un lote en curso: repite al terminar
  running = true;
  try {
    do { again = false; while ((await processOutbox()) === BATCH); } while (again);
  } catch (e) {
    log.error('Falló el trabajador de correos', e);
  } finally {
    running = false;
  }
}

/** Pide un ciclo inmediato (la API lo llama al confirmar un correo nuevo, para no esperar al siguiente sondeo). */
export function wakeMailWorker() {
  if (timer) setImmediate(() => void tick());
}

export function startMailWorker() {
  if (timer || !transport) return;
  timer = setInterval(() => void tick(), POLL_MS);
  timer.unref();
  void tick(); // correos que quedaron pendientes antes de arrancar
  log.info('Trabajador de correos iniciado', { sondeoMs: POLL_MS });
}

export function stopMailWorker() {
  if (timer) clearInterval(timer);
  timer = null;
}
