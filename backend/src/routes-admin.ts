import { Router } from 'express';
import {
  M, MIN, bad, clock, conflict, hhmm, isDate, limaMs, normEmail, notFound, parseJson, validEmail, validPersonName,
  validateSpans, Span,
  amap, afilter, afind,
} from './core';
import { q, tx, hist, nextSeq } from './db';
import { randomToken, requireAdmin, requireAuth, requireOwner, revokeSessions } from './auth';
import { DayCtx, feasible, loadDay, todayLima } from './engine';
import { BASE_URL, bookingInfo, sendMail, toClient } from './notify';
import { syncAttention, withConfigChange } from './rules';
import { bookingView } from './views';
import { cancelPendingModification } from './routes-client';

export const router = Router();
router.use(requireAuth, requireAdmin);

const reasonOf = (b: any) => (typeof b?.reason === 'string' ? b.reason.trim() : '');
const bookingRow = async (ref: string) => {
  const b = /^\d+$/.test(ref) ? await q.get(`SELECT * FROM bookings WHERE id=?`, Number(ref)) : await q.get(`SELECT * FROM bookings WHERE code=?`, ref);
  if (!b) throw notFound('Reserva no encontrada.');
  return b;
};

// ---------- Agenda y detalle (HU-012) ----------
router.get('/agenda', async (req, res) => {
  const date = String(req.query.date ?? todayLima());
  if (!isDate(date)) throw bad('INVALID_DATE', 'Fecha inválida.');
  const ctx = await loadDay(date);
  const rows = await q.all(
    `SELECT b.id,b.code,b.start_min,b.end_min,b.status,b.needs_attention,sv.name AS service,sp.name AS specialist,u.name AS cname
       FROM bookings b JOIN services sv ON sv.id=b.service_id JOIN users u ON u.id=b.user_id LEFT JOIN specialists sp ON sp.id=b.specialist_id
      WHERE b.date=? AND b.status IN ('PENDING','CONFIRMED','ATTENDED','NO_SHOW') ORDER BY b.start_min`, date);
  const intervals = [];
  for (let k = 0; k < 48; k++) {
    if (!ctx.center.mask[k] && !rows.some((r) => r.start_min <= k * 30 && r.end_min > k * 30)) continue;
    const bs = rows.filter((r) => r.start_min <= k * 30 && r.end_min > k * 30).map((r) => ({
      id: r.id, code: r.code, service: r.service, specialist: r.specialist, status: r.status, client: r.cname, needsAttention: !!r.needs_attention,
    }));
    intervals.push({ start: k * 30, end: k * 30 + 30, capacity: ctx.cap[k], used: ctx.used[k], free: ctx.cap[k] - ctx.used[k], bookings: bs });
  }
  res.json({ date, dayState: ctx.center.state, specialists: ctx.specs.map((s) => ({ id: s.id, name: s.name })), intervals });
});

router.get('/bookings', async (req, res) => {
  const w: string[] = [], p: unknown[] = [];
  const { date, status, serviceId, specialistId, attention, q: text } = req.query as Record<string, string | undefined>;
  if (date) { w.push('b.date=?'); p.push(date); }
  if (status) { w.push('b.status=?'); p.push(status); }
  if (serviceId) { w.push('b.service_id=?'); p.push(Number(serviceId)); }
  if (specialistId) { w.push('b.specialist_id=?'); p.push(Number(specialistId)); }
  if (attention === '1' || attention === 'true') w.push('b.needs_attention=1');
  if (text) { w.push('(b.code ILIKE ? OR u.name ILIKE ? OR u.email ILIKE ? OR b.beneficiary_name ILIKE ?)'); p.push(...Array(4).fill(`%${text}%`)); }
  const rows = await q.all(
    `SELECT b.id,b.status,b.date,b.start_min FROM bookings b JOIN users u ON u.id=b.user_id ${w.length ? 'WHERE ' + w.join(' AND ') : ''}`, ...p);
  // Pendientes primero y por la cita más próxima (CA-03)
  rows.sort((a, b) => {
    const pa = a.status === 'PENDING' ? 0 : 1, pb = b.status === 'PENDING' ? 0 : 1;
    if (pa !== pb) return pa - pb;
    return limaMs(a.date, a.start_min) - limaMs(b.date, b.start_min);
  });
  res.json(await amap(rows, (r) => bookingView(r.id, true)));
});
router.get('/bookings/:ref', async (req, res) => res.json(await bookingView((await bookingRow(req.params.ref)).id, true)));

