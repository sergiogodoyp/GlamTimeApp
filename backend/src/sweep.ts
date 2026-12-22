// Tareas programadas (HU-018, RN-02, RNF-04). Se ejecutan con el reloj inyectable: cada petición
// dispara un barrido (barato) y, además, un temporizador real cada 30 s en producción (máximo 1 min, HU-018 CA-04).
import { M, MIN, clock, limaMs } from './core';
import { q, tx, hist, exclusive } from './db';
import { ADMIN_IDLE_MS, CLIENT_IDLE_MS, revokeSessions } from './auth';
import { bookingInfo, sendMail, toClient } from './notify';
import { log } from './logger';

/** Lectura barata (sin transacción): ¿hay algo que barrer? Evita abrir una transacción con bloqueo en cada petición. */
async function sweepDue(now: number): Promise<boolean> {
  const [sessions, holds, pending, mods] = await Promise.all([
    q.all(`SELECT u.role, s.last_activity FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.revoked=0`),
    q.get(`SELECT 1 AS x FROM holds WHERE expires_at<=? AND notified=0 LIMIT 1`, now),
    q.all(`SELECT date, start_min FROM bookings WHERE status='PENDING'`),
    q.all(`SELECT m.new_date, m.new_start, b.date AS odate, b.start_min AS ostart FROM modifications m JOIN bookings b ON b.id=m.booking_id WHERE m.status='PENDING'`),
  ]);
  return sessions.some((s) => now - s.last_activity > (s.role === 'CLIENT' ? CLIENT_IDLE_MS : ADMIN_IDLE_MS))
    || !!holds
    || pending.some((b) => limaMs(b.date, b.start_min) - now < 30 * MIN)
    || mods.some((m) => now > limaMs(m.new_date, m.new_start) - 30 * MIN || now >= limaMs(m.odate, m.ostart));
}

export async function sweep() {
  const now = clock.now();
  if (!(await sweepDue(now))) return;
  await tx(async () => {
    // 1) Sesiones inactivas -> se invalidan y liberan el bloqueo temporal (HU-010 CA-10)
    for (const s of await q.all(
      `SELECT s.token, s.user_id, u.role, s.last_activity FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.revoked=0`)) {
      const limit = s.role === 'CLIENT' ? CLIENT_IDLE_MS : ADMIN_IDLE_MS;
      if (now - s.last_activity > limit) await revokeSessions(s.user_id, 'expired');
    }
    // 2) Bloqueos vencidos -> el cupo ya no cuenta; se avisa por correo una sola vez (HU-010 CA-07)
    for (const h of await q.all(`SELECT h.*, u.email FROM holds h JOIN users u ON u.id=h.user_id WHERE h.expires_at<=? AND h.notified=0`, now)) {
      await q.run(`UPDATE holds SET notified=1 WHERE id=?`, h.id);
      await sendMail(h.email, 'GlamTime: tu horario reservado temporalmente venció',
        'El bloqueo de 10 minutos de tu selección venció y el cupo fue liberado. Vuelve a seleccionar el horario o envía tu solicitud si sigue libre.', 'hold_expired');
    }
    // 3) Solicitudes no revisadas: faltan menos de 30 min para el inicio (con exactamente 30 aún se aprueba)
    for (const b of await q.all(`SELECT * FROM bookings WHERE status='PENDING'`)) {
      if (limaMs(b.date, b.start_min) - now < 30 * MIN) {
        await q.run(`UPDATE bookings SET status='REJECTED', reason=?, updated_at=? WHERE id=?`, M.M07, now, b.id);
        await hist('booking', b.id, null, 'PENDING', 'REJECTED', M.M07);
        await toClient(await bookingInfo(b.id), 'booking_rejected', 'Solicitud rechazada', { app: true, mail: true }, `Motivo: ${M.M07}`);
      }
    }
    // 4) Modificaciones sin revisar: min(30 min antes del nuevo inicio, hora de inicio original) (P-13)
    for (const m of await q.all(`SELECT m.*, b.date AS odate, b.start_min AS ostart FROM modifications m JOIN bookings b ON b.id=m.booking_id WHERE m.status='PENDING'`)) {
      if (now > limaMs(m.new_date, m.new_start) - 30 * MIN || now >= limaMs(m.odate, m.ostart)) {
        await q.run(`UPDATE modifications SET status='EXPIRED', reason=? WHERE id=?`, M.M07, m.id);
        await hist('booking', m.booking_id, null, 'Modificación pendiente', 'Modificación vencida', M.M07);
        await toClient(await bookingInfo(m.booking_id), 'modification_rejected', 'Modificación rechazada', { app: true, mail: true }, `Motivo: ${M.M07}`);
      }
    }
    // 5) Invitaciones vencidas conservan su estado Pendiente; el enlace se rechaza al usarlo
    // 6) Reservas que dejaron de poder atenderse por el paso del tiempo no se recalculan aquí (solo por cambios de configuración)
  });
}

export function startScheduler() {
  setInterval(async () => {
    try { await exclusive(() => sweep()); } catch (e) { log.error('Falló el barrido programado', e); }
  }, 30_000).unref();
}
