// SQL de la administración de administradores e invitaciones (solo el Owner).
import { q } from '../../db';
import type { InvitationRow, UserRow } from '../../types';

export const staffRepo = {
  staff: () => q.all<Pick<UserRow, 'id' | 'role' | 'name' | 'email' | 'active'>>(`SELECT id,role,name,email,active FROM users WHERE role IN ('OWNER','ADMIN') ORDER BY id`),
  pendingInvitations: () => q.all<Pick<InvitationRow, 'id' | 'email' | 'expires_at'>>(`SELECT id,email,expires_at FROM invitations WHERE status='PENDING' ORDER BY id`),
  async emailInUse(email: string): Promise<boolean> {
    return !!(await q.get(`SELECT 1 FROM users WHERE email=?`, email)) || !!(await q.get(`SELECT 1 FROM invitations WHERE email=? AND status='PENDING'`, email));
  },
  async insertInvitation(email: string, token: string, expiresAt: number, now: number): Promise<void> {
    await q.run(`INSERT INTO invitations(email,token,expires_at,status,created_at) VALUES (?,?,?,?,?)`, email, token, expiresAt, 'PENDING', now);
  },
  findPendingInvitation: (id: number) => q.get<InvitationRow>(`SELECT * FROM invitations WHERE id=? AND status='PENDING'`, id),
  async renewInvitation(id: number, token: string, expiresAt: number): Promise<void> {
    await q.run(`UPDATE invitations SET token=?, expires_at=? WHERE id=?`, token, expiresAt, id);
  },
  async revokeInvitation(id: number): Promise<void> {
    await q.run(`UPDATE invitations SET status='REVOKED' WHERE id=?`, id);
  },
  findStaffMember: (id: number) => q.get<UserRow>(`SELECT * FROM users WHERE id=? AND role IN ('OWNER','ADMIN')`, id),
  async setActive(id: number, active: boolean): Promise<void> {
    await q.run(`UPDATE users SET active=? WHERE id=?`, active ? 1 : 0, id);
  },
};
