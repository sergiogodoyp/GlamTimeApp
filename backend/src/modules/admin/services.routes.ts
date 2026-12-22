import { Router } from 'express';
import { servicesService as svc } from './services.service';

export const router = Router();
router.get('/services', async (_req, res) => res.json(await svc.list()));
router.post('/services', async (req, res) => res.status(201).json(await svc.create(req.body)));
router.put('/services/:id', async (req, res) => res.json(await svc.update(Number(req.params.id), req.body)));
router.delete('/services/:id', async (req, res) => res.json(await svc.remove(Number(req.params.id))));
