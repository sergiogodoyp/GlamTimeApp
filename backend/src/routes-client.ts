import { Router } from 'express';
import {
  ApiError, M, MIN, addDays, bad, clock, conflict, forbidden, isDate, limaMs, normEmail, normName, normPhone, notFound,
  validEmail, validPersonName,
} from './core';
import { q, tx, hist } from './db';
import { randomToken, requireAuth, requireClient, hashPassword, verifyPassword } from './auth';
import { HOLD_MS, centerDay, centerDays, computeAvailability, todayLima } from './engine';
import { BASE_URL, bookingInfo, notifyApp, sendMail, toAdmins, toClient } from './notify';
import { syncAttention, validateSelection } from './rules';
import { bookingView, newCode } from './views';
import { emailTaken } from './routes-auth';

export const router = Router();

// ---------- Catálogo (HU-008) ----------
router.get('/services', requireAuth, async (_req, res) => {
  res.json(await q.all(`SELECT id,name,description,min_duration AS "minDuration" FROM services WHERE active=1 ORDER BY name`));
});

// ---------- Fechas (HU-009 CA-01) ----------
router.get('/availability/dates', requireAuth, async (_req, res) => {
  const today = todayLima();
  const dates = Array.from({ length: 61 }, (_, i) => addDays(today, i));
  const info = await centerDays(dates); // una sola consulta para los 61 días
  res.json({ today, days: dates.map((date, i) => ({ date, state: info[i].state })) }); // open | closed | blocked
});

/** Resuelve el beneficiario: "Yo" por defecto; el nombre del titular escrito como tercero equivale a "Yo" (RN-20). */
export function resolveBeneficiary(user: { id: number; name: string }, input: any) {
  const self = { isSelf: true, name: user.name, norm: normName(user.name) };
  if (input == null || input === '' || input.self === true || input === 'self') return self;
  const raw = typeof input === 'string' ? input : input.name;
  const name = validPersonName(raw);
  if (!name) throw bad('VALIDATION', 'El nombre del beneficiario no es válido.', { fields: { beneficiary: 'Ingresa un nombre válido (2 a 100 letras).' } });
  const norm = normName(name);
  if (norm === self.norm) return self;
  return { isSelf: false, name, norm };
}

async function ownBooking(userId: number, ref: string) {
  const b = /^\d+$/.test(ref) ? await q.get(`SELECT * FROM bookings WHERE id=?`, Number(ref)) : await q.get(`SELECT * FROM bookings WHERE code=?`, ref);
  if (!b || b.user_id !== userId) throw notFound('Reserva no encontrada.'); // 404: no se revela la existencia (HU-019 CA-04)
  return b;
}

// ---------- Disponibilidad (HU-009) ----------
router.get('/availability', requireAuth, requireClient, async (req, res) => {
  const u = req.user!;
  const serviceId = Number(req.query.serviceId);
  const date = String(req.query.date ?? '');
  const svc = await q.get(`SELECT * FROM services WHERE id=?`, serviceId);
  if (!svc) throw notFound('Servicio no encontrado.');
  if (!isDate(date)) throw bad('INVALID_DATE', 'Fecha inválida.');
  const today = todayLima();
  if (date > addDays(today, 60)) throw bad('TOO_FAR', M.M15);
  let ben: ReturnType<typeof resolveBeneficiary>;
  let exclude: number | undefined, keep: number | undefined;
  if (req.query.modifyBookingId) {
    const b = await ownBooking(u.id, String(req.query.modifyBookingId));
    exclude = b.id; keep = b.end_min - b.start_min;
    ben = { isSelf: !!b.is_self, name: b.beneficiary_name, norm: b.beneficiary_norm };
  } else ben = resolveBeneficiary(u, req.query.beneficiary ? String(req.query.beneficiary) : undefined);
  const r = date < today ? { intervals: [], timedOut: false, dayState: (await centerDay(date)).state } : await computeAvailability({
    userId: u.id, serviceId, date, beneficiaryNorm: ben.norm, minDuration: svc.min_duration, excludeBookingId: exclude, keepDuration: keep,
  });
  res.json({ date, serviceId, minDuration: svc.min_duration, dayState: r.dayState, now: clock.now(), verified: u.verified, intervals: r.intervals, timedOut: r.timedOut });
});

