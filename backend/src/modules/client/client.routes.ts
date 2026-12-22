// Capa HTTP del cliente: lee la petición, llama al servicio y responde.
import { Router } from 'express';
import { requireAuth, requireClient } from '../../auth';
import { clientService } from './client.service';

export const router = Router();
const client = [requireAuth, requireClient];

router.get('/services', requireAuth, async (_req, res) => res.json(await clientService.services())); // catálogo (HU-008)
router.get('/availability/dates', requireAuth, async (_req, res) => res.json(await clientService.availableDates())); // fechas (HU-009)
router.get('/availability', ...client, async (req, res) => res.json(await clientService.availability(req.user!, req.query)));

// Bloqueo temporal (HU-010)
router.get('/holds/current', ...client, async (req, res) => res.json(await clientService.currentHold(req.user!.id)));
router.delete('/holds', ...client, async (req, res) => {
  await clientService.releaseHold(req.user!.id);
  res.json({ ok: true });
});
router.post('/holds', ...client, async (req, res) => res.status(201).json(await clientService.createHold(req.user!, req.body)));

// Solicitud (HU-011), mis reservas (HU-019), cancelación (HU-020) y modificación (HU-024)
router.post('/bookings', ...client, async (req, res) => {
  const out = await clientService.submitBooking(req.user!, req.body, req.headers['idempotency-key'] as string | undefined);
  res.status(out.status).json(out.body);
});
router.get('/bookings', ...client, async (req, res) => res.json(await clientService.myBookings(req.user!.id)));
router.get('/bookings/:ref', ...client, async (req, res) => res.json(await clientService.bookingDetail(req.user!.id, req.params.ref)));
router.post('/bookings/:ref/cancel', ...client, async (req, res) => res.json(await clientService.cancel(req.user!, req.params.ref, req.body)));
router.post('/bookings/:ref/modification', ...client, async (req, res) => res.status(201).json(await clientService.requestModification(req.user!, req.params.ref, req.body)));
router.delete('/bookings/:ref/modification', ...client, async (req, res) => res.json(await clientService.withdrawModification(req.user!, req.params.ref)));

// Perfil (HU-026)
router.get('/profile', ...client, async (req, res) => res.json(await clientService.profile(req.user!.id)));
router.put('/profile', ...client, async (req, res) => res.json(await clientService.updateProfile(req.user!.id, req.user!.id, req.body)));
router.put('/clientes/:id', requireAuth, async (req, res) => {
  clientService.assertOwnProfile(req.user!.id, Number(req.params.id));
  res.json(await clientService.updateProfile(req.user!.id, Number(req.params.id), req.body));
});

// Avisos en la app (HU-021)
router.get('/notifications', requireAuth, async (req, res) => res.json(await clientService.notifications(req.user!.id)));
router.post('/notifications/read-all', requireAuth, async (req, res) => res.json(await clientService.markAllRead(req.user!.id)));
router.post('/notifications/:id/read', requireAuth, async (req, res) => res.json(await clientService.markRead(req.user!.id, Number(req.params.id))));
