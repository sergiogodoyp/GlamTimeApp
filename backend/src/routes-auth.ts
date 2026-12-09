import { Router } from 'express';
import { ApiError, M, MIN, bad, clock, conflict, normEmail, normPhone, validEmail, validPassword, validPersonName } from './core';
import { q, tx, hist } from './db';
import {
  createSession, hashPassword, randomToken, requireAuth, revokeSessions, verifyPassword,
} from './auth';
import { BASE_URL, sendMail } from './notify';

export const router = Router();
export const CONSENT_VERSION = 'v1.0';
const HOUR = 60 * MIN;

export async function emailTaken(email: string, exceptUserId?: number): Promise<boolean> {
  if (await q.get(`SELECT 1 FROM users WHERE email=? AND id<>?`, email, exceptUserId ?? -1)) return true;
  return !!await q.get(`SELECT 1 FROM invitations WHERE email=? AND status='PENDING'`, email);
}

export async function issueVerification(userId: number, email: string) {
  const token = randomToken();
  await q.run(`INSERT INTO tokens(token,kind,user_id,expires_at) VALUES (?,?,?,?)`, token, 'verify', userId, clock.now() + 24 * HOUR);
  const link = `${BASE_URL}/verificar?token=${token}`;
  await sendMail(email, 'GlamTime: verifica tu correo', `Verifica tu correo con este enlace (vence en 24 horas): ${link}`, 'verify', link);
  return token;
}

function validateAccountFields(b: any, fields: Record<string, string>) {
  const name = validPersonName(b.name);
  if (!name) fields.name = 'Ingresa un nombre válido (2 a 100 letras).';
  const email = normEmail(b.email);
  if (!validEmail(email)) fields.email = 'Ingresa un correo válido.';
  const phone = normPhone(b.phone);
  if (!phone) fields.phone = 'Ingresa un celular de 9 dígitos que empiece con 9.';
  if (!validPassword(b.password)) fields.password = 'La contraseña debe tener entre 8 y 64 caracteres.';
  if (b.acceptTerms !== true) fields.acceptTerms = 'Debes aceptar los términos y la política de datos personales.';
  return { name: name ?? '', email, phone: phone ?? '' };
}
const fieldErr = (fields: Record<string, string>) => bad('VALIDATION', 'Revisa los datos ingresados.', { fields });

const userView = (u: any) => ({ id: u.id, role: u.role, name: u.name, email: u.email, phone: u.phone, verified: !!u.email_verified });

// ---------- Registro del establecimiento (HU-022) ----------
router.get('/establishment', async (_req, res) => {
  const e = await q.get(`SELECT name FROM establishment LIMIT 1`);
  res.json({ registered: !!e, name: e?.name ?? null });
});
router.post('/establishment', async (req, res) => {
  if (await q.get(`SELECT 1 FROM establishment`)) throw conflict('ESTABLISHMENT_EXISTS', 'El establecimiento ya está registrado.');
  const b = req.body ?? {};
  const fields: Record<string, string> = {};
  if (typeof b.establishmentName !== 'string' || b.establishmentName.trim().length < 2) fields.establishmentName = 'Ingresa el nombre del establecimiento.';
  const d = validateAccountFields(b, fields);
  if (Object.keys(fields).length) throw fieldErr(fields);
  const out = await tx(async () => {
    if (await emailTaken(d.email)) throw conflict('EMAIL_TAKEN', 'Ese correo ya está registrado.');
    const now = clock.now();
    await q.run(`INSERT INTO establishment(id,name,created_at) VALUES (1,?,?)`, b.establishmentName.trim(), now);
    const id = Number((await q.run(
      `INSERT INTO users(role,name,email,phone,pass_hash,email_verified,active,consent_at,consent_version,created_at) VALUES ('OWNER',?,?,?,?,0,1,?,?,?)`,
      d.name, d.email, d.phone, hashPassword(b.password), now, CONSENT_VERSION, now)).lastInsertRowid);
    await issueVerification(id, d.email);
    return { id, token: await createSession(id) };
  });
  const u = await q.get(`SELECT * FROM users WHERE id=?`, out.id);
  res.status(201).json({ token: out.token, user: userView(u) });
});

