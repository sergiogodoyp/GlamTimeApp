-- Índices para las consultas más frecuentes (sesiones, bloqueos vencidos, reservas por cuenta, avisos y correos pendientes).
CREATE INDEX IF NOT EXISTS ix_book_user ON bookings(user_id, status);
CREATE INDEX IF NOT EXISTS ix_holds_exp ON holds(expires_at);
CREATE INDEX IF NOT EXISTS ix_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS ix_notif_user ON notifications(user_id, id);
CREATE INDEX IF NOT EXISTS ix_mod_booking ON modifications(booking_id, status);
CREATE INDEX IF NOT EXISTS ix_outbox_pending ON outbox(id) WHERE status = 'PENDING';