// ---------- Especialistas elegibles y asignación ----------
async function eligibleFor(ctx: DayCtx, date: string, s: number, e: number, excludeBookingId: number) {
  return afilter(ctx.specs, async (sp) => {
    for (let k = s; k < e; k++) if (!sp.mask[k]) return false;
    const clash = await q.get(
      `SELECT 1 FROM bookings WHERE specialist_id=? AND date=? AND status='CONFIRMED' AND start_min<? AND end_min>? AND id<>?`,
      sp.id, date, e * 30, s * 30, excludeBookingId);
    return !clash;
  });
}
/** ¿Dejaría la elección sin asignación factible a otra solicitud pendiente? (RN-03, D-19) */
async function breaksOthers(date: string, s: number, e: number, specId: number, excludeBookingId: number): Promise<boolean> {
  const ctx = await loadDay(date, { excludeBookingId });
  return !feasible(ctx, [{ s, e, fixed: specId }]).ok;
}
/** Sugiere qué cita confirmada mover para liberar un especialista en todo el rango (HU-013 CA-04). */
async function suggestReassign(date: string, s: number, e: number, bookingId: number) {
  const ctx = await loadDay(date, { excludeBookingId: bookingId });
  const confirmed = await q.all(
    `SELECT b.*, sp.name AS spname FROM bookings b JOIN specialists sp ON sp.id=b.specialist_id
      WHERE b.date=? AND b.status='CONFIRMED' AND b.start_min<? AND b.end_min>? AND b.id<>?`, date, e * 30, s * 30, bookingId);
  const found: any[] = [];
  for (const c of confirmed) {
    for (const to of ctx.specs) {
      if (to.id === c.specialist_id) continue;
      const cs = c.start_min / 30, ce = c.end_min / 30;
      if (!to.mask.slice(cs, ce).every(Boolean)) continue;
      if (await q.get(`SELECT 1 FROM bookings WHERE specialist_id=? AND date=? AND status='CONFIRMED' AND start_min<? AND end_min>? AND id<>?`, to.id, date, c.end_min, c.start_min, c.id)) continue;
      // tras mover c a "to", ¿queda libre alguien para la nueva solicitud?
      const freed = await afind(ctx.specs, async (sp) => {
        if (!sp.mask.slice(s, e).every(Boolean)) return false;
        const clashes = await q.all(`SELECT id,start_min,end_min FROM bookings WHERE specialist_id=? AND date=? AND status='CONFIRMED' AND start_min<? AND end_min>? AND id<>?`, sp.id, date, e * 30, s * 30, bookingId);
        return clashes.every((x) => x.id === c.id) && !(sp.id === to.id && c.start_min < e * 30 && c.end_min > s * 30);
      });
      if (freed) found.push({ bookingId: c.id, code: c.code, start: c.start_min, end: c.end_min, from: { id: c.specialist_id, name: c.spname }, to: { id: to.id, name: to.name }, specialistForNew: { id: freed.id, name: freed.name } });
    }
  }
  found.sort((a, b) => a.to.id - b.to.id || b.start - a.start); // preferencia estable: especialista de menor id
  return found[0] ?? null;
}

router.get('/bookings/:ref/specialists', async (req, res) => {
  const b = await bookingRow(req.params.ref);
  const mod = await q.get(`SELECT * FROM modifications WHERE booking_id=? AND status='PENDING'`, b.id);
  const forMod = req.query.modification === '1' && mod;
  const date = forMod ? mod.new_date : b.date, st = forMod ? mod.new_start : b.start_min, en = forMod ? mod.new_end : b.end_min;
  const ctx = await loadDay(date, { excludeBookingId: b.id });
  const elig = await eligibleFor(ctx, date, st / 30, en / 30, b.id);
  const out = await amap(elig, async (sp) => {
    const inviable = await breaksOthers(date, st / 30, en / 30, sp.id, b.id);
    return { id: sp.id, name: sp.name, inviable };
  });
  const sug = out.filter((x) => !x.inviable);
  res.json({
    specialists: out.map((x) => ({ ...x, suggested: !x.inviable && sug[0]?.id === x.id })),
    reassignSuggestion: elig.length ? null : await suggestReassign(date, st / 30, en / 30, b.id),
  });
});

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

