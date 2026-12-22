// Datos semilla de QA (Fase 2) y recurso de pruebas protegido por TEST_MODE (deshabilitado en producción).
import { Router } from 'express';
import { MIN, ApiError, bad, clock, normName, parseLimaLocal, isoLocal, limaMs } from './core';
import { q, wipeAll, tx } from './db';
import { hashPassword, randomToken } from './auth';
import { engineState } from './engine';
import { mailState } from './notify';
import { sweep } from './sweep';
import { config } from './config';
import { newCode } from './views';
import { syncAttention } from './rules';

export const SEED_PASSWORD = 'Clave2026!';

export async function seed(kind: 'base' | 'empty' = 'base') {
  await wipeAll();
  if (kind === 'empty') return;
  const now = clock.now();
  const hash = hashPassword(SEED_PASSWORD);
  await q.run(`INSERT INTO establishment(id,name,created_at) VALUES (1,'Salón GlamTime',?)`, now);
  const user = async (role: string, name: string, email: string, phone: string, active = 1, pw = hash) =>
    Number((await q.run(
      `INSERT INTO users(role,name,email,phone,pass_hash,email_verified,active,consent_at,consent_version,created_at) VALUES (?,?,?,?,?,1,?,?,'v1.0',?)`,
      role, name, email, phone, pw, active, now, now)).lastInsertRowid);
  await user('OWNER', 'Marta Salazar Díaz', 'marta.salazar@glamtime.pe', '987654321');
  await user('ADMIN', 'Rosa Quispe', 'rosa.quispe@glamtime.pe', '987000111', 1, hashPassword('Rosa2026!'));
  await user('ADMIN', 'Pedro Vega', 'pedro.vega@glamtime.pe', '987000222', 0, hashPassword('Pedro2026!'));
  await user('CLIENT', 'Ana Pérez Ruiz', 'ana.perez@dominio.com', '987654321');
  await user('CLIENT', 'Luis Mendoza', 'luis.mendoza@dominio.com', '976543210');
  const svc = async (n: string, d: string, m: number, a = 1) => await q.run(`INSERT INTO services(name,description,min_duration,active) VALUES (?,?,?,?)`, n, d, m, a);
  await svc('Corte', 'Corte de cabello', 30);
  await svc('Tinte', 'Tinte completo', 60);
  await svc('Peinado', 'Peinado de evento', 90);
  await svc('Manicure', 'Manicure clásico', 30, 0);
  for (let d = 0; d <= 6; d++) await q.run(`INSERT INTO weekly_hours(dow,open,spans) VALUES (?,?,?)`, d, d === 0 ? 0 : 1, d === 0 ? '[]' : '[[540,1140]]');
  for (const n of ['Ana', 'Rosa', 'Lucía']) await q.run(`INSERT INTO specialists(name,active) VALUES (?,1)`, n);
}

const TEST = config.testMode;
export const router = Router();

router.use((_req, _res, next) => {
  if (!TEST) throw new ApiError(404, 'NOT_FOUND', 'No encontrado.');
  next();
});

