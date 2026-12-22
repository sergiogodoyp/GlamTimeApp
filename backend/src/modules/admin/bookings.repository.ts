// SQL de la gestión de reservas por el administrador (agenda, aprobación, rechazo, reasignación, cancelación, asistencia, modificaciones).
import { q } from '../../db';
import type { BookingRow, ModificationRow } from '../../types';

export interface AgendaRow {
  id: number; code: string; start_min: number; end_min: number; status: string; needs_attention: number; service: string; specialist: string | null; cname: string;
}
export interface BookingFilters { date?: string; status?: string; serviceId?: string; specialistId?: string; attention?: string; text?: string }

export const bookingsRepo = {
  findById: (id: number) => q.get<BookingRow>(`SELECT * FROM bookings WHERE id=?`, id),
  findByCode: (code: string) => q.get<BookingRow>(`SELECT * FROM bookings WHERE code=?`, code),
  pendingModification: (bookingId: number) => q.get<ModificationRow>(`SELECT * FROM modifications WHERE booking_id=? AND status='PENDING'`, bookingId),
  specialistName: async (id: number) => (await q.get<{ name: string }>(`SELECT name FROM specialists WHERE id=?`, id))?.name ?? null,

  agendaRows: (date: string) => q.all<AgendaRow>(
    `SELECT b.id,b.code,b.start_min,b.end_min,b.status,b.needs_attention,sv.name AS service,sp.name AS specialist,u.name AS cname
       FROM bookings b JOIN services sv ON sv.id=b.service_id JOIN users u ON u.id=b.user_id LEFT JOIN specialists sp ON sp.id=b.specialist_id
      WHERE b.date=? AND b.status IN ('PENDING','CONFIRMED','ATTENDED','NO_SHOW') ORDER BY b.start_min`, date),

  search(f: BookingFilters) {
    const w: string[] = [], p: unknown[] = [];
    if (f.date) { w.push('b.date=?'); p.push(f.date); }
    if (f.status) { w.push('b.status=?'); p.push(f.status); }
    if (f.serviceId) { w.push('b.service_id=?'); p.push(Number(f.serviceId)); }
    if (f.specialistId) { w.push('b.specialist_id=?'); p.push(Number(f.specialistId)); }
    if (f.attention === '1' || f.attention === 'true') w.push('b.needs_attention=1');
    if (f.text) { w.push('(b.code ILIKE ? OR u.name ILIKE ? OR u.email ILIKE ? OR b.beneficiary_name ILIKE ?)'); p.push(...Array(4).fill(`%${f.text}%`)); }
    return q.all<{ id: number; status: string; date: string; start_min: number }>(
      `SELECT b.id,b.status,b.date,b.start_min FROM bookings b JOIN users u ON u.id=b.user_id ${w.length ? 'WHERE ' + w.join(' AND ') : ''}`, ...p);
  },

  // ----- Conflictos de especialistas -----
  async hasConfirmedClash(specId: number, date: string, startMin: number, endMin: number, excludeId: number): Promise<boolean> {
    return !!(await q.get(`SELECT 1 FROM bookings WHERE specialist_id=? AND date=? AND status='CONFIRMED' AND start_min<? AND end_min>? AND id<>?`, specId, date, endMin, startMin, excludeId));
  },
  confirmedClashes: (specId: number, date: string, startMin: number, endMin: number, excludeId: number) =>
    q.all<{ id: number; start_min: number; end_min: number }>(`SELECT id,start_min,end_min FROM bookings WHERE specialist_id=? AND date=? AND status='CONFIRMED' AND start_min<? AND end_min>? AND id<>?`, specId, date, endMin, startMin, excludeId),
  confirmedOverlapping: (date: string, startMin: number, endMin: number, excludeId: number) =>
    q.all<BookingRow & { spname: string }>(
      `SELECT b.*, sp.name AS spname FROM bookings b JOIN specialists sp ON sp.id=b.specialist_id
        WHERE b.date=? AND b.status='CONFIRMED' AND b.start_min<? AND b.end_min>? AND b.id<>?`, date, endMin, startMin, excludeId),

  // ----- Cambios de estado -----
  async confirm(id: number, specId: number, now: number): Promise<void> {
    await q.run(`UPDATE bookings SET status='CONFIRMED', specialist_id=?, reason=NULL, updated_at=? WHERE id=?`, specId, now, id);
  },
  async reject(id: number, reason: string, now: number): Promise<void> {
    await q.run(`UPDATE bookings SET status='REJECTED', reason=?, updated_at=? WHERE id=?`, reason, now, id);
  },
  async reassign(id: number, specId: number, now: number): Promise<void> {
    await q.run(`UPDATE bookings SET specialist_id=?, updated_at=? WHERE id=?`, specId, now, id);
  },
  async cancelByCenter(id: number, reason: string, now: number): Promise<void> {
    await q.run(`UPDATE bookings SET status='CANCELLED', cancelled_by='CENTER', reason=?, updated_at=? WHERE id=?`, reason, now, id);
  },
  async setAttendance(id: number, result: 'ATTENDED' | 'NO_SHOW', now: number): Promise<void> {
    await q.run(`UPDATE bookings SET status=?, updated_at=? WHERE id=?`, result, now, id);
  },
  async applyModification(id: number, date: string, start: number, end: number, specId: number, now: number): Promise<void> {
    await q.run(`UPDATE bookings SET date=?, start_min=?, end_min=?, specialist_id=?, updated_at=? WHERE id=?`, date, start, end, specId, now, id);
  },
  async approveModification(id: number): Promise<void> {
    await q.run(`UPDATE modifications SET status='APPROVED' WHERE id=?`, id);
  },
  async rejectModification(id: number, reason: string): Promise<void> {
    await q.run(`UPDATE modifications SET status='REJECTED', reason=? WHERE id=?`, reason, id);
  },
};