// ---------- Aprobación (HU-013) ----------
router.post('/bookings/:ref/approve', async (req, res) => {
  const adm = req.user!;
  const b0 = await bookingRow(req.params.ref);
  await tx(async () => {
    const b = (await q.get(`SELECT * FROM bookings WHERE id=?`, b0.id))!;
    if (b.status !== 'PENDING') throw conflict('NOT_PENDING', 'La solicitud ya no está pendiente.', { refresh: true });
    if (limaMs(b.date, b.start_min) - clock.now() < 30 * MIN) throw conflict('REVIEW_EXPIRED', 'Pasó el límite de revisión (30 minutos antes del inicio).', { refresh: true });
    const sp = await checkChoice(b.date, b.start_min, b.end_min, b.id, req.body?.specialistId);
    await q.run(`UPDATE bookings SET status='CONFIRMED', specialist_id=?, reason=NULL, updated_at=? WHERE id=?`, sp.id, clock.now(), b.id);
    await hist('booking', b.id, adm, 'PENDING', 'CONFIRMED', null, { specialist: sp.name });
    await toClient(await bookingInfo(b.id), 'booking_confirmed', 'Solicitud confirmada', { app: true, mail: true }, `Especialista: ${sp.name}`);
    await syncAttention();
  });
  res.json({ booking: await bookingView(b0.id, true) });
});

// ---------- Rechazo (HU-014) ----------
router.post('/bookings/:ref/reject', async (req, res) => {
  const adm = req.user!;
  const b0 = await bookingRow(req.params.ref);
  await tx(async () => {
    const b = (await q.get(`SELECT * FROM bookings WHERE id=?`, b0.id))!;
    if (b.status !== 'PENDING') throw conflict('NOT_PENDING', 'Solo se rechazan solicitudes pendientes de aprobación.', { refresh: true });
    const reason = reasonOf(req.body);
    if (!reason) throw bad('REASON_REQUIRED', 'El motivo del rechazo es obligatorio.');
    await q.run(`UPDATE bookings SET status='REJECTED', reason=?, updated_at=? WHERE id=?`, reason, clock.now(), b.id);
    await hist('booking', b.id, adm, 'PENDING', 'REJECTED', reason);
    await toClient(await bookingInfo(b.id), 'booking_rejected', 'Solicitud rechazada', { app: true, mail: true }, `Motivo: ${reason}`);
    await syncAttention();
  });
  res.json({ booking: await bookingView(b0.id, true) });
});

// ---------- Reasignación (HU-015) ----------
router.post('/bookings/:ref/reassign', async (req, res) => {
  const adm = req.user!;
  const b0 = await bookingRow(req.params.ref);
  await tx(async () => {
    const b = (await q.get(`SELECT * FROM bookings WHERE id=?`, b0.id))!;
    if (b.status !== 'CONFIRMED') throw conflict('NOT_CONFIRMED', 'Solo se reasignan citas confirmadas.');
    const sp = await checkChoice(b.date, b.start_min, b.end_min, b.id, req.body?.specialistId);
    const prev = b.specialist_id ? (await q.get(`SELECT name FROM specialists WHERE id=?`, b.specialist_id))?.name ?? null : null;
    await q.run(`UPDATE bookings SET specialist_id=?, updated_at=? WHERE id=?`, sp.id, clock.now(), b.id);
    await hist('booking', b.id, adm, prev, sp.name, 'Reasignación de especialista', { from: prev, to: sp.name });
    await toClient(await bookingInfo(b.id), 'specialist_changed', 'Cambio de especialista', { app: true, mail: true }, `Nuevo especialista: ${sp.name}`);
    await syncAttention();
  });
  res.json({ booking: await bookingView(b0.id, true) });
});

