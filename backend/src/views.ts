import crypto from 'node:crypto';
import { MIN, clock, limaMs, parseJson } from './core';
import { q } from './db';

export async function newCode(): Promise<string> {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (;;) {
    const code = 'RES-' + Array.from(crypto.randomBytes(8)).map((b) => A[b % A.length]).join('');
    if (!await q.get(`SELECT 1 FROM bookings WHERE code=?`, code)) return code;
  }
}

/** Fila de reserva (con joins) -> vista JSON. `admin` agrega datos de contacto, historial y plazos. */
export type BookingJson = Record<string, unknown>;
export async function bookingView(id: number, admin = false): Promise<BookingJson | null> {
  const b = await q.get(
    `SELECT b.*, s.name AS service_name, s.min_duration, u.name AS cname, u.email AS cemail, u.phone AS cphone,
            sp.name AS specialist_name
       FROM bookings b JOIN services s ON s.id=b.service_id JOIN users u ON u.id=b.user_id
       LEFT JOIN specialists sp ON sp.id=b.specialist_id WHERE b.id=?`, id);
  if (!b) return null;
  const mod = await q.get(`SELECT * FROM modifications WHERE booking_id=? AND status='PENDING'`, id);
  const startMs = limaMs(b.date, b.start_min);
  const v: BookingJson = {
    id: b.id, code: b.code, serviceId: b.service_id, service: b.service_name, date: b.date, start: b.start_min, end: b.end_min,
    durationMin: b.end_min - b.start_min,
    beneficiary: b.is_self ? b.cname : b.beneficiary_name, isSelf: !!b.is_self,
    status: b.status, needsAttention: !!b.needs_attention,
    specialist: b.status === 'CONFIRMED' || b.status === 'ATTENDED' || b.status === 'NO_SHOW' ? b.specialist_name ?? null : null,
    reason: b.reason, cancelledBy: b.cancelled_by,
    modification: mod ? { id: mod.id, date: mod.new_date, start: mod.new_start, end: mod.new_end } : null,
    reviewDeadline: b.status === 'PENDING' ? startMs - 30 * MIN : null,
    createdAt: b.created_at,
  };
  if (admin) {
    v.specialistId = b.specialist_id;
    v.client = { id: b.user_id, name: b.cname, email: b.cemail, phone: b.cphone };
    v.urgent = b.status === 'PENDING' && startMs - clock.now() < 2 * 60 * MIN;
    v.history = (await q.all(`SELECT at, by_name AS by, from_value AS "from", to_value AS "to", reason, detail FROM history WHERE entity='booking' AND entity_id=? ORDER BY id`, id))
      .map((h: { detail: string | null }) => ({ ...h, detail: parseJson(h.detail, null) }));
    if (mod) (v.modification as Record<string, unknown>).deadline = Math.min(limaMs(mod.new_date, mod.new_start) - 30 * MIN, startMs);
  }
  return v;
}
