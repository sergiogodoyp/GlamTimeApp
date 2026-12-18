import { ApiError, M, MIN, addDays, bad, clock, conflict, hhmm, isDate, limaMs, normName } from './core';
import { q, hist } from './db';
import {
  HOLD_MS, MAX_DAY_MIN, MIN_LEAD_MIN, accountMinutes, centerDay, crossingBooking, feasible, loadDay, todayLima, engineState,
} from './engine';
import { bookingInfo, describe, notifyApp, sendMail, toClient, activeAdmins } from './notify';

export interface SelParams {
  user: { id: number; name: string; verified: boolean };
  serviceId: number; date: string; start: number; end: number;
  benNorm: string; mode: 'hold' | 'submit' | 'modify';
  excludeBookingId?: number; keepDuration?: number; allowInactive?: boolean;
}

/** Valida una selección/solicitud con las reglas RN-04 a RN-18. Lanza ApiError con el mensaje exacto del Anexo B. */
export async function validateSelection(p: SelParams) {
  if (!p.user.verified) throw new ApiError(403, 'EMAIL_NOT_VERIFIED', 'Verifica tu correo para reservar.');
  const service = await q.get(`SELECT * FROM services WHERE id=?`, p.serviceId);
  if (!service || (!service.active && !p.allowInactive)) throw bad('SERVICE_INACTIVE', 'El servicio no está disponible.');
  if (!isDate(p.date)) throw bad('INVALID_DATE', 'Fecha inválida.');
  if (!Number.isInteger(p.start) || !Number.isInteger(p.end) || p.start % 30 || p.end % 30 || p.end <= p.start || p.start < 0 || p.end > 1440)
    throw bad('INVALID_RANGE', 'El rango debe usar intervalos de 30 minutos.');
  const now = clock.now();
  const today = todayLima();
  if (p.date < today) throw bad('PAST_DATE', 'No se puede reservar en fechas pasadas.');
  if (p.date > addDays(today, 60)) throw bad('TOO_FAR', M.M15);
  const day = await centerDay(p.date);
  if (day.state === 'blocked') throw bad('DATE_BLOCKED', 'La fecha no está disponible.');
  for (let k = p.start / 30; k < p.end / 30; k++)
    if (!day.mask[k]) throw bad('OUTSIDE_HOURS', 'El horario está fuera de la atención del centro.');
  if (limaMs(p.date, p.start) - now < MIN_LEAD_MIN * MIN) throw bad('TOO_SOON', M.M06);

  const len = p.end - p.start;
  const minNeeded = p.keepDuration ? Math.min(service.min_duration, p.keepDuration) : service.min_duration;
  if (p.mode !== 'hold' && len < minNeeded) throw bad('BELOW_MIN', M.M09(minNeeded), { min: minNeeded });
  if (await accountMinutes(p.user.id, p.serviceId, p.date, p.excludeBookingId) + len > MAX_DAY_MIN) throw bad('OVER_CAP', M.M12);
  const cross = await crossingBooking(p.user.id, p.benNorm, p.date, p.start, p.end, p.excludeBookingId);
  if (cross)
    throw bad('CROSS', M.M13, {
      booking: { code: cross.code, service: cross.service, date: cross.date, start: cross.start_min, end: cross.end_min },
    });
  if (p.mode === 'submit') {
    const pend = (await q.get(`SELECT COUNT(*) AS c FROM bookings WHERE user_id=? AND status='PENDING'`, p.user.id))!.c;
    if (pend >= 5) throw bad('TOO_MANY_PENDING', M.M14);
  }
  const ctx = await loadDay(p.date, { excludeBookingId: p.excludeBookingId, excludeHoldUserId: p.user.id });
  for (let k = p.start / 30; k < p.end / 30; k++)
    if (ctx.cap[k] - ctx.used[k] < 1) throw conflict('SLOT_TAKEN', M.M05);
  const f = feasible(ctx, [{ s: p.start / 30, e: p.end / 30 }]);
  if (!f.ok) throw conflict('NO_SPECIALIST', M.M10, { timeout: f.timeout });
  return service;
}

// ---------- "Requiere atención" (RN-17) ----------
export interface Affected { id: number; code: string; date: string; start: number; end: number; clientName: string }

