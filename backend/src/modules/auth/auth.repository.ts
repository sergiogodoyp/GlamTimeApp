// Acceso a datos del módulo de autenticación: aquí vive todo el SQL (las rutas y el servicio no escriben consultas).
import { q } from '../../db';
import type { EmailChangeRow, InvitationRow, LoginAttemptRow, Role, TokenRow, UserRow } from '../../types';

export const authRepo = {
  // ----- Establecimiento -----
  async establishmentName(): Promise<{ name: string } | undefined> {
    return q.get<{ name: string }>(`SELECT name FROM establishment LIMIT 1`);
  },
  async establishmentExists(): Promise<boolean> {
    return !!(await q.get(`SELECT 1 FROM establishment`));
  },
  async createEstablishment(name: string, now: number): Promise<void> {
    await q.run(`INSERT INTO establishment(id,name,created_at) VALUES (1,?,?)`, name, now);
  },

  // ----- Usuarios -----
  findUserById: (id: number) => q.get<UserRow>(`SELECT * FROM users WHERE id=?`, id),
  findUserByEmail: (email: string) => q.get<UserRow>(`SELECT * FROM users WHERE email=?`, email),
  async emailTaken(email: string, exceptUserId?: number): Promise<boolean> {
    if (await q.get(`SELECT 1 FROM users WHERE email=? AND id<>?`, email, exceptUserId ?? -1)) return true;
    return !!(await q.get(`SELECT 1 FROM invitations WHERE email=? AND status='PENDING'`, email));
  },
  async insertUser(u: { role: Role; name: string; email: string; phone: string; passHash: string; emailVerified: boolean; consentVersion?: string; now: number }): Promise<number> {
    const r = await q.run(
      `INSERT INTO users(role,name,email,phone,pass_hash,email_verified,active,consent_at,consent_version,created_at) VALUES (?,?,?,?,?,?,1,?,?,?)`,
      u.role, u.name, u.email, u.phone, u.passHash, u.emailVerified ? 1 : 0, u.consentVersion ? u.now : null, u.consentVersion ?? null, u.now);
    return r.lastInsertRowid;
  },
  async setEmailVerified(userId: number): Promise<void> {
    await q.run(`UPDATE users SET email_verified=1 WHERE id=?`, userId);
  },
  async setPasswordHash(userId: number, hash: string): Promise<void> {
    await q.run(`UPDATE users SET pass_hash=? WHERE id=?`, hash, userId);
  },
  async emailOf(userId: number): Promise<string | undefined> {
    return (await q.get<{ email: string }>(`SELECT email FROM users WHERE id=?`, userId))?.email;
  },
  async changeEmail(userId: number, email: string): Promise<void> {
    await q.run(`UPDATE users SET email=?, email_verified=1 WHERE id=?`, email, userId);
  },
  async unreadCount(userId: number): Promise<number> {
    return (await q.get<{ c: number }>(`SELECT COUNT(*) AS c FROM notifications WHERE user_id=? AND read=0`, userId))!.c;
  },

  // ----- Tokens de un solo uso -----
  async insertToken(token: string, kind: 'verify' | 'reset', userId: number, expiresAt: number): Promise<void> {
    await q.run(`INSERT INTO tokens(token,kind,user_id,expires_at) VALUES (?,?,?,?)`, token, kind, userId, expiresAt);
  },
  findToken: (token: string, kind: 'verify' | 'reset') => q.get<TokenRow>(`SELECT * FROM tokens WHERE token=? AND kind=?`, token, kind),
  async markTokenUsed(token: string): Promise<void> {
    await q.run(`UPDATE tokens SET used=1 WHERE token=?`, token);
  },

  // ----- Intentos de inicio de sesión -----
  findAttempt: (email: string) => q.get<LoginAttemptRow>(`SELECT * FROM login_attempts WHERE email=?`, email),
  async resetAttempt(email: string): Promise<void> {
    await q.run(`UPDATE login_attempts SET fails=0, locked_until=NULL WHERE email=?`, email);
  },
  async failCount(email: string): Promise<number> {
    return (await q.get<{ fails: number }>(`SELECT fails FROM login_attempts WHERE email=?`, email))?.fails ?? 0;
  },
  async saveAttempt(email: string, fails: number, lockedUntil: number | null): Promise<void> {
    await q.run(
      `INSERT INTO login_attempts(email,fails,locked_until) VALUES (?,?,?) ON CONFLICT(email) DO UPDATE SET fails=excluded.fails, locked_until=excluded.locked_until`,
      email, fails, lockedUntil);
  },
  async clearAttempts(email: string): Promise<void> {
    await q.run(`DELETE FROM login_attempts WHERE email=?`, email);
  },

  // ----- Invitaciones -----
  findInvitation: (token: string) => q.get<InvitationRow>(`SELECT * FROM invitations WHERE token=?`, token),
  async markInvitationAccepted(id: number): Promise<void> {
    await q.run(`UPDATE invitations SET status='ACCEPTED' WHERE id=?`, id);
  },

  // ----- Cambio de correo -----
  findEmailChange: (token: string) => q.get<EmailChangeRow>(`SELECT * FROM email_changes WHERE token=?`, token),
  async markEmailChangeUsed(token: string): Promise<void> {
    await q.run(`UPDATE email_changes SET used=1 WHERE token=?`, token);
  },
};
