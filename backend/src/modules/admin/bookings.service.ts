// Reglas de la gestión de reservas por el administrador: asignación de especialistas, aprobación, rechazo, reasignación,
// cancelación, asistencia y revisión de modificaciones.
import { M, MIN, afilter, afind, amap, bad, clock, conflict, hhmm, isDate, limaMs, notFound } from '../../core';
import { hist, tx } from '../../db';
import type { AuthUser } from '../../auth';
import { DayCtx, feasible, loadDay, todayLima } from '../../engine';
import { bookingInfo, toClient } from '../../notify';
import { syncAttention } from '../../rules';
import { bookingView } from '../../views';
import type { BookingRow } from '../../types';
import { cancelPendingModification } from '../client/client.service';
import { BookingFilters, bookingsRepo } from './bookings.repository';

type Body = Record<string, unknown>;
const asBody = (b: unknown): Body => (b && typeof b === 'object' ? (b as Body) : {});
const reasonOf = (b: unknown) => {
  const r = asBody(b).reason;
  return typeof r === 'string' ? r.trim() : '';
};

async function bookingRow(ref: string): Promise<BookingRow> {
  const b = /^\d+$/.test(ref) ? await bookingsRepo.findById(Number(ref)) : await bookingsRepo.findByCode(ref);
  if (!b) throw notFound('Reserva no encontrada.');
  return b;
}

// ---------- Especialistas elegibles y asignación ----------
async function eligibleFor(ctx: DayCtx, date: string, s: number, e: number, excludeBookingId: number) {
  return afilter(ctx.specs, async (sp) => {
    for (let k = s; k < e; k++) if (!sp.mask[k]) return false;
    return !(await bookingsRepo.hasConfirmedClash(sp.id, date, s * 30, e * 30, excludeBookingId));
  });
}
/** ¿Dejaría la elección sin asignación factible a otra solicitud pendiente? (RN-03, D-19) */
async function breaksOthers(date: string, s: number, e: number, specId: number, excludeBookingId: number): Promise<boolean> {
  const ctx = await loadDay(date, { excludeBookingId });
  return !feasible(ctx, [{ s, e, fixed: specId }]).ok;
}
interface Reassign {
  bookingId: number; code: string; start: number; end: number; from: { id: number | null; name: string }; to: { id: number; name: string }; specialistForNew: { id: number; name: string };
}
/** Sugiere qué cita confirmada mover para liberar un especialista en todo el rango (HU-013 CA-04). */
async function suggestReassign(date: string, s: number, e: number, bookingId: number): Promise<Reassign | null> {
  const ctx = await loadDay(date, { excludeBookingId: bookingId });
  const confirmed = await bookingsRepo.confirmedOverlapping(date, s * 30, e * 30, bookingId);
  const found: Reassign[] = [];
  for (const c of confirmed) {
    for (const to of ctx.specs) {
      if (to.id === c.specialist_id) continue;
      const cs = c.start_min / 30, ce = c.end_min / 30;
      if (!to.mask.slice(cs, ce).every(Boolean)) continue;
      if (await bookingsRepo.hasConfirmedClash(to.id, date, c.start_min, c.end_min, c.id)) continue;
      // tras mover c a "to", ¿queda libre alguien para la nueva solicitud?
      const freed = await afind(ctx.specs, async (sp) => {
        if (!sp.mask.slice(s, e).every(Boolean)) return false;
        const clashes = await bookingsRepo.confirmedClashes(sp.id, date, s * 30, e * 30, bookingId);
        return clashes.every((x) => x.id === c.id) && !(sp.id === to.id && c.start_min < e * 30 && c.end_min > s * 30);
      });
      if (freed) found.push({ bookingId: c.id, code: c.code, start: c.start_min, end: c.end_min, from: { id: c.specialist_id, name: c.spname }, to: { id: to.id, name: to.name }, specialistForNew: { id: freed.id, name: freed.name } });
    }
  }
  found.sort((a, b) => a.to.id - b.to.id || b.start - a.start); // preferencia estable: especialista de menor id
  return found[0] ?? null;
}

