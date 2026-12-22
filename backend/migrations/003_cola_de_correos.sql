-- Cola de correos para el trabajador de envío: reintentos con espera creciente y reclamo seguro entre procesos.
ALTER TABLE outbox ADD COLUMN IF NOT EXISTS next_attempt_at BIGINT NOT NULL DEFAULT 0;
ALTER TABLE outbox ADD COLUMN IF NOT EXISTS claimed_at BIGINT;
-- Los correos que quedaron pendientes antes de esta migración se reintentan de inmediato
UPDATE outbox SET next_attempt_at = 0 WHERE status = 'PENDING';
