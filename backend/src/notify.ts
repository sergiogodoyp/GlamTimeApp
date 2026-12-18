import { clock, fmtDateEs, hhmm } from './core';
import nodemailer from 'nodemailer';
import { afterCommit, q } from './db';

const SMTP_HOST = process.env.SMTP_HOST;
const MAIL_FROM = process.env.MAIL_FROM ?? 'GlamTime <no-reply@glamtime.local>';
const transport = SMTP_HOST && process.env.TEST_MODE !== '1'
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === '1',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
    })
  : null;
if (!transport && process.env.TEST_MODE !== '1') console.warn('[mail] SMTP_HOST no configurado: los correos solo se guardan en la tabla outbox y NO se envían.');

export const mailState = { down: false };
export const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';
const MAX_RETRIES = 3; // RNF-06

/**
 * Registra el correo en la tabla outbox y lo envía con reintentos (RNF-06). El fallo nunca revierte el cambio de estado.
 * Con SMTP real el envío se hace en segundo plano, después de confirmar la transacción: la petición del cliente no espera
 * al servidor de correo (que puede tardar o agotar el tiempo) ni retiene el turno de las demás peticiones.
 * Sin SMTP (o en TEST_MODE) solo se guarda en la tabla y el resultado queda listo al terminar la llamada.
 */
export async function sendMail(to: string, subject: string, body: string, kind: string, link?: string) {
  const id = Number(
    (await q.run(
      `INSERT INTO outbox(to_email,subject,body,kind,link,status,attempts,created_at) VALUES (?,?,?,?,?,'PENDING',0,?)`,
      to, subject, body, kind, link ?? null, clock.now(),
    )).lastInsertRowid,
  );
  if (!transport) return deliver(id, to, subject, body);
  afterCommit(() => { void deliver(id, to, subject, body).catch((e) => console.error('[mail] entrega', e)); });
}

async function deliver(id: number, to: string, subject: string, body: string) {
  // Con mailState.down se simula una caída del servidor de correo.
  let lastError = 'Servidor de correo no disponible';
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    if (!mailState.down) {
      try {
        if (transport) await transport.sendMail({ from: MAIL_FROM, to, subject, text: body });
        await q.run(`UPDATE outbox SET status='SENT', attempts=? WHERE id=?`, attempt, id);
        return;
      } catch (e: any) {
        lastError = String(e?.message ?? e).slice(0, 300);
        console.error(`[mail] intento ${attempt} a ${to} falló: ${lastError}`);
      }
    }
    await q.run(`UPDATE outbox SET attempts=?, error=? WHERE id=?`, attempt, lastError, id);
  }
  await q.run(`UPDATE outbox SET status='FAILED' WHERE id=?`, id);
}

export async function notifyApp(userId: number, type: string, title: string, body: string, bookingId?: number | null) {
  await q.run(`INSERT INTO notifications(user_id,at,type,title,body,booking_id) VALUES (?,?,?,?,?,?)`, userId, clock.now(), type, title, body, bookingId ?? null);
}

export async function activeAdmins(): Promise<{ id: number; email: string; name: string }[]> {
  return await q.all(`SELECT id,email,name FROM users WHERE role IN ('OWNER','ADMIN') AND active=1`);
}

export const STATUS_ES: Record<string, string> = {
  PENDING: 'Pendiente de aprobación',
  CONFIRMED: 'Confirmada',
  REJECTED: 'Rechazada',
  CANCELLED: 'Cancelada',
  ATTENDED: 'Atendida',
  NO_SHOW: 'No asistió',
};

export interface BookingInfo {
  id: number; code: string; service: string; date: string; start_min: number; end_min: number; status: string;
  userId: number; clientEmail: string; clientName: string; beneficiary: string;
}
export async function bookingInfo(id: number): Promise<BookingInfo> {
  const r = (await q.get(
    `SELECT b.*, s.name AS service, u.email AS cemail, u.name AS cname
       FROM bookings b JOIN services s ON s.id=b.service_id JOIN users u ON u.id=b.user_id WHERE b.id=?`, id))!;
  return {
    id: r.id, code: r.code, service: r.service, date: r.date, start_min: r.start_min, end_min: r.end_min, status: r.status,
    userId: r.user_id, clientEmail: r.cemail, clientName: r.cname, beneficiary: r.is_self ? r.cname : r.beneficiary_name,
  };
}
export function describe(b: BookingInfo, extra?: string): string {
  return [
    `Código: ${b.code}`, `Servicio: ${b.service}`, `Fecha: ${fmtDateEs(b.date)}`,
    `Hora: ${hhmm(b.start_min)}–${hhmm(b.end_min)}`, `Estado: ${STATUS_ES[b.status] ?? b.status}`, extra ?? '',
  ].filter(Boolean).join('\n');
}

/** Aviso al cliente por app y/o correo. */
export async function toClient(b: BookingInfo, type: string, title: string, channels: { app?: boolean; mail?: boolean }, extra?: string) {
  const text = describe(b, extra);
  if (channels.app) await notifyApp(b.userId, type, title, text, b.id);
  if (channels.mail) await sendMail(b.clientEmail, `GlamTime: ${title}`, text, type);
}
/** Aviso a todos los administradores activos (incluido el Owner). */
export async function toAdmins(b: BookingInfo, type: string, title: string, channels: { app?: boolean; mail?: boolean }, extra?: string) {
  const text = describe(b, extra);
  for (const a of await activeAdmins()) {
    if (channels.app) await notifyApp(a.id, type, title, text, b.id);
    if (channels.mail) await sendMail(a.email, `GlamTime: ${title}`, text, type);
  }
}