async function checkChoice(date: string, st: number, en: number, bookingId: number, specialistId: unknown) {
  if (!Number.isInteger(specialistId)) throw bad('SPECIALIST_REQUIRED', 'Selecciona un especialista.');
  const ctx = await loadDay(date, { excludeBookingId: bookingId });
  const elig = await eligibleFor(ctx, date, st / 30, en / 30, bookingId);
  const chosen = elig.find((s) => s.id === specialistId);
  if (!chosen) {
    throw conflict('SPECIALIST_UNAVAILABLE', 'El especialista no está libre en todo el rango.', {
      reassignSuggestion: elig.length ? null : await suggestReassign(date, st / 30, en / 30, bookingId),
    });
  }
  if (await breaksOthers(date, st / 30, en / 30, chosen.id, bookingId)) {
    const alt = await afind(elig, async (s) => s.id !== chosen.id && !(await breaksOthers(date, st / 30, en / 30, s.id, bookingId)));
    throw conflict('BREAKS_OTHER', M.M18(alt?.name ?? 'ninguno disponible'), { suggested: alt ? { id: alt.id, name: alt.name } : null });
  }
  return chosen;
}

export const adminBookingsService = {
  // ----- Agenda y detalle (HU-012) -----
  async agenda(dateParam: unknown) {
    const date = String(dateParam ?? todayLima());
    if (!isDate(date)) throw bad('INVALID_DATE', 'Fecha inválida.');
    const ctx = await loadDay(date);
    const rows = await bookingsRepo.agendaRows(date);
    const intervals = [];
    for (let k = 0; k < 48; k++) {
      const here = rows.filter((r) => r.start_min <= k * 30 && r.end_min > k * 30);
      if (!ctx.center.mask[k] && !here.length) continue;
      const bookings = here.map((r) => ({ id: r.id, code: r.code, service: r.service, specialist: r.specialist, status: r.status, client: r.cname, needsAttention: !!r.needs_attention }));
      intervals.push({ start: k * 30, end: k * 30 + 30, capacity: ctx.cap[k], used: ctx.used[k], free: ctx.cap[k] - ctx.used[k], bookings });
    }
    return { date, dayState: ctx.center.state, specialists: ctx.specs.map((s) => ({ id: s.id, name: s.name })), intervals };
  },

  async list(filters: BookingFilters) {
    const rows = await bookingsRepo.search(filters);
    // Pendientes primero y por la cita más próxima (CA-03)
    rows.sort((a, b) => {
      const pa = a.status === 'PENDING' ? 0 : 1, pb = b.status === 'PENDING' ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return limaMs(a.date, a.start_min) - limaMs(b.date, b.start_min);
    });
    return amap(rows, (r) => bookingView(r.id, true));
  },
  async detail(ref: string) {
    return bookingView((await bookingRow(ref)).id, true);
  },

  async specialistsFor(ref: string, forModification: boolean) {
    const b = await bookingRow(ref);
    const mod = await bookingsRepo.pendingModification(b.id);
    const useMod = forModification && mod;
    const date = useMod ? mod.new_date : b.date, st = useMod ? mod.new_start : b.start_min, en = useMod ? mod.new_end : b.end_min;
    const ctx = await loadDay(date, { excludeBookingId: b.id });
    const elig = await eligibleFor(ctx, date, st / 30, en / 30, b.id);
    const out = await amap(elig, async (sp) => ({ id: sp.id, name: sp.name, inviable: await breaksOthers(date, st / 30, en / 30, sp.id, b.id) }));
    const sug = out.filter((x) => !x.inviable);
    return {
      specialists: out.map((x) => ({ ...x, suggested: !x.inviable && sug[0]?.id === x.id })),
      reassignSuggestion: elig.length ? null : await suggestReassign(date, st / 30, en / 30, b.id),
    };
  },

  // ----- Aprobación (HU-013) -----
  async approve(adm: AuthUser, ref: string, body: unknown) {
    const b0 = await bookingRow(ref);
    await tx(async () => {
      const b = (await bookingsRepo.findById(b0.id))!;
      if (b.status !== 'PENDING') throw conflict('NOT_PENDING', 'La solicitud ya no está pendiente.', { refresh: true });
      if (limaMs(b.date, b.start_min) - clock.now() < 30 * MIN) throw conflict('REVIEW_EXPIRED', 'Pasó el límite de revisión (30 minutos antes del inicio).', { refresh: true });
      const sp = await checkChoice(b.date, b.start_min, b.end_min, b.id, asBody(body).specialistId);
      await bookingsRepo.confirm(b.id, sp.id, clock.now());
      await hist('booking', b.id, adm, 'PENDING', 'CONFIRMED', null, { specialist: sp.name });
      await toClient(await bookingInfo(b.id), 'booking_confirmed', 'Solicitud confirmada', { app: true, mail: true }, `Especialista: ${sp.name}`);
      await syncAttention();
    });
    return { booking: await bookingView(b0.id, true) };
  },

  // ----- Rechazo (HU-014) -----
  async reject(adm: AuthUser, ref: string, body: unknown) {
    const b0 = await bookingRow(ref);
    await tx(async () => {
      const b = (await bookingsRepo.findById(b0.id))!;
      if (b.status !== 'PENDING') throw conflict('NOT_PENDING', 'Solo se rechazan solicitudes pendientes de aprobación.', { refresh: true });
      const reason = reasonOf(body);
      if (!reason) throw bad('REASON_REQUIRED', 'El motivo del rechazo es obligatorio.');
      await bookingsRepo.reject(b.id, reason, clock.now());
      await hist('booking', b.id, adm, 'PENDING', 'REJECTED', reason);
      await toClient(await bookingInfo(b.id), 'booking_rejected', 'Solicitud rechazada', { app: true, mail: true }, `Motivo: ${reason}`);
      await syncAttention();
    });
    return { booking: await bookingView(b0.id, true) };
  },

  // ----- Reasignación (HU-015) -----
  async reassign(adm: AuthUser, ref: string, body: unknown) {
    const b0 = await bookingRow(ref);
    await tx(async () => {
      const b = (await bookingsRepo.findById(b0.id))!;
      if (b.status !== 'CONFIRMED') throw conflict('NOT_CONFIRMED', 'Solo se reasignan citas confirmadas.');
      const sp = await checkChoice(b.date, b.start_min, b.end_min, b.id, asBody(body).specialistId);
      const prev = b.specialist_id ? await bookingsRepo.specialistName(b.specialist_id) : null;
      await bookingsRepo.reassign(b.id, sp.id, clock.now());
      await hist('booking', b.id, adm, prev, sp.name, 'Reasignación de especialista', { from: prev, to: sp.name });
      await toClient(await bookingInfo(b.id), 'specialist_changed', 'Cambio de especialista', { app: true, mail: true }, `Nuevo especialista: ${sp.name}`);
      await syncAttention();
    });
    return { booking: await bookingView(b0.id, true) };
  },

  // ----- Cancelación por el administrador (HU-016) -----
  async cancel(adm: AuthUser, ref: string, body: unknown) {
    const b0 = await bookingRow(ref);
    await tx(async () => {
      const b = (await bookingsRepo.findById(b0.id))!;
      if (b.status !== 'CONFIRMED') throw conflict('NOT_CONFIRMED', 'Solo se cancelan citas confirmadas.');
      const reason = reasonOf(body);
      if (!reason) throw bad('REASON_REQUIRED', 'El motivo es obligatorio.');
      if (asBody(body).confirm !== true) throw bad('CONFIRM_REQUIRED', 'Debes confirmar la cancelación.');
      await bookingsRepo.cancelByCenter(b.id, reason, clock.now());
      const hadMod = await cancelPendingModification(b.id, 'La cita fue cancelada por el centro');
      await hist('booking', b.id, adm, 'CONFIRMED', 'CANCELLED', reason, { by: 'Centro' });
      await toClient(await bookingInfo(b.id), 'cancelled_by_center', 'Cita cancelada por el centro', { app: true, mail: true },
        `Motivo: ${reason}${hadMod ? '\nTu solicitud de modificación también fue cancelada.' : ''}`);
      await syncAttention();
    });
    return { booking: await bookingView(b0.id, true) };
  },

  // ----- Asistencia (HU-017) -----
  async attendance(adm: AuthUser, ref: string, body: unknown) {
    const b0 = await bookingRow(ref);
    const result = asBody(body).result;
    if (result !== 'ATTENDED' && result !== 'NO_SHOW') throw bad('INVALID_RESULT', 'Indica Atendida o No asistió.');
    await tx(async () => {
      const b = (await bookingsRepo.findById(b0.id))!;
      if (b.status !== 'CONFIRMED') throw conflict('NOT_CONFIRMED', 'Solo se registra asistencia en citas confirmadas.');
      if (clock.now() < limaMs(b.date, b.start_min)) throw conflict('NOT_STARTED', 'Aún no llega la hora de inicio de la cita.');
      await bookingsRepo.setAttendance(b.id, result, clock.now());
      const hadMod = await cancelPendingModification(b.id, 'Se registró la asistencia de la cita');
      await hist('booking', b.id, adm, 'CONFIRMED', result, null, { modificationCancelled: hadMod });
      await syncAttention();
    });
    return { booking: await bookingView(b0.id, true) };
  },

  // ----- Modificaciones (HU-025) -----
  async approveModification(adm: AuthUser, ref: string, body: unknown) {
    const b0 = await bookingRow(ref);
    await tx(async () => {
      const b = (await bookingsRepo.findById(b0.id))!;
      const m = await bookingsRepo.pendingModification(b.id);
      if (!m || b.status !== 'CONFIRMED') throw conflict('NO_MOD', 'La modificación ya no está pendiente.', { refresh: true });
      const deadline = Math.min(limaMs(m.new_date, m.new_start) - 30 * MIN, limaMs(b.date, b.start_min));
      if (clock.now() > deadline) throw conflict('REVIEW_EXPIRED', 'Venció el plazo de revisión de la modificación.', { refresh: true });
      // Se vuelve a evaluar horario y bloqueos de fecha u hora
      const day = await loadDay(m.new_date, { excludeBookingId: b.id });
      if (day.center.state === 'blocked') throw conflict('DATE_BLOCKED', 'La fecha del nuevo horario ya no está disponible.', { refresh: true });
      for (let k = m.new_start / 30; k < m.new_end / 30; k++)
        if (!day.center.mask[k]) throw conflict('OUTSIDE_HOURS', 'El nuevo horario ya no está dentro de la atención del centro.', { refresh: true });
      const sp = await checkChoice(m.new_date, m.new_start, m.new_end, b.id, asBody(body).specialistId);
      await bookingsRepo.applyModification(b.id, m.new_date, m.new_start, m.new_end, sp.id, clock.now());
      await bookingsRepo.approveModification(m.id);
      await hist('booking', b.id, adm, `${b.date} ${hhmm(b.start_min)}–${hhmm(b.end_min)}`, `${m.new_date} ${hhmm(m.new_start)}–${hhmm(m.new_end)}`, 'Modificación aprobada', {
        before: { date: b.date, start: b.start_min, end: b.end_min }, after: { date: m.new_date, start: m.new_start, end: m.new_end }, specialist: sp.name,
      });
      await toClient(await bookingInfo(b.id), 'modification_approved', 'Modificación aprobada', { app: true, mail: true }, `Especialista: ${sp.name}`);
      await syncAttention();
    });
    return { booking: await bookingView(b0.id, true) };
  },
  async rejectModification(adm: AuthUser, ref: string, body: unknown) {
    const b0 = await bookingRow(ref);
    await tx(async () => {
      const m = await bookingsRepo.pendingModification(b0.id);
      if (!m) throw conflict('NO_MOD', 'La modificación ya no está pendiente.', { refresh: true });
      const reason = reasonOf(body);
      if (!reason) throw bad('REASON_REQUIRED', 'El motivo es obligatorio.');
      await bookingsRepo.rejectModification(m.id, reason);
      await hist('booking', b0.id, adm, 'Modificación pendiente', 'Modificación rechazada', reason, { requested: { date: m.new_date, start: m.new_start, end: m.new_end } });
      await toClient(await bookingInfo(b0.id), 'modification_rejected', 'Modificación rechazada', { app: true, mail: true }, `Motivo: ${reason}`);
    });
    return { booking: await bookingView(b0.id, true) };
  },
};