// ---------- Cancelación por el administrador (HU-016) ----------
router.post('/bookings/:ref/cancel', async (req, res) => {
  const adm = req.user!;
  const b0 = await bookingRow(req.params.ref);
  await tx(async () => {
    const b = (await q.get(`SELECT * FROM bookings WHERE id=?`, b0.id))!;
    if (b.status !== 'CONFIRMED') throw conflict('NOT_CONFIRMED', 'Solo se cancelan citas confirmadas.');
    const reason = reasonOf(req.body);
    if (!reason) throw bad('REASON_REQUIRED', 'El motivo es obligatorio.');
    if (req.body?.confirm !== true) throw bad('CONFIRM_REQUIRED', 'Debes confirmar la cancelación.');
    await q.run(`UPDATE bookings SET status='CANCELLED', cancelled_by='CENTER', reason=?, updated_at=? WHERE id=?`, reason, clock.now(), b.id);
    const hadMod = await cancelPendingModification(b.id, 'La cita fue cancelada por el centro');
    await hist('booking', b.id, adm, 'CONFIRMED', 'CANCELLED', reason, { by: 'Centro' });
    await toClient(await bookingInfo(b.id), 'cancelled_by_center', 'Cita cancelada por el centro', { app: true, mail: true },
      `Motivo: ${reason}${hadMod ? '\nTu solicitud de modificación también fue cancelada.' : ''}`);
    await syncAttention();
  });
  res.json({ booking: await bookingView(b0.id, true) });
});

// ---------- Asistencia (HU-017) ----------
router.post('/bookings/:ref/attendance', async (req, res) => {
  const adm = req.user!;
  const b0 = await bookingRow(req.params.ref);
  const result = req.body?.result;
  if (result !== 'ATTENDED' && result !== 'NO_SHOW') throw bad('INVALID_RESULT', 'Indica Atendida o No asistió.');
  await tx(async () => {
    const b = (await q.get(`SELECT * FROM bookings WHERE id=?`, b0.id))!;
    if (b.status !== 'CONFIRMED') throw conflict('NOT_CONFIRMED', 'Solo se registra asistencia en citas confirmadas.');
    if (clock.now() < limaMs(b.date, b.start_min)) throw conflict('NOT_STARTED', 'Aún no llega la hora de inicio de la cita.');
    await q.run(`UPDATE bookings SET status=?, updated_at=? WHERE id=?`, result, clock.now(), b.id);
    const hadMod = await cancelPendingModification(b.id, 'Se registró la asistencia de la cita');
    await hist('booking', b.id, adm, 'CONFIRMED', result, null, { modificationCancelled: hadMod });
    await syncAttention();
  });
  res.json({ booking: await bookingView(b0.id, true) });
});

// ---------- Modificaciones (HU-025) ----------
router.post('/bookings/:ref/modification/approve', async (req, res) => {
  const adm = req.user!;
  const b0 = await bookingRow(req.params.ref);
  await tx(async () => {
    const b = (await q.get(`SELECT * FROM bookings WHERE id=?`, b0.id))!;
    const m = await q.get(`SELECT * FROM modifications WHERE booking_id=? AND status='PENDING'`, b.id);
    if (!m || b.status !== 'CONFIRMED') throw conflict('NO_MOD', 'La modificación ya no está pendiente.', { refresh: true });
    const deadline = Math.min(limaMs(m.new_date, m.new_start) - 30 * MIN, limaMs(b.date, b.start_min));
    if (clock.now() > deadline) throw conflict('REVIEW_EXPIRED', 'Venció el plazo de revisión de la modificación.', { refresh: true });
    // Se vuelve a evaluar horario y bloqueos de fecha u hora
    const day = await loadDay(m.new_date, { excludeBookingId: b.id });
    if (day.center.state === 'blocked') throw conflict('DATE_BLOCKED', 'La fecha del nuevo horario ya no está disponible.', { refresh: true });
    for (let k = m.new_start / 30; k < m.new_end / 30; k++)
      if (!day.center.mask[k]) throw conflict('OUTSIDE_HOURS', 'El nuevo horario ya no está dentro de la atención del centro.', { refresh: true });
    const sp = await checkChoice(m.new_date, m.new_start, m.new_end, b.id, req.body?.specialistId);
    await q.run(`UPDATE bookings SET date=?, start_min=?, end_min=?, specialist_id=?, updated_at=? WHERE id=?`, m.new_date, m.new_start, m.new_end, sp.id, clock.now(), b.id);
    await q.run(`UPDATE modifications SET status='APPROVED' WHERE id=?`, m.id);
    await hist('booking', b.id, adm, `${b.date} ${hhmm(b.start_min)}–${hhmm(b.end_min)}`, `${m.new_date} ${hhmm(m.new_start)}–${hhmm(m.new_end)}`, 'Modificación aprobada', {
      before: { date: b.date, start: b.start_min, end: b.end_min }, after: { date: m.new_date, start: m.new_start, end: m.new_end }, specialist: sp.name,
    });
    await toClient(await bookingInfo(b.id), 'modification_approved', 'Modificación aprobada', { app: true, mail: true }, `Especialista: ${sp.name}`);
    await syncAttention();
  });
  res.json({ booking: await bookingView(b0.id, true) });
});
router.post('/bookings/:ref/modification/reject', async (req, res) => {
  const adm = req.user!;
  const b0 = await bookingRow(req.params.ref);
  await tx(async () => {
    const m = await q.get(`SELECT * FROM modifications WHERE booking_id=? AND status='PENDING'`, b0.id);
    if (!m) throw conflict('NO_MOD', 'La modificación ya no está pendiente.', { refresh: true });
    const reason = reasonOf(req.body);
    if (!reason) throw bad('REASON_REQUIRED', 'El motivo es obligatorio.');
    await q.run(`UPDATE modifications SET status='REJECTED', reason=? WHERE id=?`, reason, m.id);
    await hist('booking', b0.id, adm, 'Modificación pendiente', 'Modificación rechazada', reason, { requested: { date: m.new_date, start: m.new_start, end: m.new_end } });
    await toClient(await bookingInfo(b0.id), 'modification_rejected', 'Modificación rechazada', { app: true, mail: true }, `Motivo: ${reason}`);
  });
  res.json({ booking: await bookingView(b0.id, true) });
});

