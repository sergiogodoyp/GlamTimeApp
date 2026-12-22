// Administradores e invitaciones: solo el Owner (se monta en /api/admin/admins).
import { Router } from 'express';
import { requireOwner } from '../../auth';
import { staffService as svc } from './staff.service';

export const router = Router();
router.use(requireOwner);
router.get('/', async (_req, res) => res.json(await svc.list()));
router.post('/invite', async (req, res) => {
  await svc.invite(req.body);
  res.status(201).json({ ok: true });
});
router.post('/invitations/:id/resend', async (req, res) => {
  await svc.resend(Number(req.params.id));
  res.json({ ok: true });
});
router.post('/invitations/:id/revoke', async (req, res) => {
  await svc.revoke(Number(req.params.id));
  res.json({ ok: true });
});
router.post('/:id/active', async (req, res) => {
  await svc.setActive(Number(req.params.id), req.body);
  res.json({ ok: true });
});
