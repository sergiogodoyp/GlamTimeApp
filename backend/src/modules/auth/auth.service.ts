// Reglas de negocio de la autenticación (registro, sesión, verificación, recuperación, invitaciones).
// No conoce HTTP ni escribe SQL: usa el repositorio y devuelve datos listos para responder.
import { ApiError, M, MIN, bad, clock, conflict } from '../../core';
import { tx, hist } from '../../db';
import { createSession, hashPassword, randomToken, revokeSessions, verifyPassword } from '../../auth';
import { BASE_URL, sendMail } from '../../notify';
import type { InvitationRow, UserRow, UserView } from '../../types';
import { authRepo } from './auth.repository';
import {
  parseAcceptInvite, parseEmail, parseLogin, parseNewPassword, parseRegister, parseRegisterEstablishment, parseToken,
} from './auth.validation';

export const CONSENT_VERSION = 'v1.0';
const HOUR = 60 * MIN;
const MAX_FAILS = 5;

export const userView = (u: UserRow): UserView => ({ id: u.id, role: u.role, name: u.name, email: u.email, phone: u.phone, verified: !!u.email_verified });
export const emailTaken = authRepo.emailTaken;

export async function issueVerification(userId: number, email: string): Promise<string> {
  const token = randomToken();
  await authRepo.insertToken(token, 'verify', userId, clock.now() + 24 * HOUR);
  const link = `${BASE_URL}/verificar?token=${token}`;
  await sendMail(email, 'GlamTime: verifica tu correo', `Verifica tu correo con este enlace (vence en 24 horas): ${link}`, 'verify', link);
  return token;
}

/** Valida un token de un solo uso: existe, no se usó y no venció. */
function usableToken<T extends { used: number; expires_at: number } | undefined>(t: T, invalidMsg: string, expiredExtra?: Record<string, unknown>) {
  if (!t || t.used) throw bad('TOKEN_INVALID', invalidMsg);
  if (t.expires_at < clock.now()) throw new ApiError(410, 'TOKEN_EXPIRED', 'El enlace está vencido.', expiredExtra);
  return t;
}

