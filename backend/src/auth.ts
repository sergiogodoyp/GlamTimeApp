import crypto from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ApiError, M, MIN, clock, forbidden } from './core';
import { config } from './config';
import { q } from './db';
import { log } from './logger';

const N = config.testMode ? 1024 : 16384;

export function hashPassword(pw: string): string {
  const salt = crypto.randomBytes(16);
  const h = crypto.scryptSync(pw, salt, 32, { N });
  return `s1$${N}$${salt.toString('hex')}$${h.toString('hex')}`;
}
export function verifyPassword(pw: string, stored: string): boolean {
  const [, n, salt, hash] = stored.split('$');
  if (!n || !salt || !hash) return false; // hash ausente o mal formado: nunca verifica
  const expected = Buffer.from(hash, 'hex');
  const h = crypto.scryptSync(pw, Buffer.from(salt, 'hex'), expected.length, { N: Number(n) });
  return h.length === expected.length && crypto.timingSafeEqual(h, expected);
}
export const randomToken = (bytes = 24) => crypto.randomBytes(bytes).toString('base64url');

export const CLIENT_IDLE_MS = 60_000; // RNF-04
export const ADMIN_IDLE_MS = 15 * MIN;

export interface AuthUser { id: number; role: 'OWNER' | 'ADMIN' | 'CLIENT'; name: string; email: string; verified: boolean; token: string }
declare module 'express-serve-static-core' {
  interface Request { user?: AuthUser }
}
export const isAdmin = (u: AuthUser) => u.role === 'OWNER' || u.role === 'ADMIN';

export async function createSession(userId: number): Promise<string> {
  const token = randomToken(32);
  const now = clock.now();
  await q.run(`INSERT INTO sessions(token,user_id,created_at,last_activity) VALUES (?,?,?,?)`, token, userId, now, now);
  return token;
}
export async function revokeSessions(userId: number, reason = 'logout') {
  await q.run(`UPDATE sessions SET revoked=1, revoked_reason=? WHERE user_id=? AND revoked=0`, reason, userId);
  await q.run(`DELETE FROM holds WHERE user_id=?`, userId);
}
export function idleLimit(role: string) {
  return role === 'CLIENT' ? CLIENT_IDLE_MS : ADMIN_IDLE_MS;
}

/** Autentica; toda llamada autenticada cuenta como actividad (RNF-04, P-12). */
export const requireAuth: RequestHandler = async (req: Request, _res: Response, next: NextFunction) => {
  const h = req.headers.authorization ?? '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  // Sesión y usuario en una sola consulta
  const s = token ? await q.get(
    `SELECT s.user_id, s.last_activity, s.revoked, s.revoked_reason, u.id AS uid, u.role, u.name, u.email, u.active, u.email_verified
       FROM sessions s LEFT JOIN users u ON u.id=s.user_id WHERE s.token=?`, token) : undefined;
  if (!s) throw new ApiError(401, 'UNAUTHENTICATED', 'Debes iniciar sesión.');
  if (s.revoked) {
    if (s.revoked_reason === 'expired') throw new ApiError(401, 'SESSION_EXPIRED', M.M03);
    throw new ApiError(401, 'UNAUTHENTICATED', 'Debes iniciar sesión.');
  }
  if (s.uid == null || !s.active) {
    await revokeSessions(s.user_id);
    throw new ApiError(401, 'UNAUTHENTICATED', 'Debes iniciar sesión.');
  }
  const u = { id: s.uid, role: s.role, name: s.name, email: s.email, email_verified: s.email_verified };
  const now = clock.now();
  if (now - s.last_activity > idleLimit(u.role)) {
    await revokeSessions(u.id, 'expired');
    throw new ApiError(401, 'SESSION_EXPIRED', M.M03);
  }
  // La marca de actividad no necesita esperarse: en producción no retrasa la respuesta (en pruebas sí, para fijar el orden)
  const touch = q.run(`UPDATE sessions SET last_activity=? WHERE token=?`, now, token);
  if (config.testMode) await touch; else touch.catch((e) => log.error('No se pudo registrar la actividad de la sesión', e));
  req.user = { id: u.id, role: u.role, name: u.name, email: u.email, verified: !!u.email_verified, token };
  next();
};
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.user || !isAdmin(req.user)) throw forbidden();
  next();
};
export const requireOwner: RequestHandler = (req, _res, next) => {
  if (!req.user || req.user.role !== 'OWNER') throw forbidden();
  next();
};
export const requireClient: RequestHandler = (req, _res, next) => {
  if (!req.user || req.user.role !== 'CLIENT') throw forbidden();
  next();
};