// ---------- Bloqueo temporal (HU-010) ----------
const holdView = (h: any) => h && ({
  id: h.id, serviceId: h.service_id, date: h.date, start: h.start_min, end: h.end_min, beneficiary: h.beneficiary_name,
  isSelf: !!h.is_self, modifyBookingId: h.modify_booking_id, createdAt: h.created_at, expiresAt: h.expires_at,
  secondsLeft: Math.max(0, Math.floor((h.expires_at - clock.now()) / 1000)), expired: h.expires_at <= clock.now(),
});
router.get('/holds/current', requireAuth, requireClient, async (req, res) => {
  res.json({ hold: holdView(await q.get(`SELECT * FROM holds WHERE user_id=?`, req.user!.id)) ?? null });
});
router.delete('/holds', requireAuth, requireClient, async (req, res) => {
  await q.run(`DELETE FROM holds WHERE user_id=?`, req.user!.id);
  res.json({ ok: true });
});
router.post('/holds', requireAuth, requireClient, async (req, res) => {
  const u = req.user!;
  const b = req.body ?? {};
  const out = await tx(async () => {
    if (!u.verified) throw new ApiError(403, 'EMAIL_NOT_VERIFIED', 'Verifica tu correo para seleccionar horarios.');
    const starts: number[] = Array.isArray(b.intervals) ? [...b.intervals].map(Number).sort((x, y) => x - y) : [];
    if (!starts.length || starts.some((s) => !Number.isInteger(s))) throw bad('INVALID_RANGE', 'Selecciona al menos un intervalo.');
    for (let i = 1; i < starts.length; i++) if (starts[i] !== starts[i - 1] + 30) throw bad('NOT_CONSECUTIVE', M.M11);
    let serviceId = Number(b.serviceId), ben, exclude: number | undefined, keep: number | undefined, modId: number | null = null, allowInactive = false;
    if (b.modifyBookingId) {
      const bk = await ownBooking(u.id, String(b.modifyBookingId));
      assertModifiable(bk);
      serviceId = bk.service_id; exclude = bk.id; keep = bk.end_min - bk.start_min; modId = bk.id; allowInactive = true;
      ben = { isSelf: !!bk.is_self, name: bk.beneficiary_name, norm: bk.beneficiary_norm };
    } else ben = resolveBeneficiary(u, b.beneficiary);
    const start = starts[0], end = starts[starts.length - 1] + 30;
    await validateSelection({ user: u, serviceId, date: b.date, start, end, benNorm: ben.norm, mode: 'hold', excludeBookingId: exclude, keepDuration: keep, allowInactive });
    const prev = await q.get(`SELECT * FROM holds WHERE user_id=?`, u.id);
    const now = clock.now();
    const same = prev && prev.expires_at > now && prev.service_id === serviceId && prev.date === b.date && prev.beneficiary_norm === ben.norm && (prev.modify_booking_id ?? null) === modId;
    const createdAt = same ? prev.created_at : now; // agregar intervalos no reinicia el contador (S-06)
    await q.run(`DELETE FROM holds WHERE user_id=?`, u.id); // un solo bloqueo por cuenta (CA-06)
    await q.run(
      `INSERT INTO holds(user_id,service_id,date,start_min,end_min,beneficiary_name,beneficiary_norm,is_self,modify_booking_id,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      u.id, serviceId, b.date, start, end, ben.name, ben.norm, ben.isSelf ? 1 : 0, modId, createdAt, createdAt + HOLD_MS);
    return await q.get(`SELECT * FROM holds WHERE user_id=?`, u.id);
  });
  res.status(201).json({ hold: holdView(out) });
});

// ---------- Envío de la solicitud (HU-011) ----------
router.post('/bookings', requireAuth, requireClient, async (req, res) => {
  const u = req.user!;
  const b = req.body ?? {};
  const idem = (req.headers['idempotency-key'] as string | undefined) ?? b.idempotencyKey ?? null;
  const serviceId = Number(b.serviceId), start = Number(b.startMin ?? b.start), end = Number(b.endMin ?? b.end);
  try {
    const out = await tx(async () => {
      if (idem) {
        const dup = await q.get(`SELECT id FROM bookings WHERE user_id=? AND idem_key=?`, u.id, String(idem));
        if (dup) return { id: dup.id, duplicate: true };
      }
      const ben = resolveBeneficiary(u, b.beneficiary);
      // Un doble toque o reintento devuelve la misma reserva (CA-07)
      const same = await q.get(
        `SELECT id FROM bookings WHERE user_id=? AND service_id=? AND date=? AND start_min=? AND end_min=? AND beneficiary_norm=? AND status='PENDING' AND created_at>?`,
        u.id, serviceId, b.date, start, end, ben.norm, clock.now() - 30_000);
      if (same) return { id: same.id, duplicate: true };
      await validateSelection({ user: u, serviceId, date: b.date, start, end, benNorm: ben.norm, mode: 'submit' });
      const now = clock.now();
      const id = Number((await q.run(
        `INSERT INTO bookings(code,user_id,service_id,date,start_min,end_min,is_self,beneficiary_name,beneficiary_norm,status,idem_key,created_at,updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,'PENDING',?,?,?)`,
        await newCode(), u.id, serviceId, b.date, start, end, ben.isSelf ? 1 : 0, ben.name, ben.norm, idem ? String(idem) : null, now, now)).lastInsertRowid);
      await q.run(`DELETE FROM holds WHERE user_id=?`, u.id); // el bloqueo se convierte en reserva sin liberar el cupo
      await hist('booking', id, u, null, 'PENDING', 'Solicitud enviada');
      await toAdmins(await bookingInfo(id), 'new_request', 'Nueva solicitud de reserva', { app: true, mail: true });
      return { id, duplicate: false };
    });
    res.status(out.duplicate ? 200 : 201).json({
      booking: await bookingView(out.id), duplicate: out.duplicate,
      notice: 'Tu cita aún no está confirmada. El centro puede aprobarla hasta 30 minutos antes de la hora de inicio.',
    });
  } catch (e) {
    if (e instanceof ApiError && e.code === 'TOO_SOON') await q.run(`DELETE FROM holds WHERE user_id=?`, u.id); // libera el bloqueo (CA-09)
    throw e;
  }
});

// ---------- Mis reservas (HU-019) ----------
router.get('/bookings', requireAuth, requireClient, async (req, res) => {
  const rows = await q.all(`SELECT id,date,end_min,status FROM bookings WHERE user_id=? ORDER BY date, start_min`, req.user!.id);
  const now = clock.now();
  const upcoming: any[] = [], history: any[] = [];
  for (const r of rows) {
    const v = (await bookingView(r.id))!;
    (['PENDING', 'CONFIRMED'].includes(r.status) && limaMs(r.date, r.end_min) >= now ? upcoming : history).push(v);
  }
  history.reverse();
  res.json({ upcoming, history });
});
router.get('/bookings/:ref', requireAuth, requireClient, async (req, res) => {
  res.json(await bookingView((await ownBooking(req.user!.id, req.params.ref)).id));
});

// ---------- Cancelación por el cliente (HU-020) ----------
router.post('/bookings/:ref/cancel', requireAuth, requireClient, async (req, res) => {
  const u = req.user!;
  const b = await ownBooking(u.id, req.params.ref);
  await tx(async () => {
    if (!['PENDING', 'CONFIRMED'].includes(b.status)) throw conflict('NOT_CANCELLABLE', 'Esta cita ya no se puede cancelar.');
    if (clock.now() >= limaMs(b.date, b.start_min)) throw conflict('TOO_LATE', 'La cita ya comenzó y no se puede cancelar.');
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 300) : '';
    await q.run(`UPDATE bookings SET status='CANCELLED', cancelled_by='CLIENT', reason=?, updated_at=? WHERE id=?`, reason || null, clock.now(), b.id);
    await cancelPendingModification(b.id, 'Cita cancelada');
    await hist('booking', b.id, u, b.status, 'CANCELLED', reason || null, { by: 'Cliente' });
    await toAdmins(await bookingInfo(b.id), 'client_cancelled', 'Cita cancelada por el cliente', { app: true }, reason ? `Motivo: ${reason}` : undefined);
  });
  res.json({ booking: await bookingView(b.id) });
});

export async function cancelPendingModification(bookingId: number, why: string) {
  const m = await q.get(`SELECT * FROM modifications WHERE booking_id=? AND status='PENDING'`, bookingId);
  if (m) {
    await q.run(`UPDATE modifications SET status='CANCELLED', reason=? WHERE id=?`, why, m.id);
    await hist('booking', bookingId, null, 'Modificación pendiente', 'Modificación cancelada', why);
  }
  return !!m;
}

// ---------- Modificación (HU-024) ----------
function assertModifiable(b: any) {
  if (!['PENDING', 'CONFIRMED'].includes(b.status)) throw conflict('NOT_MODIFIABLE', 'Esta cita no se puede modificar.');
  if (limaMs(b.date, b.start_min) - clock.now() < 120 * MIN) throw conflict('TOO_LATE', 'Solo puedes modificar hasta 2 horas antes del inicio.');
}
router.post('/bookings/:ref/modification', requireAuth, requireClient, async (req, res) => {
  const u = req.user!;
  const b0 = await ownBooking(u.id, req.params.ref);
  const body = req.body ?? {};
  if (body.serviceId && Number(body.serviceId) !== b0.service_id) throw bad('SERVICE_LOCKED', 'Para cambiar el servicio, cancela la cita y crea otra.');
  const date = body.date, start = Number(body.startMin ?? body.start), end = Number(body.endMin ?? body.end);
  await tx(async () => {
    const b = (await q.get(`SELECT * FROM bookings WHERE id=?`, b0.id))!;
    assertModifiable(b);
    if (await q.get(`SELECT 1 FROM modifications WHERE booking_id=? AND status='PENDING'`, b.id))
      throw conflict('MOD_EXISTS', 'Ya tienes una modificación pendiente para esta cita.');
    await validateSelection({
      user: u, serviceId: b.service_id, date, start, end, benNorm: b.beneficiary_norm, mode: 'modify',
      excludeBookingId: b.id, keepDuration: b.end_min - b.start_min, allowInactive: true,
    });
    await q.run(`DELETE FROM holds WHERE user_id=?`, u.id);
    const before = `${b.date} ${b.start_min}-${b.end_min}`;
    if (b.status === 'PENDING') {
      await q.run(`UPDATE bookings SET date=?, start_min=?, end_min=?, updated_at=? WHERE id=?`, date, start, end, clock.now(), b.id);
      await hist('booking', b.id, u, before, `${date} ${start}-${end}`, 'Modificación aplicada de inmediato', { before: { date: b.date, start: b.start_min, end: b.end_min }, after: { date, start, end } });
    } else {
      await q.run(`INSERT INTO modifications(booking_id,new_date,new_start,new_end,status,created_at) VALUES (?,?,?,?,'PENDING',?)`, b.id, date, start, end, clock.now());
      await hist('booking', b.id, u, before, `${date} ${start}-${end}`, 'Modificación solicitada', { before: { date: b.date, start: b.start_min, end: b.end_min }, after: { date, start, end } });
    }
    await toAdmins(await bookingInfo(b.id), 'modification_request', 'Solicitud de modificación de cita', { app: true, mail: true }, `Nuevo horario solicitado: ${date} ${start}–${end} (min)`);
  });
  res.status(201).json({ booking: await bookingView(b0.id) });
});
router.delete('/bookings/:ref/modification', requireAuth, requireClient, async (req, res) => {
  const b = await ownBooking(req.user!.id, req.params.ref);
  await tx(async () => {
    const m = await q.get(`SELECT * FROM modifications WHERE booking_id=? AND status='PENDING'`, b.id);
    if (!m) throw conflict('NO_MOD', 'No hay una modificación pendiente.');
    await q.run(`UPDATE modifications SET status='WITHDRAWN' WHERE id=?`, m.id);
    await hist('booking', b.id, req.user!, 'Modificación pendiente', 'Modificación retirada');
    await toAdmins(await bookingInfo(b.id), 'modification_withdrawn', 'Modificación retirada por el cliente', { app: true });
  });
  res.json({ booking: await bookingView(b.id) });
});

// ---------- Perfil (HU-026) ----------
router.get('/profile', requireAuth, requireClient, async (req, res) => {
  const u = (await q.get(`SELECT id,name,email,phone,email_verified FROM users WHERE id=?`, req.user!.id))!;
  const pend = await q.get(`SELECT new_email FROM email_changes WHERE user_id=? AND used=0 AND expires_at>? ORDER BY seq DESC LIMIT 1`, u.id, clock.now());
  res.json({ id: u.id, name: u.name, email: u.email, phone: u.phone, verified: !!u.email_verified, pendingEmail: pend?.new_email ?? null });
});
router.put('/profile', requireAuth, requireClient, async (req, res) => await updateProfile(req.user!.id, req.user!.id, req.body ?? {}, res));
router.put('/clientes/:id', requireAuth, async (req, res) => {
  if (Number(req.params.id) !== req.user!.id) throw forbidden(); // solo el propio perfil (CA-07)
  await updateProfile(req.user!.id, Number(req.params.id), req.body ?? {}, res);
});

async function updateProfile(sessionUserId: number, id: number, b: any, res: any) {
  const u = (await q.get(`SELECT * FROM users WHERE id=?`, id))!;
  if (u.role !== 'CLIENT') throw forbidden();
  const fields: Record<string, string> = {};
  const name = validPersonName(b.name);
  if (!name) fields.name = 'Ingresa un nombre válido (2 a 100 letras).';
  const phone = normPhone(b.phone);
  if (!phone) fields.phone = 'Ingresa un celular de 9 dígitos que empiece con 9.';
  const email = normEmail(b.email);
  if (!validEmail(email)) fields.email = 'Ingresa un correo válido.';
  if (Object.keys(fields).length) throw bad('VALIDATION', 'Revisa los datos ingresados.', { fields });
  let pendingEmail: string | null = null;
  await tx(async () => {
    const actor = { id: sessionUserId, name: u.name };
    const changes: string[] = [];
    if (email !== u.email) {
      if (typeof b.currentPassword !== 'string' || !verifyPassword(b.currentPassword, u.pass_hash))
        throw new ApiError(400, 'WRONG_PASSWORD', M.M17, { fields: { currentPassword: M.M17 } });
      if (await emailTaken(email, u.id)) throw conflict('EMAIL_TAKEN', M.M16, { fields: { email: M.M16 } });
      const token = randomToken();
      await q.run(`INSERT INTO email_changes(token,user_id,new_email,expires_at) VALUES (?,?,?,?)`, token, u.id, email, clock.now() + 24 * 60 * MIN);
      const link = `${BASE_URL}/verificar-correo?token=${token}`;
      await sendMail(email, 'GlamTime: verifica tu nuevo correo', `Verifica tu nuevo correo con este enlace (vence en 24 horas): ${link}`, 'verify_email_change', link);
      await hist('user', u.id, actor, u.email, email, 'Cambio de correo solicitado (pendiente de verificación)');
      pendingEmail = email;
      changes.push('correo (pendiente de verificación)');
    }
    if (name !== u.name) {
      await q.run(`UPDATE users SET name=? WHERE id=?`, name!, u.id);
      // las citas "Yo" muestran el nombre nuevo y siguen validando cruces (R-54)
      await q.run(`UPDATE bookings SET beneficiary_name=?, beneficiary_norm=? WHERE user_id=? AND is_self=1`, name!, normName(name!), u.id);
      await q.run(`UPDATE holds SET beneficiary_name=?, beneficiary_norm=? WHERE user_id=? AND is_self=1`, name!, normName(name!), u.id);
      await hist("user", u.id, actor, u.name, name!, "Cambio de nombre");
      changes.push('nombre');
    }
    if (phone !== u.phone) {
      await q.run(`UPDATE users SET phone=? WHERE id=?`, phone!, u.id);
      await hist("user", u.id, actor, u.phone, phone!, 'Cambio de celular');
      changes.push('celular');
    }
    if (changes.length) await notifyApp(u.id, 'profile_changed', 'Perfil actualizado', `Se actualizó tu ${changes.join(', ')}.`);
  });
  const fresh = (await q.get(`SELECT id,name,email,phone,email_verified FROM users WHERE id=?`, id))!;
  res.json({ id: fresh.id, name: fresh.name, email: fresh.email, phone: fresh.phone, verified: !!fresh.email_verified, pendingEmail });
}

// ---------- Avisos en la app (HU-021) ----------
router.get('/notifications', requireAuth, async (req, res) => {
  const items = (await q.all(`SELECT id,at,type,title,body,read,booking_id AS "bookingId" FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 100`, req.user!.id))
    .map((n: any) => ({ ...n, read: !!n.read }));
  res.json({ unread: items.filter((n) => !n.read).length, items });
});
router.post('/notifications/read-all', requireAuth, async (req, res) => {
  await q.run(`UPDATE notifications SET read=1 WHERE user_id=?`, req.user!.id);
  res.json({ unread: 0 });
});
router.post('/notifications/:id/read', requireAuth, async (req, res) => {
  await q.run(`UPDATE notifications SET read=1 WHERE id=? AND user_id=?`, Number(req.params.id), req.user!.id);
  res.json({ unread: (await q.get(`SELECT COUNT(*) AS c FROM notifications WHERE user_id=? AND read=0`, req.user!.id))!.c });
});

void hashPassword; void toClient; void syncAttention;
