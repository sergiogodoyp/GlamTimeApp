// Capa HTTP del módulo de autenticación: lee la petición, llama al servicio y responde. Sin reglas de negocio ni SQL.
import { Router } from 'express';
import { requireAuth } from '../../auth';
import { authService } from './auth.service';

export const router = Router();

// Registro del establecimiento (HU-022)
router.get('/establishment', async (_req, res) => res.json(await authService.establishmentStatus()));
router.post('/establishment', async (req, res) => res.status(201).json(await authService.registerEstablishment(req.body)));

// Registro de cliente (HU-001)
router.post('/auth/register', async (req, res) => res.status(201).json(await authService.registerClient(req.body)));

// Inicio y cierre de sesión (HU-002)
router.post('/auth/login', async (req, res) => res.json(await authService.login(req.body)));
router.post('/auth/logout', requireAuth, async (req, res) => {
  await authService.logout(req.user!.id);
  res.json({ ok: true });
});
router.get('/auth/me', requireAuth, async (req, res) => res.json(await authService.me(req.user!.id)));

// Verificación de correo
router.post('/auth/verify', async (req, res) => {
  await authService.verifyEmail(req.body);
  res.json({ ok: true });
});
router.post('/auth/resend-verification', requireAuth, async (req, res) => res.json(await authService.resendVerification(req.user!)));

// Recuperación de contraseña (HU-003)
router.post('/auth/forgot', async (req, res) => res.json(await authService.forgotPassword(req.body)));
router.post('/auth/reset', async (req, res) => {
  await authService.resetPassword(req.body);
  res.json({ ok: true });
});

// Invitación de administradores: aceptar (HU-023)
router.get('/auth/invite/:token', async (req, res) => res.json({ email: (await authService.inviteByToken(req.params.token)).email }));
router.post('/auth/accept-invite', async (req, res) => res.status(201).json(await authService.acceptInvite(req.body)));

// Verificación de cambio de correo (HU-026)
router.post('/auth/verify-email-change', async (req, res) => {
  await authService.verifyEmailChange(req.body);
  res.json({ ok: true });
});
