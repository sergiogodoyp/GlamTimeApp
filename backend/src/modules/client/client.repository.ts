// Acceso a datos del módulo de cliente: catálogo, bloqueos, reservas, perfil y avisos. Todo el SQL del módulo está aquí.
import { q } from '../../db';
import type { BookingRow, HoldRow, ModificationRow, ServiceRow, UserRow } from '../../types';

export interface NewHold {
  userId: number; serviceId: number; date: string; start: number; end: number; beneficiaryName: string; beneficiaryNorm: string;
  isSelf: boolean; modifyBookingId: number | null; createdAt: number; expiresAt: number;
}
export interface NewBooking {
  code: string; userId: number; serviceId: number; date: string; start: number; end: number; isSelf: boolean; beneficiaryName: string;
  beneficiaryNorm: string; idemKey: string | null; now: number;
}
export interface PublicProfile { id: number; name: string; email: string; phone: string; email_verified: number }

export const clientRepo = {
  // ----- Catálogo -----
  activeServices: () => q.all<{ id: number; name: string; description: string; minDuration: number }>(`SELECT id,name,description,min_duration AS "minDuration" FROM services WHERE active=1 ORDER BY name`),
  findService: (id: number) => q.get<ServiceRow>(`SELECT * FROM services WHERE id=?`, id),

  // ----- Bloqueos temporales -----
  findHold: (userId: number) => q.get<HoldRow>(`SELECT * FROM holds WHERE user_id=?`, userId),
  async deleteHold(userId: number): Promise<void> {
    await q.run(`DELETE FROM holds WHERE user_id=?`, userId);
  },
  async insertHold(h: NewHold): Promise<void> {
    await q.run(
      `INSERT INTO holds(user_id,service_id,date,start_min,end_min,beneficiary_name,beneficiary_norm,is_self,modify_booking_id,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      h.userId, h.serviceId, h.date, h.start, h.end, h.beneficiaryName, h.beneficiaryNorm, h.isSelf ? 1 : 0, h.modifyBookingId, h.createdAt, h.expiresAt);
  },
  async renameSelfHolds(userId: number, name: string, norm: string): Promise<void> {
    await q.run(`UPDATE holds SET beneficiary_name=?, beneficiary_norm=? WHERE user_id=? AND is_self=1`, name, norm, userId);
  },

  // ----- Reservas -----
  findBookingById: (id: number) => q.get<BookingRow>(`SELECT * FROM bookings WHERE id=?`, id),
  findBookingByCode: (code: string) => q.get<BookingRow>(`SELECT * FROM bookings WHERE code=?`, code),
  async idRefByIdemKey(userId: number, key: string): Promise<number | undefined> {
    return (await q.get<{ id: number }>(`SELECT id FROM bookings WHERE user_id=? AND idem_key=?`, userId, key))?.id;
  },
  async recentDuplicate(userId: number, serviceId: number, date: string, start: number, end: number, norm: string, since: number): Promise<number | undefined> {
    return (await q.get<{ id: number }>(
      `SELECT id FROM bookings WHERE user_id=? AND service_id=? AND date=? AND start_min=? AND end_min=? AND beneficiary_norm=? AND status='PENDING' AND created_at>?`,
      userId, serviceId, date, start, end, norm, since))?.id;
  },
  async insertBooking(b: NewBooking): Promise<number> {
    const r = await q.run(
      `INSERT INTO bookings(code,user_id,service_id,date,start_min,end_min,is_self,beneficiary_name,beneficiary_norm,status,idem_key,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,'PENDING',?,?,?)`,
      b.code, b.userId, b.serviceId, b.date, b.start, b.end, b.isSelf ? 1 : 0, b.beneficiaryName, b.beneficiaryNorm, b.idemKey, b.now, b.now);
    return r.lastInsertRowid;
  },
  listOfUser: (userId: number) => q.all<{ id: number; date: string; end_min: number; status: string }>(`SELECT id,date,end_min,status FROM bookings WHERE user_id=? ORDER BY date, start_min`, userId),
  async cancelBooking(id: number, reason: string | null, now: number): Promise<void> {
    await q.run(`UPDATE bookings SET status='CANCELLED', cancelled_by='CLIENT', reason=?, updated_at=? WHERE id=?`, reason, now, id);
  },
  async moveBooking(id: number, date: string, start: number, end: number, now: number): Promise<void> {
    await q.run(`UPDATE bookings SET date=?, start_min=?, end_min=?, updated_at=? WHERE id=?`, date, start, end, now, id);
  },
  async renameSelfBookings(userId: number, name: string, norm: string): Promise<void> {
    await q.run(`UPDATE bookings SET beneficiary_name=?, beneficiary_norm=? WHERE user_id=? AND is_self=1`, name, norm, userId);
  },

  // ----- Modificaciones -----
  pendingModification: (bookingId: number) => q.get<ModificationRow>(`SELECT * FROM modifications WHERE booking_id=? AND status='PENDING'`, bookingId),
  async setModificationStatus(id: number, status: 'CANCELLED' | 'WITHDRAWN', reason?: string): Promise<void> {
    if (reason !== undefined) await q.run(`UPDATE modifications SET status=?, reason=? WHERE id=?`, status, reason, id);
    else await q.run(`UPDATE modifications SET status=? WHERE id=?`, status, id);
  },
  async insertModification(bookingId: number, date: string, start: number, end: number, now: number): Promise<void> {
    await q.run(`INSERT INTO modifications(booking_id,new_date,new_start,new_end,status,created_at) VALUES (?,?,?,?,'PENDING',?)`, bookingId, date, start, end, now);
  },

  // ----- Perfil -----
  findUser: (id: number) => q.get<UserRow>(`SELECT * FROM users WHERE id=?`, id),
  profileOf: (id: number) => q.get<PublicProfile>(`SELECT id,name,email,phone,email_verified FROM users WHERE id=?`, id),
  async pendingEmail(userId: number, now: number): Promise<string | undefined> {
    return (await q.get<{ new_email: string }>(`SELECT new_email FROM email_changes WHERE user_id=? AND used=0 AND expires_at>? ORDER BY seq DESC LIMIT 1`, userId, now))?.new_email;
  },
  async insertEmailChange(token: string, userId: number, newEmail: string, expiresAt: number): Promise<void> {
    await q.run(`INSERT INTO email_changes(token,user_id,new_email,expires_at) VALUES (?,?,?,?)`, token, userId, newEmail, expiresAt);
  },
  async setName(userId: number, name: string): Promise<void> {
    await q.run(`UPDATE users SET name=? WHERE id=?`, name, userId);
  },
  async setPhone(userId: number, phone: string): Promise<void> {
    await q.run(`UPDATE users SET phone=? WHERE id=?`, phone, userId);
  },

  // ----- Avisos -----
  notificationsOf: (userId: number) => q.all<{ id: number; at: number; type: string; title: string; body: string; read: number; bookingId: number | null }>(
    `SELECT id,at,type,title,body,read,booking_id AS "bookingId" FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 100`, userId),
  async markAllRead(userId: number): Promise<void> {
    await q.run(`UPDATE notifications SET read=1 WHERE user_id=?`, userId);
  },
  async markRead(id: number, userId: number): Promise<void> {
    await q.run(`UPDATE notifications SET read=1 WHERE id=? AND user_id=?`, id, userId);
  },
  async unreadCount(userId: number): Promise<number> {
    return (await q.get<{ c: number }>(`SELECT COUNT(*) AS c FROM notifications WHERE user_id=? AND read=0`, userId))!.c;
  },
};
