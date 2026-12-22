// Ensambla el área de administración (/api/admin): toda ruta exige sesión de administrador.
import { Router } from 'express';
import { requireAdmin, requireAuth } from '../../auth';
import { router as bookings } from './bookings.routes';
import { router as services } from './services.routes';
import { router as schedule } from './schedule.routes';
import { router as specialists } from './specialists.routes';
import { router as staff } from './staff.routes';

export const router = Router();
router.use(requireAuth, requireAdmin);
router.use(bookings, services, schedule, specialists);
router.use('/admins', staff);
