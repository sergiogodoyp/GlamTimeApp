-- Esquema inicial de GlamTime (v1.4).
-- Es idempotente (IF NOT EXISTS): en una base creada antes de existir las migraciones solo queda registrada como aplicada.

CREATE TABLE IF NOT EXISTS establishment (id BIGINT PRIMARY KEY, name TEXT NOT NULL, created_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('OWNER','ADMIN','CLIENT')),
  name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, phone TEXT NOT NULL,
  pass_hash TEXT NOT NULL, email_verified BIGINT NOT NULL DEFAULT 0, active BIGINT NOT NULL DEFAULT 1,
  consent_at BIGINT, consent_version TEXT, created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id BIGINT NOT NULL, created_at BIGINT NOT NULL, last_activity BIGINT NOT NULL,
  revoked BIGINT NOT NULL DEFAULT 0, revoked_reason TEXT
);
CREATE TABLE IF NOT EXISTS login_attempts (email TEXT PRIMARY KEY, fails BIGINT NOT NULL DEFAULT 0, locked_until BIGINT);
CREATE TABLE IF NOT EXISTS tokens (
  token TEXT PRIMARY KEY, kind TEXT NOT NULL, user_id BIGINT, expires_at BIGINT NOT NULL, used BIGINT NOT NULL DEFAULT 0, seq BIGSERIAL
);
CREATE TABLE IF NOT EXISTS invitations (
  id SERIAL PRIMARY KEY, email TEXT NOT NULL, token TEXT NOT NULL, expires_at BIGINT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING', created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS email_changes (
  token TEXT PRIMARY KEY, user_id BIGINT NOT NULL, new_email TEXT NOT NULL, expires_at BIGINT NOT NULL, used BIGINT NOT NULL DEFAULT 0, seq BIGSERIAL
);
CREATE TABLE IF NOT EXISTS services (
  id SERIAL PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  min_duration BIGINT NOT NULL, active BIGINT NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_services_name ON services (LOWER(name));
CREATE TABLE IF NOT EXISTS weekly_hours (dow BIGINT PRIMARY KEY, open BIGINT NOT NULL, spans TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS config_seq (id SERIAL PRIMARY KEY, at BIGINT);
CREATE TABLE IF NOT EXISTS special_dates (id SERIAL PRIMARY KEY, date TEXT NOT NULL, spans TEXT NOT NULL, seq BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS blocks (
  id SERIAL PRIMARY KEY, date_from TEXT NOT NULL, date_to TEXT NOT NULL,
  start_min BIGINT, end_min BIGINT, reason TEXT, seq BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS specialists (
  id SERIAL PRIMARY KEY, name TEXT NOT NULL, active BIGINT NOT NULL DEFAULT 1, schedule TEXT
);
CREATE TABLE IF NOT EXISTS absences (
  id SERIAL PRIMARY KEY, specialist_id BIGINT NOT NULL, date TEXT NOT NULL, start_min BIGINT, end_min BIGINT, reason TEXT
);
CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY, code TEXT NOT NULL UNIQUE, user_id BIGINT NOT NULL, service_id BIGINT NOT NULL,
  date TEXT NOT NULL, start_min BIGINT NOT NULL, end_min BIGINT NOT NULL,
  is_self BIGINT NOT NULL DEFAULT 1, beneficiary_name TEXT NOT NULL, beneficiary_norm TEXT NOT NULL,
  status TEXT NOT NULL, specialist_id BIGINT, needs_attention BIGINT NOT NULL DEFAULT 0,
  reason TEXT, cancelled_by TEXT, idem_key TEXT, created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_book_date ON bookings(date, status);
CREATE TABLE IF NOT EXISTS modifications (
  id SERIAL PRIMARY KEY, booking_id BIGINT NOT NULL, new_date TEXT NOT NULL, new_start BIGINT NOT NULL,
  new_end BIGINT NOT NULL, status TEXT NOT NULL DEFAULT 'PENDING', reason TEXT, created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS holds (
  id SERIAL PRIMARY KEY, user_id BIGINT NOT NULL UNIQUE, service_id BIGINT NOT NULL, date TEXT NOT NULL,
  start_min BIGINT NOT NULL, end_min BIGINT NOT NULL, beneficiary_name TEXT NOT NULL, beneficiary_norm TEXT NOT NULL,
  is_self BIGINT NOT NULL DEFAULT 1, modify_booking_id BIGINT, created_at BIGINT NOT NULL, expires_at BIGINT NOT NULL,
  notified BIGINT NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY, user_id BIGINT NOT NULL, at BIGINT NOT NULL, type TEXT NOT NULL,
  title TEXT NOT NULL, body TEXT NOT NULL, read BIGINT NOT NULL DEFAULT 0, booking_id BIGINT
);
CREATE TABLE IF NOT EXISTS outbox (
  id SERIAL PRIMARY KEY, to_email TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, kind TEXT NOT NULL,
  link TEXT, status TEXT NOT NULL DEFAULT 'PENDING', attempts BIGINT NOT NULL DEFAULT 0, error TEXT, created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS history (
  id SERIAL PRIMARY KEY, entity TEXT NOT NULL, entity_id BIGINT NOT NULL, at BIGINT NOT NULL,
  by_user BIGINT, by_name TEXT, from_value TEXT, to_value TEXT, reason TEXT, detail TEXT
);
CREATE INDEX IF NOT EXISTS ix_hist ON history(entity, entity_id);
ALTER TABLE tokens ADD COLUMN IF NOT EXISTS seq BIGSERIAL;
ALTER TABLE email_changes ADD COLUMN IF NOT EXISTS seq BIGSERIAL;
