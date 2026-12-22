// Reglas de negocio del cliente: disponibilidad, bloqueo temporal, solicitud, cancelación, modificación, perfil y avisos.
import {
  ApiError, M, MIN, addDays, bad, clock, conflict, forbidden, isDate, limaMs, normEmail, normName, normPhone, notFound, validEmail, validPersonName,
} from '../../core';
import { hist, tx } from '../../db';
import { AuthUser, randomToken, verifyPassword } from '../../auth';
import { HOLD_MS, centerDay, centerDays, computeAvailability, todayLima } from '../../engine';
import { BASE_URL, bookingInfo, notifyApp, sendMail, toAdmins } from '../../notify';
import { validateSelection } from '../../rules';
import { bookingView, newCode } from '../../views';
import type { BookingRow, HoldRow, NotificationView } from '../../types';
import { emailTaken } from '../auth/auth.service';
import { clientRepo } from './client.repository';

type Body = Record<string, unknown>;
const asBody = (b: unknown): Body => (b && typeof b === 'object' ? (b as Body) : {});
const ACTIVE = ['PENDING', 'CONFIRMED'];

export interface Beneficiary { isSelf: boolean; name: string; norm: string }

/** Resuelve el beneficiario: "Yo" por defecto; el nombre del titular escrito como tercero equivale a "Yo" (RN-20). */
export function resolveBeneficiary(user: { id: number; name: string }, input: unknown): Beneficiary {
  const self = { isSelf: true, name: user.name, norm: normName(user.name) };
  const obj = input && typeof input === 'object' ? (input as Body) : null;
  if (input == null || input === '' || obj?.self === true || input === 'self') return self;
  const raw = typeof input === 'string' ? input : obj?.name;
  const name = validPersonName(raw);
  if (!name) throw bad('VALIDATION', 'El nombre del beneficiario no es válido.', { fields: { beneficiary: 'Ingresa un nombre válido (2 a 100 letras).' } });
  const norm = normName(name);
  return norm === self.norm ? self : { isSelf: false, name, norm };
}
const beneficiaryOf = (b: BookingRow): Beneficiary => ({ isSelf: !!b.is_self, name: b.beneficiary_name, norm: b.beneficiary_norm });

async function ownBooking(userId: number, ref: string): Promise<BookingRow> {
  const b = /^\d+$/.test(ref) ? await clientRepo.findBookingById(Number(ref)) : await clientRepo.findBookingByCode(ref);
  if (!b || b.user_id !== userId) throw notFound('Reserva no encontrada.'); // 404: no se revela la existencia (HU-019 CA-04)
  return b;
}

function assertModifiable(b: BookingRow) {
  if (!ACTIVE.includes(b.status)) throw conflict('NOT_MODIFIABLE', 'Esta cita no se puede modificar.');
  if (limaMs(b.date, b.start_min) - clock.now() < 120 * MIN) throw conflict('TOO_LATE', 'Solo puedes modificar hasta 2 horas antes del inicio.');
}

export async function cancelPendingModification(bookingId: number, why: string): Promise<boolean> {
  const m = await clientRepo.pendingModification(bookingId);
  if (m) {
    await clientRepo.setModificationStatus(m.id, 'CANCELLED', why);
    await hist('booking', bookingId, null, 'Modificación pendiente', 'Modificación cancelada', why);
  }
  return !!m;
}

export const holdView = (h: HoldRow | undefined) =>
  h && {
    id: h.id, serviceId: h.service_id, date: h.date, start: h.start_min, end: h.end_min, beneficiary: h.beneficiary_name,
    isSelf: !!h.is_self, modifyBookingId: h.modify_booking_id, createdAt: h.created_at, expiresAt: h.expires_at,
    secondsLeft: Math.max(0, Math.floor((h.expires_at - clock.now()) / 1000)), expired: h.expires_at <= clock.now(),
  };

