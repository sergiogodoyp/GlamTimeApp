import { Routes, Router, CanActivateFn } from '@angular/router';
import { inject } from '@angular/core';
import { Auth } from './core';
import { LoginPage, RegisterPage, RegisterEstablishmentPage, ForgotPage, ResetPage, VerifyPage, VerifyEmailChangePage, AcceptInvitePage } from './pages/auth.pages';
import { BookPage, MyBookingsPage, ProfilePage, NotificationsPage } from './pages/client.pages';
import { AgendaPage, ServicesAdminPage, HoursPage, SpecialistsPage, AdminsPage } from './pages/admin.pages';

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

export const routes: Routes = [
  { path: '', canActivate: [home], children: [] },
  { path: 'login', component: LoginPage },
  { path: 'registro', component: RegisterPage },
  { path: 'registro-establecimiento', component: RegisterEstablishmentPage },
  { path: 'recuperar', component: ForgotPage },
  { path: 'restablecer', component: ResetPage },
  { path: 'verificar', component: VerifyPage },
  { path: 'verificar-correo', component: VerifyEmailChangePage },
  { path: 'invitacion', component: AcceptInvitePage },
  { path: 'cliente/reservar', component: BookPage, canActivate: [role('client')] },
  { path: 'cliente/mis-reservas', component: MyBookingsPage, canActivate: [role('client')] },
  { path: 'cliente/perfil', component: ProfilePage, canActivate: [role('client')] },
  { path: 'notificaciones', component: NotificationsPage, canActivate: [role('any')] },
  { path: 'admin/agenda', component: AgendaPage, canActivate: [role('admin')] },
  { path: 'admin/servicios', component: ServicesAdminPage, canActivate: [role('admin')] },
  { path: 'admin/horarios', component: HoursPage, canActivate: [role('admin')] },
  { path: 'admin/especialistas', component: SpecialistsPage, canActivate: [role('admin')] },
  { path: 'admin/administradores', component: AdminsPage, canActivate: [role('owner')] },
  { path: '**', redirectTo: '' },
];