// ---------- Servicios (HU-004) ----------
function serviceFields(b: any, partial: boolean) {
  const f: Record<string, string> = {};
  const out: any = {};
  if (!partial || b.name !== undefined) {
    const name = typeof b.name === 'string' ? b.name.trim() : '';
    if (name.length < 2 || name.length > 80) f.name = 'El nombre es obligatorio (2 a 80 caracteres).'; else out.name = name;
  }
  if (!partial || b.minDuration !== undefined) {
    const d = Number(b.minDuration);
    if (!Number.isInteger(d) || d < 30 || d > 120 || d % 30 !== 0) f.minDuration = 'La duración mínima debe ser múltiplo de 30, entre 30 y 120 minutos.'; else out.minDuration = d;
  }
  if (b.description !== undefined) out.description = String(b.description).slice(0, 300);
  if (b.active !== undefined) out.active = b.active ? 1 : 0;
  if (Object.keys(f).length) throw bad('VALIDATION', 'Revisa los datos ingresados.', { fields: f });
  return out;
}
const svcView = (s: any) => ({ id: s.id, name: s.name, description: s.description, minDuration: s.min_duration, active: !!s.active });
router.get('/services', async (_req, res) => res.json((await q.all(`SELECT * FROM services ORDER BY name`)).map(svcView)));
router.post('/services', async (req, res) => {
  const o = serviceFields(req.body ?? {}, false);
  if (await q.get(`SELECT 1 FROM services WHERE LOWER(name)=LOWER(?)`, o.name)) throw bad('VALIDATION', 'Ya existe un servicio con ese nombre.', { fields: { name: 'Ya existe un servicio con ese nombre.' } });
  const id = Number((await q.run(`INSERT INTO services(name,description,min_duration,active) VALUES (?,?,?,?)`, o.name, o.description ?? '', o.minDuration, o.active ?? 1)).lastInsertRowid);
  res.status(201).json(svcView(await q.get(`SELECT * FROM services WHERE id=?`, id)));
});
router.put('/services/:id', async (req, res) => {
  const s = await q.get(`SELECT * FROM services WHERE id=?`, Number(req.params.id));
  if (!s) throw notFound();
  const o = serviceFields(req.body ?? {}, true);
  if (o.name && await q.get(`SELECT 1 FROM services WHERE LOWER(name)=LOWER(?) AND id<>?`, o.name, s.id)) throw bad('VALIDATION', 'Ya existe un servicio con ese nombre.', { fields: { name: 'Ya existe un servicio con ese nombre.' } });
  await q.run(`UPDATE services SET name=?, description=?, min_duration=?, active=? WHERE id=?`,
    o.name ?? s.name, o.description ?? s.description, o.minDuration ?? s.min_duration, o.active ?? s.active, s.id);
  res.json(svcView(await q.get(`SELECT * FROM services WHERE id=?`, s.id)));
});
router.delete('/services/:id', async (req, res) => {
  const s = await q.get(`SELECT * FROM services WHERE id=?`, Number(req.params.id));
  if (!s) throw notFound();
  if (await q.get(`SELECT 1 FROM bookings WHERE service_id=?`, s.id)) {
    await q.run(`UPDATE services SET active=0 WHERE id=?`, s.id); // S-02: se desactiva, no se elimina
    return void res.json({ deleted: false, deactivated: true, service: svcView(await q.get(`SELECT * FROM services WHERE id=?`, s.id)) });
  }
  await q.run(`DELETE FROM services WHERE id=?`, s.id);
  res.json({ deleted: true });
});

