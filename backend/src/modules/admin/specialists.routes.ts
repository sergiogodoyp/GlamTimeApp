import { Router } from 'express';
import { specialistsService as svc } from './specialists.service';

export const router = Router();
router.get('/specialists', async (_req, res) => res.json(await svc.list()));
router.post('/specialists', async (req, res) => res.status(201).json(await svc.create(req.body)));
router.put('/specialists/:id', async (req, res) => res.json(await svc.update(Number(req.params.id), req.body)));
router.post('/specialists/:id/absences', async (req, res) => res.status(201).json(await svc.addAbsence(Number(req.params.id), req.body)));
router.delete('/absences/:id', async (req, res) => {
  await svc.deleteAbsence(Number(req.params.id));
  res.json({ ok: true });
});
