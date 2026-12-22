// Reglas de la gestión de administradores (HU-023): invitar, reenviar, revocar y activar/desactivar. Solo el Owner.
import { MIN, bad, clock, conflict, normEmail, notFound, validEmail } from '../../core';
import { tx } from '../../db';
import { randomToken, revokeSessions } from '../../auth';
import { BASE_URL, sendMail } from '../../notify';
import { staffRepo } from './staff.repository';

const INVITE_TTL = 48 * 60 * MIN;

async function sendInvite(email: string, token: string) {
  const link = `${BASE_URL}/invitacion?token=${token}`;
  await sendMail(email, 'GlamTime: invitación para administrar el centro', `Fuiste invitado como administrador. Crea tu contraseña con este enlace de un solo uso (vence en 48 horas): ${link}`, 'invite', link);
}

export const staffService = {
  async list() {
    const admins = (await staffRepo.staff()).map((u) => ({ id: u.id, role: u.role, name: u.name, email: u.email, status: u.active ? 'Activo' : 'Desactivado' }));
    const invitations = (await staffRepo.pendingInvitations()).map((i) => ({ id: i.id, email: i.email, status: 'Invitado', expiresAt: i.expires_at, expired: i.expires_at < clock.now() }));
    return { admins, invitations };
  },
  async invite(body: unknown) {
    const email = normEmail((body as { email?: unknown } | null)?.email);
    if (!validEmail(email)) throw bad('VALIDATION', 'Ingresa un correo válido.', { fields: { email: 'Ingresa un correo válido.' } });
    await tx(async () => {
      if (await staffRepo.emailInUse(email)) throw conflict('EMAIL_TAKEN', 'Ese correo ya tiene una cuenta o una invitación pendiente.');
      const token = randomToken();
      await staffRepo.insertInvitation(email, token, clock.now() + INVITE_TTL, clock.now());
      await sendInvite(email, token);
    });
  },
  async resend(id: number) {
    const inv = await staffRepo.findPendingInvitation(id);
    if (!inv) throw notFound('Invitación no encontrada.');
    const token = randomToken(); // el enlace anterior deja de funcionar
    await staffRepo.renewInvitation(inv.id, token, clock.now() + INVITE_TTL);
    await sendInvite(inv.email, token);
  },
  async revoke(id: number) {
    const inv = await staffRepo.findPendingInvitation(id);
    if (!inv) throw notFound('Invitación no encontrada.');
    await staffRepo.revokeInvitation(inv.id);
  },
  async setActive(id: number, body: unknown) {
    const u = await staffRepo.findStaffMember(id);
    if (!u) throw notFound();
    const active = !!(body as { active?: unknown } | null)?.active;
    if (u.role === 'OWNER' && !active) throw bad('OWNER_PROTECTED', 'No puedes desactivar la cuenta del Owner.');
    await tx(async () => {
      await staffRepo.setActive(u.id, active);
      if (!active) await revokeSessions(u.id, 'disabled');
    });
  },
};