// ---------- Horarios, fechas especiales y bloqueos (HU-006, HU-007) ----------
const confirmed = (b: any) => b?.confirm === true;
router.get('/hours', async (_req, res) => {
  const weekly = await amap([0, 1, 2, 3, 4, 5, 6], async (d) => {
    const w = await q.get(`SELECT * FROM weekly_hours WHERE dow=?`, d);
    return { dow: d, open: !!w?.open, spans: parseJson<Span[]>(w?.spans, []) };
  });
  res.json({
    weekly,
    special: (await q.all(`SELECT * FROM special_dates ORDER BY date`)).map((s: any) => ({ id: s.id, date: s.date, spans: parseJson(s.spans, []), seq: s.seq })),
    blocks: (await q.all(`SELECT * FROM blocks ORDER BY date_from`)).map((b: any) => ({ id: b.id, dateFrom: b.date_from, dateTo: b.date_to, startMin: b.start_min, endMin: b.end_min, reason: b.reason, seq: b.seq })),
  });
});
router.put('/hours/weekly', async (req, res) => {
  const days = req.body?.days;
  if (!Array.isArray(days)) throw bad('VALIDATION', 'Datos inválidos.');
  const parsed = days.map((d: any) => ({ dow: Number(d.dow), open: !!d.open, spans: d.open ? validateSpans(d.spans) : [] }));
  for (const d of parsed) if (!(d.dow >= 0 && d.dow <= 6)) throw bad('VALIDATION', 'Día inválido.');
  for (const d of parsed) if (d.open && !d.spans.length) throw bad('INVALID_SPANS', 'Un día abierto necesita al menos un tramo.');
  await tx(async () => await withConfigChange(confirmed(req.body), async () => {
    for (const d of parsed) await q.run(`INSERT INTO weekly_hours(dow,open,spans) VALUES (?,?,?) ON CONFLICT(dow) DO UPDATE SET open=excluded.open, spans=excluded.spans`, d.dow, d.open ? 1 : 0, JSON.stringify(d.spans));
  }));
  res.json({ ok: true });
});
router.post('/special-dates', async (req, res) => {
  const date = req.body?.date;
  if (!isDate(date)) throw bad('INVALID_DATE', 'Fecha inválida.');
  const spans = validateSpans(req.body?.spans);
  if (!spans.length) throw bad('INVALID_SPANS', 'Define al menos un tramo.');
  const hasBlock = await q.get(`SELECT 1 FROM blocks WHERE date_from<=? AND date_to>=? AND start_min IS NULL`, date, date);
  if (hasBlock && req.body?.acknowledgeConflict !== true)
    throw conflict('CONFLICT_WARNING', 'La fecha ya tiene un bloqueo. Al guardar el horario especial regirá el último cambio registrado.');
  const id = await tx(async () => await withConfigChange(confirmed(req.body), async () => {
    await q.run(`DELETE FROM special_dates WHERE date=?`, date);
    return Number((await q.run(`INSERT INTO special_dates(date,spans,seq) VALUES (?,?,?)`, date, JSON.stringify(spans), await nextSeq())).lastInsertRowid);
  }));
  res.status(201).json({ id });
});
router.delete('/special-dates/:id', async (req, res) => {
  await tx(async () => await withConfigChange(confirmed(req.body) || true, async () => await q.run(`DELETE FROM special_dates WHERE id=?`, Number(req.params.id))));
  res.json({ ok: true });
});
router.post('/blocks', async (req, res) => {
  const b = req.body ?? {};
  const from = b.dateFrom, to = b.dateTo ?? b.dateFrom;
  if (!isDate(from) || !isDate(to) || to < from) throw bad('INVALID_DATE', 'Fechas inválidas.');
  let sm: number | null = null, em: number | null = null;
  if (b.startMin != null || b.endMin != null) {
    sm = Number(b.startMin); em = Number(b.endMin);
    if (!Number.isInteger(sm) || !Number.isInteger(em) || sm % 30 || em % 30 || em <= sm || sm < 0 || em > 1440) throw bad('INVALID_SPANS', 'El rango de horas no es válido.');
    if (to !== from) throw bad('INVALID_DATE', 'El bloqueo parcial aplica a una sola fecha.');
  }
  if (sm === null) {
    const sp = await q.get(`SELECT 1 FROM special_dates WHERE date>=? AND date<=?`, from, to);
    if (sp && b.acknowledgeConflict !== true)
      throw conflict('CONFLICT_WARNING', 'Alguna fecha tiene horario especial. Al guardar el bloqueo regirá el último cambio registrado.');
  }
  const id = await tx(async () => await withConfigChange(confirmed(b), async () =>
    Number((await q.run(`INSERT INTO blocks(date_from,date_to,start_min,end_min,reason,seq) VALUES (?,?,?,?,?,?)`, from, to, sm, em, b.reason ? String(b.reason).slice(0, 200) : null, await nextSeq())).lastInsertRowid)));
  res.status(201).json({ id });
});
router.delete('/blocks/:id', async (req, res) => {
  await tx(async () => await withConfigChange(true, async () => await q.run(`DELETE FROM blocks WHERE id=?`, Number(req.params.id))));
  res.json({ ok: true });
});

