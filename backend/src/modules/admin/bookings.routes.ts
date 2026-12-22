// Capa HTTP de la gestión de reservas (administrador).
import { Router } from 'express';
import { adminBookingsService as svc } from './bookings.service';

export const router = Router();

router.get('/agenda', async (req, res) => res.json(await svc.agenda(req.query.date)));
router.get('/bookings', async (req, res) => {
  const { date, status, serviceId, specialistId, attention, q: text } = req.query as Record<string, string | undefined>;
  res.json(await svc.list({ date, status, serviceId, specialistId, attention, text }));
});
router.get('/bookings/:ref', async (req, res) => res.json(await svc.detail(req.params.ref)));
router.get('/bookings/:ref/specialists', async (req, res) => res.json(await svc.specialistsFor(req.params.ref, req.query.modification === '1')));
router.post('/bookings/:ref/approve', async (req, res) => res.json(await svc.approve(req.user!, req.params.ref, req.body)));
router.post('/bookings/:ref/reject', async (req, res) => res.json(await svc.reject(req.user!, req.params.ref, req.body)));
router.post('/bookings/:ref/reassign', async (req, res) => res.json(await svc.reassign(req.user!, req.params.ref, req.body)));
router.post('/bookings/:ref/cancel', async (req, res) => res.json(await svc.cancel(req.user!, req.params.ref, req.body)));
router.post('/bookings/:ref/attendance', async (req, res) => res.json(await svc.attendance(req.user!, req.params.ref, req.body)));
router.post('/bookings/:ref/modification/approve', async (req, res) => res.json(await svc.approveModification(req.user!, req.params.ref, req.body)));
router.post('/bookings/:ref/modification/reject', async (req, res) => res.json(await svc.rejectModification(req.user!, req.params.ref, req.body)));
