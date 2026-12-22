import { Routes, Router, CanActivateFn } from '@angular/router';
import { inject } from '@angular/core';
import { Auth } from './core';

const wait = async (auth: Auth) => { while (!auth.ready()) await new Promise((r) => setTimeout(r, 20)); };
const role = (kind: 'client' | 'admin' | 'owner' | 'any'): CanActivateFn => async () => {
  const auth = inject(Auth), router = inject(Router);
  await wait(auth);
  const u = auth.user();
  if (!u) return router.parseUrl('/login');
  if (kind === 'client' && auth.isAdmin) return router.parseUrl('/admin/agenda');
  if (kind === 'admin' && !auth.isAdmin) return router.parseUrl('/cliente/reservar');
  if (kind === 'owner' && !auth.isOwner) return router.parseUrl('/admin/agenda');
  return true;
};
const home: CanActivateFn = async () => {
  const auth = inject(Auth), router = inject(Router);
  await wait(auth);
  return router.parseUrl(auth.user() ? auth.home() : '/login');
};

// Carga diferida: cada pantalla se descarga solo cuando se visita
export const routes: Routes = [
  { path: '', canActivate: [home], children: [] },
  { path: 'login', loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage) },
  { path: 'registro', loadComponent: () => import('./features/auth/register.page').then((m) => m.RegisterPage) },
  { path: 'registro-establecimiento', loadComponent: () => import('./features/auth/register-establishment.page').then((m) => m.RegisterEstablishmentPage) },
  { path: 'recuperar', loadComponent: () => import('./features/auth/forgot.page').then((m) => m.ForgotPage) },
  { path: 'restablecer', loadComponent: () => import('./features/auth/reset.page').then((m) => m.ResetPage) },
  { path: 'verificar', loadComponent: () => import('./features/auth/verify.page').then((m) => m.VerifyPage) },
  { path: 'verificar-correo', loadComponent: () => import('./features/auth/verify-email-change.page').then((m) => m.VerifyEmailChangePage) },
  { path: 'invitacion', loadComponent: () => import('./features/auth/accept-invite.page').then((m) => m.AcceptInvitePage) },
  { path: 'cliente/reservar', loadComponent: () => import('./features/client/book.page').then((m) => m.BookPage), canActivate: [role('client')] },
  { path: 'cliente/mis-reservas', loadComponent: () => import('./features/client/my-bookings.page').then((m) => m.MyBookingsPage), canActivate: [role('client')] },
  { path: 'cliente/perfil', loadComponent: () => import('./features/client/profile.page').then((m) => m.ProfilePage), canActivate: [role('client')] },
  { path: 'notificaciones', loadComponent: () => import('./features/client/notifications.page').then((m) => m.NotificationsPage), canActivate: [role('any')] },
  { path: 'admin/agenda', loadComponent: () => import('./features/admin/agenda.page').then((m) => m.AgendaPage), canActivate: [role('admin')] },
  { path: 'admin/servicios', loadComponent: () => import('./features/admin/services.page').then((m) => m.ServicesAdminPage), canActivate: [role('admin')] },
  { path: 'admin/horarios', loadComponent: () => import('./features/admin/hours.page').then((m) => m.HoursPage), canActivate: [role('admin')] },
  { path: 'admin/especialistas', loadComponent: () => import('./features/admin/specialists.page').then((m) => m.SpecialistsPage), canActivate: [role('admin')] },
  { path: 'admin/administradores', loadComponent: () => import('./features/admin/admins.page').then((m) => m.AdminsPage), canActivate: [role('owner')] },
  { path: '**', redirectTo: '' },
];