// ---------- Especialistas, jornadas y ausencias (HU-005) ----------
function parseSchedule(s: any): string | null {
  if (s == null) return null;
  const out: Record<string, Span[]> = {};
  for (let d = 0; d <= 6; d++) if (s[d] !== undefined || s[String(d)] !== undefined) out[String(d)] = validateSpans(s[d] ?? s[String(d)]);
  return JSON.stringify(out);
}
const specView = async (s: any) => ({
  id: s.id, name: s.name, active: !!s.active, schedule: s.schedule ? parseJson(s.schedule, null) : null,
  absences: await q.all(`SELECT id,date,start_min AS "startMin",end_min AS "endMin",reason FROM absences WHERE specialist_id=? ORDER BY date`, s.id),
});
router.get('/specialists', async (_req, res) => res.json(await amap(await q.all(`SELECT * FROM specialists ORDER BY id`), specView)));
router.post('/specialists', async (req, res) => {
  const name = validPersonName(req.body?.name);
  if (!name) throw bad('VALIDATION', 'El nombre es obligatorio.', { fields: { name: 'El nombre es obligatorio.' } });
  const sch = parseSchedule(req.body?.schedule);
  const id = await tx(async () => await withConfigChange(confirmed(req.body), async () =>
    Number((await q.run(`INSERT INTO specialists(name,active,schedule) VALUES (?,1,?)`, name, sch)).lastInsertRowid)));
  res.status(201).json(await specView(await q.get(`SELECT * FROM specialists WHERE id=?`, id)));
});
router.put('/specialists/:id', async (req, res) => {
  const s = await q.get(`SELECT * FROM specialists WHERE id=?`, Number(req.params.id));
  if (!s) throw notFound();
  const b = req.body ?? {};
  const name = b.name !== undefined ? validPersonName(b.name) : s.name;
  if (!name) throw bad('VALIDATION', 'El nombre es obligatorio.', { fields: { name: 'El nombre es obligatorio.' } });
  const sch = b.schedule !== undefined ? parseSchedule(b.schedule) : s.schedule;
  const active = b.active !== undefined ? (b.active ? 1 : 0) : s.active;
  await tx(async () => await withConfigChange(confirmed(b), async () => await q.run(`UPDATE specialists SET name=?, active=?, schedule=? WHERE id=?`, name, active, sch, s.id)));
  res.json(await specView(await q.get(`SELECT * FROM specialists WHERE id=?`, s.id)));
});
router.post('/specialists/:id/absences', async (req, res) => {
  const s = await q.get(`SELECT * FROM specialists WHERE id=?`, Number(req.params.id));
  if (!s) throw notFound();
  const b = req.body ?? {};
  if (!isDate(b.date)) throw bad('INVALID_DATE', 'Fecha inválida.');
  let sm: number | null = null, em: number | null = null;
  if (b.startMin != null || b.endMin != null) {
    sm = Number(b.startMin); em = Number(b.endMin);
    if (!Number.isInteger(sm) || !Number.isInteger(em) || sm % 30 || em % 30 || em <= sm || sm < 0 || em > 1440) throw bad('INVALID_SPANS', 'El rango de horas no es válido.');
  }
  const id = await tx(async () => await withConfigChange(confirmed(b), async () =>
    Number((await q.run(`INSERT INTO absences(specialist_id,date,start_min,end_min,reason) VALUES (?,?,?,?,?)`, s.id, b.date, sm, em, b.reason ? String(b.reason).slice(0, 200) : null)).lastInsertRowid)));
  res.status(201).json({ id });
});
router.delete('/absences/:id', async (req, res) => {
  await tx(async () => await withConfigChange(true, async () => await q.run(`DELETE FROM absences WHERE id=?`, Number(req.params.id))));
  res.json({ ok: true });
});