export const clientService = {
  services: () => clientRepo.activeServices(),

  async availableDates() {
    const today = todayLima();
    const dates = Array.from({ length: 61 }, (_, i) => addDays(today, i));
    const info = await centerDays(dates); // una sola consulta para los 61 días
    return { today, days: dates.map((date, i) => ({ date, state: info[i].state })) }; // open | closed | blocked
  },

  async availability(u: AuthUser, query: Record<string, unknown>) {
    const serviceId = Number(query.serviceId);
    const date = String(query.date ?? '');
    const svc = await clientRepo.findService(serviceId);
    if (!svc) throw notFound('Servicio no encontrado.');
    if (!isDate(date)) throw bad('INVALID_DATE', 'Fecha inválida.');
    const today = todayLima();
    if (date > addDays(today, 60)) throw bad('TOO_FAR', M.M15);
    let ben: Beneficiary;
    let exclude: number | undefined, keep: number | undefined;
    if (query.modifyBookingId) {
      const b = await ownBooking(u.id, String(query.modifyBookingId));
      exclude = b.id; keep = b.end_min - b.start_min;
      ben = beneficiaryOf(b);
    } else ben = resolveBeneficiary(u, query.beneficiary ? String(query.beneficiary) : undefined);
    const r = date < today
      ? { intervals: [], timedOut: false, dayState: (await centerDay(date)).state }
      : await computeAvailability({ userId: u.id, serviceId, date, beneficiaryNorm: ben.norm, minDuration: svc.min_duration, excludeBookingId: exclude, keepDuration: keep });
    return { date, serviceId, minDuration: svc.min_duration, dayState: r.dayState, now: clock.now(), verified: u.verified, intervals: r.intervals, timedOut: r.timedOut };
  },

  // ----- Bloqueo temporal (HU-010) -----
  async currentHold(userId: number) {
    return { hold: holdView(await clientRepo.findHold(userId)) ?? null };
  },
  releaseHold: (userId: number) => clientRepo.deleteHold(userId),

  async createHold(u: AuthUser, body: unknown) {
    const b = asBody(body);
    const date = b.date as string;
    const out = await tx(async () => {
      if (!u.verified) throw new ApiError(403, 'EMAIL_NOT_VERIFIED', 'Verifica tu correo para seleccionar horarios.');
      const starts: number[] = Array.isArray(b.intervals) ? [...b.intervals].map(Number).sort((x, y) => x - y) : [];
      if (!starts.length || starts.some((s) => !Number.isInteger(s))) throw bad('INVALID_RANGE', 'Selecciona al menos un intervalo.');
      for (let i = 1; i < starts.length; i++) if (starts[i] !== starts[i - 1] + 30) throw bad('NOT_CONSECUTIVE', M.M11);
      let serviceId = Number(b.serviceId), ben: Beneficiary, exclude: number | undefined, keep: number | undefined, modId: number | null = null, allowInactive = false;
      if (b.modifyBookingId) {
        const bk = await ownBooking(u.id, String(b.modifyBookingId));
        assertModifiable(bk);
        serviceId = bk.service_id; exclude = bk.id; keep = bk.end_min - bk.start_min; modId = bk.id; allowInactive = true;
        ben = beneficiaryOf(bk);
      } else ben = resolveBeneficiary(u, b.beneficiary);
      const start = starts[0], end = starts[starts.length - 1] + 30;
      await validateSelection({ user: u, serviceId, date, start, end, benNorm: ben.norm, mode: 'hold', excludeBookingId: exclude, keepDuration: keep, allowInactive });
      const prev = await clientRepo.findHold(u.id);
      const now = clock.now();
      const same = prev && prev.expires_at > now && prev.service_id === serviceId && prev.date === date && prev.beneficiary_norm === ben.norm && (prev.modify_booking_id ?? null) === modId;
      const createdAt = same ? prev.created_at : now; // agregar intervalos no reinicia el contador (S-06)
      await clientRepo.deleteHold(u.id); // un solo bloqueo por cuenta (CA-06)
      await clientRepo.insertHold({
        userId: u.id, serviceId, date, start, end, beneficiaryName: ben.name, beneficiaryNorm: ben.norm, isSelf: ben.isSelf,
        modifyBookingId: modId, createdAt, expiresAt: createdAt + HOLD_MS,
      });
      return clientRepo.findHold(u.id);
    });
    return { hold: holdView(out) };
  },

  // ----- Envío de la solicitud (HU-011) -----
  async submitBooking(u: AuthUser, body: unknown, idemHeader: string | undefined) {
    const b = asBody(body);
    const idem = idemHeader ?? (b.idempotencyKey as string | undefined) ?? null;
    const date = b.date as string;
    const serviceId = Number(b.serviceId), start = Number(b.startMin ?? b.start), end = Number(b.endMin ?? b.end);
    try {
      const out = await tx(async () => {
        if (idem) {
          const dup = await clientRepo.idRefByIdemKey(u.id, String(idem));
          if (dup) return { id: dup, duplicate: true };
        }
        const ben = resolveBeneficiary(u, b.beneficiary);
        // Un doble toque o reintento devuelve la misma reserva (CA-07)
        const same = await clientRepo.recentDuplicate(u.id, serviceId, date, start, end, ben.norm, clock.now() - 30_000);
        if (same) return { id: same, duplicate: true };
        await validateSelection({ user: u, serviceId, date, start, end, benNorm: ben.norm, mode: 'submit' });
        const id = await clientRepo.insertBooking({
          code: await newCode(), userId: u.id, serviceId, date, start, end, isSelf: ben.isSelf, beneficiaryName: ben.name,
          beneficiaryNorm: ben.norm, idemKey: idem ? String(idem) : null, now: clock.now(),
        });
        await clientRepo.deleteHold(u.id); // el bloqueo se convierte en reserva sin liberar el cupo
        await hist('booking', id, u, null, 'PENDING', 'Solicitud enviada');
        await toAdmins(await bookingInfo(id), 'new_request', 'Nueva solicitud de reserva', { app: true, mail: true });
        return { id, duplicate: false };
      });
      return {
        status: out.duplicate ? 200 : 201,
        body: {
          booking: await bookingView(out.id), duplicate: out.duplicate,
          notice: 'Tu cita aún no está confirmada. El centro puede aprobarla hasta 30 minutos antes de la hora de inicio.',
        },
      };
    } catch (e) {
      if (e instanceof ApiError && e.code === 'TOO_SOON') await clientRepo.deleteHold(u.id); // libera el bloqueo (CA-09)
      throw e;
    }
  },

  // ----- Mis reservas (HU-019) -----
  async myBookings(userId: number) {
    const rows = await clientRepo.listOfUser(userId);
    const now = clock.now();
    const upcoming: unknown[] = [], history: unknown[] = [];
    for (const r of rows) {
      const v = await bookingView(r.id);
      (ACTIVE.includes(r.status) && limaMs(r.date, r.end_min) >= now ? upcoming : history).push(v);
    }
    history.reverse();
    return { upcoming, history };
  },
  async bookingDetail(userId: number, ref: string) {
    return bookingView((await ownBooking(userId, ref)).id);
  },

  // ----- Cancelación por el cliente (HU-020) -----
  async cancel(u: AuthUser, ref: string, body: unknown) {
    const b = await ownBooking(u.id, ref);
    await tx(async () => {
      if (!ACTIVE.includes(b.status)) throw conflict('NOT_CANCELLABLE', 'Esta cita ya no se puede cancelar.');
      if (clock.now() >= limaMs(b.date, b.start_min)) throw conflict('TOO_LATE', 'La cita ya comenzó y no se puede cancelar.');
      const raw = asBody(body).reason;
      const reason = typeof raw === 'string' ? raw.trim().slice(0, 300) : '';
      await clientRepo.cancelBooking(b.id, reason || null, clock.now());
      await cancelPendingModification(b.id, 'Cita cancelada');
      await hist('booking', b.id, u, b.status, 'CANCELLED', reason || null, { by: 'Cliente' });
      await toAdmins(await bookingInfo(b.id), 'client_cancelled', 'Cita cancelada por el cliente', { app: true }, reason ? `Motivo: ${reason}` : undefined);
    });
    return { booking: await bookingView(b.id) };
  },

  // ----- Modificación (HU-024) -----
  async requestModification(u: AuthUser, ref: string, body: unknown) {
    const b0 = await ownBooking(u.id, ref);
    const p = asBody(body);
    if (p.serviceId && Number(p.serviceId) !== b0.service_id) throw bad('SERVICE_LOCKED', 'Para cambiar el servicio, cancela la cita y crea otra.');
    const date = p.date as string, start = Number(p.startMin ?? p.start), end = Number(p.endMin ?? p.end);
    await tx(async () => {
      const b = (await clientRepo.findBookingById(b0.id))!;
      assertModifiable(b);
      if (await clientRepo.pendingModification(b.id)) throw conflict('MOD_EXISTS', 'Ya tienes una modificación pendiente para esta cita.');
      await validateSelection({
        user: u, serviceId: b.service_id, date, start, end, benNorm: b.beneficiary_norm, mode: 'modify',
        excludeBookingId: b.id, keepDuration: b.end_min - b.start_min, allowInactive: true,
      });
      await clientRepo.deleteHold(u.id);
      const before = `${b.date} ${b.start_min}-${b.end_min}`;
      const detail = { before: { date: b.date, start: b.start_min, end: b.end_min }, after: { date, start, end } };
      if (b.status === 'PENDING') {
        await clientRepo.moveBooking(b.id, date, start, end, clock.now());
        await hist('booking', b.id, u, before, `${date} ${start}-${end}`, 'Modificación aplicada de inmediato', detail);
      } else {
        await clientRepo.insertModification(b.id, date, start, end, clock.now());
        await hist('booking', b.id, u, before, `${date} ${start}-${end}`, 'Modificación solicitada', detail);
      }
      await toAdmins(await bookingInfo(b.id), 'modification_request', 'Solicitud de modificación de cita', { app: true, mail: true }, `Nuevo horario solicitado: ${date} ${start}–${end} (min)`);
    });
    return { booking: await bookingView(b0.id) };
  },
  async withdrawModification(u: AuthUser, ref: string) {
    const b = await ownBooking(u.id, ref);
    await tx(async () => {
      const m = await clientRepo.pendingModification(b.id);
      if (!m) throw conflict('NO_MOD', 'No hay una modificación pendiente.');
      await clientRepo.setModificationStatus(m.id, 'WITHDRAWN');
      await hist('booking', b.id, u, 'Modificación pendiente', 'Modificación retirada');
      await toAdmins(await bookingInfo(b.id), 'modification_withdrawn', 'Modificación retirada por el cliente', { app: true });
    });
    return { booking: await bookingView(b.id) };
  },

  // ----- Perfil (HU-026) -----
  async profile(userId: number) {
    const u = (await clientRepo.profileOf(userId))!;
    const pending = await clientRepo.pendingEmail(u.id, clock.now());
    return { id: u.id, name: u.name, email: u.email, phone: u.phone, verified: !!u.email_verified, pendingEmail: pending ?? null };
  },

  async updateProfile(sessionUserId: number, id: number, body: unknown) {
    const b = asBody(body);
    const u = (await clientRepo.findUser(id))!;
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
        await clientRepo.insertEmailChange(token, u.id, email, clock.now() + 24 * 60 * MIN);
        const link = `${BASE_URL}/verificar-correo?token=${token}`;
        await sendMail(email, 'GlamTime: verifica tu nuevo correo', `Verifica tu nuevo correo con este enlace (vence en 24 horas): ${link}`, 'verify_email_change', link);
        await hist('user', u.id, actor, u.email, email, 'Cambio de correo solicitado (pendiente de verificación)');
        pendingEmail = email;
        changes.push('correo (pendiente de verificación)');
      }
      if (name !== u.name) {
        await clientRepo.setName(u.id, name!);
        // las citas "Yo" muestran el nombre nuevo y siguen validando cruces (R-54)
        await clientRepo.renameSelfBookings(u.id, name!, normName(name!));
        await clientRepo.renameSelfHolds(u.id, name!, normName(name!));
        await hist('user', u.id, actor, u.name, name!, 'Cambio de nombre');
        changes.push('nombre');
      }
      if (phone !== u.phone) {
        await clientRepo.setPhone(u.id, phone!);
        await hist('user', u.id, actor, u.phone, phone!, 'Cambio de celular');
        changes.push('celular');
      }
      if (changes.length) await notifyApp(u.id, 'profile_changed', 'Perfil actualizado', `Se actualizó tu ${changes.join(', ')}.`);
    });
    const fresh = (await clientRepo.profileOf(id))!;
    return { id: fresh.id, name: fresh.name, email: fresh.email, phone: fresh.phone, verified: !!fresh.email_verified, pendingEmail };
  },

  // ----- Avisos en la app (HU-021) -----
  async notifications(userId: number) {
    const items: NotificationView[] = (await clientRepo.notificationsOf(userId)).map((n) => ({ ...n, read: !!n.read }));
    return { unread: items.filter((n) => !n.read).length, items };
  },
  async markAllRead(userId: number) {
    await clientRepo.markAllRead(userId);
    return { unread: 0 };
  },
  async markRead(userId: number, id: number) {
    await clientRepo.markRead(id, userId);
    return { unread: await clientRepo.unreadCount(userId) };
  },

  assertOwnProfile(sessionUserId: number, id: number) {
    if (id !== sessionUserId) throw forbidden(); // solo el propio perfil (CA-07)
  },
};