router.post('/reset', async (req, res) => {
  clock.reset();
  engineState.delayMs = 0;
  mailState.down = false;
  await seed(req.body?.seed === 'empty' ? 'empty' : 'base');
  clock.set(parseLimaLocal(req.body?.now ?? '2026-12-15T08:00:00'));
  res.json({ ok: true, now: isoLocal(clock.now()) });
});
router.post('/clock', async (req, res) => {
  if (req.body?.reset) clock.reset(); else clock.set(parseLimaLocal(String(req.body?.now)));
  await sweep();
  res.json({ now: isoLocal(clock.now()) });
});
router.post('/advance', async (req, res) => {
  clock.advance(Number(req.body?.seconds ?? 0) * 1000);
  await sweep();
  res.json({ now: isoLocal(clock.now()) });
});
router.post('/sweep', async (_req, res) => { await sweep(); res.json({ ok: true }); });
router.post('/mail-down', (req, res) => { mailState.down = !!req.body?.down; res.json({ down: mailState.down }); });
router.post('/engine-delay', (req, res) => { engineState.delayMs = Number(req.body?.ms ?? 0); res.json({ ms: engineState.delayMs }); });
router.get('/outbox', async (req, res) => {
  const w: string[] = [], p: unknown[] = [];
  if (req.query.to) { w.push('to_email=?'); p.push(String(req.query.to).toLowerCase()); }
  if (req.query.kind) { w.push('kind=?'); p.push(String(req.query.kind)); }
  res.json(await q.all(`SELECT id,to_email AS "to",subject,body,kind,link,status,attempts,error,created_at AS createdAt FROM outbox ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY id`, ...p));
});
router.get('/tokens', async (req, res) => {
  // Último enlace de un tipo para un correo (invitaciones, verificación, etc.), para automatizar los flujos por correo
  const email = String(req.query.email ?? '').toLowerCase();
  const kind = String(req.query.kind ?? '');
  if (kind === 'invite') return void res.json(await q.all(`SELECT * FROM invitations WHERE email=? ORDER BY id DESC`, email));
  if (kind === 'email_change') return void res.json(await q.all(`SELECT token,new_email,expires_at FROM email_changes ORDER BY seq DESC`));
  const u = await q.get(`SELECT id FROM users WHERE email=?`, email);
  res.json(u ? await q.all(`SELECT * FROM tokens WHERE user_id=? AND kind=? ORDER BY seq DESC`, u.id, kind) : []);
});
router.post('/expire-token', async (req, res) => {
  const { kind, token } = req.body ?? {};
  if (kind === 'invite') await q.run(`UPDATE invitations SET expires_at=? WHERE token=?`, Number(req.body.expiresAt), token);
  else if (kind === 'email_change') await q.run(`UPDATE email_changes SET expires_at=? WHERE token=?`, Number(req.body.expiresAt), token);
  else await q.run(`UPDATE tokens SET expires_at=? WHERE token=?`, Number(req.body.expiresAt), token);
  res.json({ ok: true });
});

/** Crea una reserva directamente (sin validar reglas) para preparar escenarios de la Fase 2. */
router.post('/bookings', async (req, res) => {
  const b = req.body ?? {};
  const u = await q.get(`SELECT * FROM users WHERE email=?`, String(b.userEmail).toLowerCase());
  const s = await q.get(`SELECT * FROM services WHERE LOWER(name)=LOWER(?)`, b.service);
  if (!u || !s) throw bad('SEED', 'Usuario o servicio inexistente.');
  const sp = b.specialist ? await q.get(`SELECT * FROM specialists WHERE name=?`, b.specialist) : null;
  const isSelf = !b.beneficiary || normName(b.beneficiary) === normName(u.name);
  const name = isSelf ? u.name : String(b.beneficiary);
  const now = clock.now();
  const id = Number((await q.run(
    `INSERT INTO bookings(code,user_id,service_id,date,start_min,end_min,is_self,beneficiary_name,beneficiary_norm,status,specialist_id,needs_attention,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    b.code ?? await newCode(), u.id, s.id, b.date, b.start, b.end, isSelf ? 1 : 0, name, normName(name), b.status ?? 'CONFIRMED', sp?.id ?? null, b.needsAttention ? 1 : 0, now, now)).lastInsertRowid);
  res.status(201).json({ id, code: (await q.get(`SELECT code FROM bookings WHERE id=?`, id))!.code });
});
router.post('/hold', async (req, res) => {
  // Bloqueo directo de un cliente (para simular a "otro cliente" tomando cupos)
  const b = req.body ?? {};
  const u = (await q.get(`SELECT * FROM users WHERE email=?`, String(b.userEmail).toLowerCase()))!;
  const s = (await q.get(`SELECT * FROM services WHERE LOWER(name)=LOWER(?)`, b.service))!;
  const now = clock.now();
  await q.run(`DELETE FROM holds WHERE user_id=?`, u.id);
  await q.run(
    `INSERT INTO holds(user_id,service_id,date,start_min,end_min,beneficiary_name,beneficiary_norm,is_self,created_at,expires_at) VALUES (?,?,?,?,?,?,?,1,?,?)`,
    u.id, s.id, b.date, b.start, b.end, u.name, normName(u.name), now - (b.ageSeconds ?? 0) * 1000, now - (b.ageSeconds ?? 0) * 1000 + 10 * MIN);
  res.status(201).json({ ok: true });
});
router.post('/sync-attention', async (_req, res) => { await syncAttention(); res.json({ ok: true }); });
router.get('/db/:table', async (req, res) => {
  const t = req.params.table;
  if (!/^[a-z_]+$/.test(t)) throw bad('SEED', 'Tabla inválida.');
  res.json(await q.all(`SELECT * FROM ${t}`));
});

void tx; void randomToken; void limaMs;