// ---------- Administradores (HU-023): solo el Owner ----------
const own = Router();
own.use(requireOwner);
async function sendInvite(email: string, token: string) {
  const link = `${BASE_URL}/invitacion?token=${token}`;
  await sendMail(email, 'GlamTime: invitación para administrar el centro', `Fuiste invitado como administrador. Crea tu contraseña con este enlace de un solo uso (vence en 48 horas): ${link}`, 'invite', link);
}
own.get('/', async (_req, res) => {
  const admins = (await q.all(`SELECT id,role,name,email,active FROM users WHERE role IN ('OWNER','ADMIN') ORDER BY id`))
    .map((u: any) => ({ id: u.id, role: u.role, name: u.name, email: u.email, status: u.active ? 'Activo' : 'Desactivado' }));
  const invitations = (await q.all(`SELECT id,email,expires_at FROM invitations WHERE status='PENDING' ORDER BY id`))
    .map((i: any) => ({ id: i.id, email: i.email, status: 'Invitado', expiresAt: i.expires_at, expired: i.expires_at < clock.now() }));
  res.json({ admins, invitations });
});
own.post('/invite', async (req, res) => {
  const email = normEmail(req.body?.email);
  if (!validEmail(email)) throw bad('VALIDATION', 'Ingresa un correo válido.', { fields: { email: 'Ingresa un correo válido.' } });
  await tx(async () => {
    if (await q.get(`SELECT 1 FROM users WHERE email=?`, email) || await q.get(`SELECT 1 FROM invitations WHERE email=? AND status='PENDING'`, email))
      throw conflict('EMAIL_TAKEN', 'Ese correo ya tiene una cuenta o una invitación pendiente.');
    const token = randomToken();
    await q.run(`INSERT INTO invitations(email,token,expires_at,status,created_at) VALUES (?,?,?,?,?)`, email, token, clock.now() + 48 * 60 * MIN, 'PENDING', clock.now());
    await sendInvite(email, token);
  });
  res.status(201).json({ ok: true });
});
own.post('/invitations/:id/resend', async (req, res) => {
  const inv = await q.get(`SELECT * FROM invitations WHERE id=? AND status='PENDING'`, Number(req.params.id));
  if (!inv) throw notFound('Invitación no encontrada.');
  const token = randomToken(); // el enlace anterior deja de funcionar
  await q.run(`UPDATE invitations SET token=?, expires_at=? WHERE id=?`, token, clock.now() + 48 * 60 * MIN, inv.id);
  await sendInvite(inv.email, token);
  res.json({ ok: true });
});
own.post('/invitations/:id/revoke', async (req, res) => {
  const inv = await q.get(`SELECT * FROM invitations WHERE id=? AND status='PENDING'`, Number(req.params.id));
  if (!inv) throw notFound('Invitación no encontrada.');
  await q.run(`UPDATE invitations SET status='REVOKED' WHERE id=?`, inv.id);
  res.json({ ok: true });
});
own.post('/:id/active', async (req, res) => {
  const u = await q.get(`SELECT * FROM users WHERE id=? AND role IN ('OWNER','ADMIN')`, Number(req.params.id));
  if (!u) throw notFound();
  const active = !!req.body?.active;
  if (u.role === 'OWNER' && !active) throw bad('OWNER_PROTECTED', 'No puedes desactivar la cuenta del Owner.');
  await tx(async () => {
    await q.run(`UPDATE users SET active=? WHERE id=?`, active ? 1 : 0, u.id);
    if (!active) await revokeSessions(u.id, 'disabled');
  });
  res.json({ ok: true });
});
router.use('/admins', own);