/** Recalcula el indicador en todas las citas activas futuras. Devuelve las que cambian. */
export async function computeAttention(): Promise<{ set: number[]; cleared: number[] }> {
  const rows = await q.all(`SELECT * FROM bookings WHERE status IN ('PENDING','CONFIRMED') AND date>=?`, todayLima());
  const flagged = new Set<number>();
  const dates = [...new Set(rows.map((r) => r.date))];
  for (const date of dates) {
    const ctx = await loadDay(date);
    const mine = rows.filter((r) => r.date === date);
    for (const b of mine) {
      const s = b.start_min / 30, e = b.end_min / 30;
      const okCover = (sp: { mask: boolean[] }) => { for (let k = s; k < e; k++) if (!sp.mask[k]) return false; return true; };
      if (b.status === 'CONFIRMED' && b.specialist_id) {
        const sp = ctx.specs.find((x) => x.id === b.specialist_id);
        if (!sp || !okCover(sp)) flagged.add(b.id);
      } else if (!ctx.specs.some(okCover)) flagged.add(b.id);
    }
    // más reservas que capacidad en algún intervalo
    for (let k = 0; k < 48; k++) {
      if (ctx.used[k] - ctx.holdUsed[k] > ctx.cap[k])
        for (const b of mine) if (b.start_min / 30 <= k && k < b.end_min / 30) flagged.add(b.id);
    }
  }
  const set: number[] = [], cleared: number[] = [];
  for (const r of rows) {
    const should = flagged.has(r.id);
    if (should && !r.needs_attention) set.push(r.id);
    if (!should && r.needs_attention) cleared.push(r.id);
  }
  return { set, cleared };
}

export async function applyAttention(r: { set: number[]; cleared: number[] }, notify = true) {
  for (const id of r.set) {
    await q.run(`UPDATE bookings SET needs_attention=1, updated_at=? WHERE id=?`, clock.now(), id);
    await hist('booking', id, null, null, 'Requiere atención', 'Un cambio de configuración impide atender la cita');
    if (!notify) continue;
    const b = await bookingInfo(id);
    const text = describe(b, 'Esta cita requiere atención por un cambio en la configuración del centro.');
    await sendMail(b.clientEmail, 'GlamTime: Tu cita requiere atención', text, 'needs_attention');
    for (const a of await activeAdmins()) await sendMail(a.email, `GlamTime: Cita ${b.code} requiere atención`, text, 'needs_attention');
  }
  for (const id of r.cleared) {
    await q.run(`UPDATE bookings SET needs_attention=0, updated_at=? WHERE id=?`, clock.now(), id);
    await hist('booking', id, null, 'Requiere atención', null, 'Conflicto resuelto');
    if (notify) {
      const b = await bookingInfo(id);
      await notifyApp(b.userId, 'attention_resolved', 'Tu cita ya no requiere atención', describe(b), id);
    }
  }
}

/** Reevalúa el indicador tras una acción del administrador (quita "Requiere atención" resuelto y avisa al cliente). */
export async function syncAttention() {
  await applyAttention(await computeAttention());
}

export async function listAffected(ids: number[]): Promise<Affected[]> {
  if (!ids.length) return [];
  return await q.all(
    `SELECT b.id,b.code,b.date,b.start_min AS start,b.end_min AS "end",u.name AS "clientName" FROM bookings b JOIN users u ON u.id=b.user_id WHERE b.id IN (${ids.map(() => '?').join(',')})`,
    ...ids);
}

/**
 * Aplica un cambio de configuración. Si deja citas sin poder atenderse y no hay `confirm`, revierte y devuelve la lista (HU-006 CA-05).
 */
export async function withConfigChange<T>(confirm: boolean, change: () => T | Promise<T>): Promise<T> {
  const result = await change(); // debe terminar antes de recalcular (antes se dejaba sin esperar y dependía del orden de las consultas)
  const att = await computeAttention();
  if (att.set.length && !confirm)
    throw new ApiError(409, 'AFFECTED_BOOKINGS', 'El cambio afecta reservas activas.', { affected: await listAffected(att.set) });
  await applyAttention(att);
  return result;
}

export { hhmm, normName, HOLD_MS, engineState, toClient };
