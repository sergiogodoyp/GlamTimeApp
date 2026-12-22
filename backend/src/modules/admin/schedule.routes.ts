import { Router } from 'express';
import { scheduleService as svc } from './schedule.service';

export const router = Router();
router.get('/hours', async (_req, res) => res.json(await svc.hours()));
router.put('/hours/weekly', async (req, res) => {
  await svc.saveWeekly(req.body);
  res.json({ ok: true });
});
router.post('/special-dates', async (req, res) => res.status(201).json(await svc.addSpecialDate(req.body)));
router.delete('/special-dates/:id', async (req, res) => {
  await svc.deleteSpecialDate(Number(req.params.id));
  res.json({ ok: true });
});
router.post('/blocks', async (req, res) => res.status(201).json(await svc.addBlock(req.body)));
router.delete('/blocks/:id', async (req, res) => {
  await svc.deleteBlock(Number(req.params.id));
  res.json({ ok: true });
});