// ---------- Registro de cliente (HU-001) ----------
router.post('/auth/register', async (req, res) => {
  const b = req.body ?? {};
  const fields: Record<string, string> = {};
  const d = validateAccountFields(b, fields);
  if (Object.keys(fields).length) throw fieldErr(fields);
  const out = await tx(async () => {
    if (await emailTaken(d.email))
      throw conflict('EMAIL_TAKEN', 'Ese correo ya está registrado.', { actions: ['login', 'forgot-password'] });
    const now = clock.now();
    // El rol del registro público es siempre CLIENT (CA-05): cualquier "role" del payload se ignora.
    const id = Number((await q.run(
      `INSERT INTO users(role,name,email,phone,pass_hash,email_verified,active,consent_at,consent_version,created_at) VALUES ('CLIENT',?,?,?,?,0,1,?,?,?)`,
      d.name, d.email, d.phone, hashPassword(b.password), now, CONSENT_VERSION, now)).lastInsertRowid);
    await issueVerification(id, d.email);
    return { id, token: await createSession(id) };
  });
  res.status(201).json({ token: out.token, user: userView(await q.get(`SELECT * FROM users WHERE id=?`, out.id)) });
});

// ---------- Inicio y cierre de sesión (HU-002) ----------
router.post('/auth/login', async (req, res) => {
  const email = normEmail(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const now = clock.now();
  const att = await q.get(`SELECT * FROM login_attempts WHERE email=?`, email);
  if (att?.locked_until && att.locked_until > now) throw new ApiError(429, 'LOCKED', M.M02);
  if (att?.locked_until && att.locked_until <= now) await q.run(`UPDATE login_attempts SET fails=0, locked_until=NULL WHERE email=?`, email);
  const u = await q.get(`SELECT * FROM users WHERE email=?`, email);
  const ok = !!u && verifyPassword(password, u.pass_hash);
  if (!ok) {
    const fails = ((await q.get(`SELECT fails FROM login_attempts WHERE email=?`, email))?.fails ?? 0) + 1;
    const lock = fails >= 5 ? now + 15 * MIN : null;
    await q.run(`INSERT INTO login_attempts(email,fails,locked_until) VALUES (?,?,?) ON CONFLICT(email) DO UPDATE SET fails=excluded.fails, locked_until=excluded.locked_until`, email, fails, lock);
    if (lock) throw new ApiError(429, 'LOCKED', M.M02);
    throw new ApiError(401, 'INVALID_CREDENTIALS', M.M01);
  }
  if (!u.active) throw new ApiError(403, 'ACCOUNT_DISABLED', 'Tu cuenta está desactivada.');
  await q.run(`DELETE FROM login_attempts WHERE email=?`, email);
  res.json({ token: await createSession(u.id), user: userView(u) });
});
router.post('/auth/logout', requireAuth, async (req, res) => {
  await revokeSessions(req.user!.id); // invalida el token y libera el bloqueo temporal (HU-010 CA-10)
  res.json({ ok: true });
});
router.get('/auth/me', requireAuth, async (req, res) => {
  const u = await q.get(`SELECT * FROM users WHERE id=?`, req.user!.id);
  const unread = (await q.get(`SELECT COUNT(*) AS c FROM notifications WHERE user_id=? AND read=0`, u.id))!.c;
  res.json({ user: userView(u), unread });
});

// ---------- Verificación de correo ----------
router.post('/auth/verify', async (req, res) => {
  const t = await q.get(`SELECT * FROM tokens WHERE token=? AND kind='verify'`, String(req.body?.token ?? ''));
  if (!t || t.used) throw bad('TOKEN_INVALID', 'El enlace no es válido.');
  if (t.expires_at < clock.now()) throw new ApiError(410, 'TOKEN_EXPIRED', 'El enlace está vencido.', { canResend: true });
  await q.run(`UPDATE tokens SET used=1 WHERE token=?`, t.token);
  await q.run(`UPDATE users SET email_verified=1 WHERE id=?`, t.user_id);
  res.json({ ok: true });
});
router.post('/auth/resend-verification', requireAuth, async (req, res) => {
  if (req.user!.verified) return void res.json({ ok: true, alreadyVerified: true });
  await issueVerification(req.user!.id, req.user!.email);
  res.json({ ok: true });
});

// ---------- Recuperación de contraseña (HU-003) ----------
router.post('/auth/forgot', async (req, res) => {
  const email = normEmail(req.body?.email);
  const u = await q.get(`SELECT * FROM users WHERE email=?`, email);
  if (u && u.role === 'CLIENT' && u.active) {
    const token = randomToken();
    await q.run(`INSERT INTO tokens(token,kind,user_id,expires_at) VALUES (?,?,?,?)`, token, 'reset', u.id, clock.now() + 30 * MIN);
    const link = `${BASE_URL}/restablecer?token=${token}`;
    await sendMail(u.email, 'GlamTime: restablece tu contraseña', `Restablece tu contraseña con este enlace de un solo uso (vence en 30 minutos): ${link}`, 'reset', link);
  }
  res.json({ message: M.M04 }); // mismo mensaje exista o no el correo; no aplica a administradores
});
router.post('/auth/reset', async (req, res) => {
  const t = await q.get(`SELECT * FROM tokens WHERE token=? AND kind='reset'`, String(req.body?.token ?? ''));
  if (!t || t.used) throw bad('TOKEN_INVALID', 'El enlace no es válido o ya se usó.');
  if (t.expires_at < clock.now()) throw new ApiError(410, 'TOKEN_EXPIRED', 'El enlace está vencido.');
  if (!validPassword(req.body?.password)) throw fieldErr({ password: 'La contraseña debe tener entre 8 y 64 caracteres.' });
  await tx(async () => {
    await q.run(`UPDATE tokens SET used=1 WHERE token=?`, t.token);
    await q.run(`UPDATE users SET pass_hash=? WHERE id=?`, hashPassword(req.body.password), t.user_id);
    await revokeSessions(t.user_id, 'password_reset'); // cierra todas las sesiones
    await hist('user', t.user_id, null, null, 'Contraseña restablecida');
  });
  res.json({ ok: true });
});

// ---------- Invitación de administradores: aceptar (HU-023) ----------
async function inviteByToken(token: string) {
  const inv = await q.get(`SELECT * FROM invitations WHERE token=?`, token);
  if (!inv || inv.status !== 'PENDING') throw bad('INVITE_INVALID', 'La invitación no es válida o fue revocada.');
  if (inv.expires_at < clock.now()) throw new ApiError(410, 'INVITE_EXPIRED', 'El enlace está vencido.');
  return inv;
}
router.get('/auth/invite/:token', async (req, res) => {
  const inv = await inviteByToken(req.params.token);
  res.json({ email: inv.email });
});
router.post('/auth/accept-invite', async (req, res) => {
  const inv = await inviteByToken(String(req.body?.token ?? ''));
  const fields: Record<string, string> = {};
  const name = validPersonName(req.body?.name);
  if (!name) fields.name = 'Ingresa un nombre válido.';
  if (!validPassword(req.body?.password)) fields.password = 'La contraseña debe tener entre 8 y 64 caracteres.';
  let phone = '';
  if (req.body?.phone) { phone = normPhone(req.body.phone) ?? ''; if (!phone) fields.phone = 'Celular inválido.'; }
  if (Object.keys(fields).length) throw fieldErr(fields);
  const id = await tx(async () => {
    if (await q.get(`SELECT 1 FROM users WHERE email=?`, inv.email)) throw conflict('EMAIL_TAKEN', 'Ese correo ya tiene una cuenta.');
    const uid = Number((await q.run(
      `INSERT INTO users(role,name,email,phone,pass_hash,email_verified,active,created_at) VALUES ('ADMIN',?,?,?,?,1,1,?)`,
      name, inv.email, phone, hashPassword(req.body.password), clock.now())).lastInsertRowid);
    await q.run(`UPDATE invitations SET status='ACCEPTED' WHERE id=?`, inv.id);
    return uid;
  });
  res.status(201).json({ token: await createSession(id), user: userView(await q.get(`SELECT * FROM users WHERE id=?`, id)) });
});

// ---------- Verificación de cambio de correo (HU-026) ----------
router.post('/auth/verify-email-change', async (req, res) => {
  const t = await q.get(`SELECT * FROM email_changes WHERE token=?`, String(req.body?.token ?? ''));
  if (!t || t.used) throw bad('TOKEN_INVALID', 'El enlace no es válido.');
  if (t.expires_at < clock.now()) throw new ApiError(410, 'TOKEN_EXPIRED', 'El enlace está vencido.');
  await tx(async () => {
    if (await emailTaken(t.new_email, t.user_id)) throw conflict('EMAIL_TAKEN', M.M16); // se rechaza también al verificar
    const old = (await q.get(`SELECT email FROM users WHERE id=?`, t.user_id))!.email;
    await q.run(`UPDATE users SET email=?, email_verified=1 WHERE id=?`, t.new_email, t.user_id);
    await q.run(`UPDATE email_changes SET used=1 WHERE token=?`, t.token);
    await hist('user', t.user_id, { id: t.user_id, name: 'Cliente' }, old, t.new_email, 'Cambio de correo verificado');
  });
  res.json({ ok: true });
});