export const authService = {
  async establishmentStatus() {
    const e = await authRepo.establishmentName();
    return { registered: !!e, name: e?.name ?? null };
  },

  async registerEstablishment(body: unknown) {
    if (await authRepo.establishmentExists()) throw conflict('ESTABLISHMENT_EXISTS', 'El establecimiento ya está registrado.');
    const d = parseRegisterEstablishment(body);
    const out = await tx(async () => {
      if (await authRepo.emailTaken(d.email)) throw conflict('EMAIL_TAKEN', 'Ese correo ya está registrado.');
      const now = clock.now();
      await authRepo.createEstablishment(d.establishmentName, now);
      const id = await authRepo.insertUser({ role: 'OWNER', name: d.name, email: d.email, phone: d.phone, passHash: hashPassword(d.password), emailVerified: false, consentVersion: CONSENT_VERSION, now });
      await issueVerification(id, d.email);
      return { id, token: await createSession(id) };
    });
    return { token: out.token, user: userView((await authRepo.findUserById(out.id))!) };
  },

  async registerClient(body: unknown) {
    const d = parseRegister(body);
    const out = await tx(async () => {
      if (await authRepo.emailTaken(d.email)) throw conflict('EMAIL_TAKEN', 'Ese correo ya está registrado.', { actions: ['login', 'forgot-password'] });
      // El rol del registro público es siempre CLIENT (CA-05): cualquier "role" del payload se ignora.
      const id = await authRepo.insertUser({ role: 'CLIENT', name: d.name, email: d.email, phone: d.phone, passHash: hashPassword(d.password), emailVerified: false, consentVersion: CONSENT_VERSION, now: clock.now() });
      await issueVerification(id, d.email);
      return { id, token: await createSession(id) };
    });
    return { token: out.token, user: userView((await authRepo.findUserById(out.id))!) };
  },

  async login(body: unknown) {
    const { email, password } = parseLogin(body);
    const now = clock.now();
    const att = await authRepo.findAttempt(email);
    if (att?.locked_until && att.locked_until > now) throw new ApiError(429, 'LOCKED', M.M02);
    if (att?.locked_until && att.locked_until <= now) await authRepo.resetAttempt(email);
    const u = await authRepo.findUserByEmail(email);
    if (!u || !verifyPassword(password, u.pass_hash)) {
      const fails = (await authRepo.failCount(email)) + 1;
      const lock = fails >= MAX_FAILS ? now + 15 * MIN : null;
      await authRepo.saveAttempt(email, fails, lock);
      if (lock) throw new ApiError(429, 'LOCKED', M.M02);
      throw new ApiError(401, 'INVALID_CREDENTIALS', M.M01);
    }
    if (!u.active) throw new ApiError(403, 'ACCOUNT_DISABLED', 'Tu cuenta está desactivada.');
    await authRepo.clearAttempts(email);
    return { token: await createSession(u.id), user: userView(u) };
  },

  async logout(userId: number) {
    await revokeSessions(userId); // invalida el token y libera el bloqueo temporal (HU-010 CA-10)
  },

  async me(userId: number) {
    const u = (await authRepo.findUserById(userId))!;
    return { user: userView(u), unread: await authRepo.unreadCount(u.id) };
  },

  async verifyEmail(body: unknown) {
    const t = usableToken(await authRepo.findToken(parseToken(body), 'verify'), 'El enlace no es válido.', { canResend: true });
    await authRepo.markTokenUsed(t.token);
    await authRepo.setEmailVerified(t.user_id!);
  },

  async resendVerification(user: { id: number; email: string; verified: boolean }) {
    if (user.verified) return { ok: true, alreadyVerified: true };
    await issueVerification(user.id, user.email);
    return { ok: true };
  },

  async forgotPassword(body: unknown) {
    const u = await authRepo.findUserByEmail(parseEmail(body));
    if (u && u.role === 'CLIENT' && u.active) {
      const token = randomToken();
      await authRepo.insertToken(token, 'reset', u.id, clock.now() + 30 * MIN);
      const link = `${BASE_URL}/restablecer?token=${token}`;
      await sendMail(u.email, 'GlamTime: restablece tu contraseña', `Restablece tu contraseña con este enlace de un solo uso (vence en 30 minutos): ${link}`, 'reset', link);
    }
    return { message: M.M04 }; // mismo mensaje exista o no el correo; no aplica a administradores
  },

  async resetPassword(body: unknown) {
    const t = usableToken(await authRepo.findToken(parseToken(body), 'reset'), 'El enlace no es válido o ya se usó.');
    const password = parseNewPassword(body);
    await tx(async () => {
      await authRepo.markTokenUsed(t.token);
      await authRepo.setPasswordHash(t.user_id!, hashPassword(password));
      await revokeSessions(t.user_id!, 'password_reset'); // cierra todas las sesiones
      await hist('user', t.user_id!, null, null, 'Contraseña restablecida');
    });
  },

  async inviteByToken(token: string): Promise<InvitationRow> {
    const inv = await authRepo.findInvitation(token);
    if (!inv || inv.status !== 'PENDING') throw bad('INVITE_INVALID', 'La invitación no es válida o fue revocada.');
    if (inv.expires_at < clock.now()) throw new ApiError(410, 'INVITE_EXPIRED', 'El enlace está vencido.');
    return inv;
  },

  async acceptInvite(body: unknown) {
    const inv = await this.inviteByToken(parseToken(body)); // primero la invitación, después los campos
    const d = parseAcceptInvite(body);
    const id = await tx(async () => {
      if (await authRepo.findUserByEmail(inv.email)) throw conflict('EMAIL_TAKEN', 'Ese correo ya tiene una cuenta.');
      const uid = await authRepo.insertUser({ role: 'ADMIN', name: d.name, email: inv.email, phone: d.phone, passHash: hashPassword(d.password), emailVerified: true, now: clock.now() });
      await authRepo.markInvitationAccepted(inv.id);
      return uid;
    });
    return { token: await createSession(id), user: userView((await authRepo.findUserById(id))!) };
  },

  async verifyEmailChange(body: unknown) {
    const t = usableToken(await authRepo.findEmailChange(parseToken(body)), 'El enlace no es válido.');
    await tx(async () => {
      if (await authRepo.emailTaken(t.new_email, t.user_id)) throw conflict('EMAIL_TAKEN', M.M16); // se rechaza también al verificar
      const old = (await authRepo.emailOf(t.user_id)) ?? null;
      await authRepo.changeEmail(t.user_id, t.new_email);
      await authRepo.markEmailChangeUsed(t.token);
      await hist('user', t.user_id, { id: t.user_id, name: 'Cliente' }, old, t.new_email, 'Cambio de correo verificado');
    });
  },
};

