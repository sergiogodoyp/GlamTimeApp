// Sprint 1 — HU-021, HU-022, HU-001, HU-002, HU-003, HU-023 (casos TC-001 a TC-052)
import { expect, test } from '../support/evidencia';
import { D, PERSONAS, Client, advance, anon, book, login, outbox, reset, seedBooking, setNow, tokens } from '../support/api';

const M = {
  M01: 'Correo o contraseña incorrectos.',
  M02: 'Demasiados intentos. Intenta nuevamente en 15 minutos.',
  M03: 'Tu sesión venció por inactividad. Inicia sesión para continuar.',
  M04: 'Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña.',
};
const good = (o: Record<string, unknown> = {}) => ({
  name: 'Carla Rojas', email: 'carla.rojas@dominio.com', phone: '987654321', password: 'Clave2026!', acceptTerms: true, ...o,
});
const db = async (request: any, t: string) => (await request.get(`/api/test/db/${t}`)).json();

test.beforeEach(async ({ request }) => reset(request));

test.describe('HU-021 Notificaciones', () => {
  test('TC-001 avisa a todos los administradores activos por una nueva solicitud', async ({ request }) => {
    const ana = await login(request, 'ana');
    expect((await book(ana, { start: 900, end: 930 })).status).toBe(201);
    for (const p of ['marta', 'rosa'] as const) {
      const mails = await outbox(request, PERSONAS[p].email, 'new_request');
      expect(mails, p).toHaveLength(1);
      const c = await login(request, p);
      const n = await c.get('/notifications');
      expect(n.body.items.some((i: any) => i.type === 'new_request')).toBe(true);
    }
    expect(await outbox(request, PERSONAS.pedro.email)).toHaveLength(0);
  });

  test('TC-002 reintenta el correo 3 veces sin revertir el estado', async ({ request }) => {
    await request.post('/api/test/mail-down', { data: { down: true } });
    const ana = await login(request, 'ana');
    const r = await book(ana, { start: h(11), end: h(11, 30) });
    expect(r.status).toBe(201);
    expect(r.body.booking.status).toBe('PENDING');
    const mails = await outbox(request, PERSONAS.marta.email, 'new_request');
    expect(mails[0]).toMatchObject({ status: 'FAILED', attempts: 3 });
    expect(mails[0].error).toBeTruthy();
  });

  test('TC-003 muestra y marca avisos no leídos', async ({ request }) => {
    const ana = await login(request, 'ana');
    for (const phone of ['911111111', '922222222', '933333333']) {
      expect((await ana.put('/profile', { name: 'Ana Pérez Ruiz', email: 'ana.perez@dominio.com', phone })).status).toBe(200);
    }
    const n = await ana.get('/notifications');
    expect(n.body.unread).toBe(3);
    const after = await ana.post(`/notifications/${n.body.items[0].id}/read`);
    expect(after.body.unread).toBe(2);
    expect((await ana.get('/auth/me')).body.unread).toBe(2);
  });
});
const h = (hh: number, mm = 0) => hh * 60 + mm;

test.describe('HU-022 Registro del establecimiento', () => {
  const est = (o: Record<string, unknown> = {}) => ({ establishmentName: 'Salón GlamTime', ...good({ name: 'Marta Salazar Díaz', email: 'marta.salazar@glamtime.pe' }), ...o });
  test.beforeEach(async ({ request }) => reset(request, { seed: 'empty' }));

  test('TC-004 registra el establecimiento y crea el Owner', async ({ request }) => {
    const r = await anon(request).post('/establishment', est());
    expect(r.status).toBe(201);
    expect(r.body.user.role).toBe('OWNER');
    expect(await outbox(request, 'marta.salazar@glamtime.pe', 'verify')).toHaveLength(1);
    const u = (await db(request, 'users'))[0];
    expect(u.consent_at).toBeGreaterThan(0);
    expect(u.consent_version).toBeTruthy();
  });
  test('TC-005 rechaza contraseña de 7 caracteres', async ({ request }) => {
    const r = await anon(request).post('/establishment', est({ password: 'Clave12' }));
    expect(r.status).toBe(400);
    expect(r.body.fields.password).toBeTruthy();
    expect(await db(request, 'establishment')).toHaveLength(0);
  });
  test('TC-006 acepta contraseña de 8 caracteres', async ({ request }) => {
    expect((await anon(request).post('/establishment', est({ password: 'Clave123' }))).status).toBe(201);
  });
  test('TC-007 rechaza un correo que ya tiene cuenta de cliente', async ({ request }) => {
    await anon(request).post('/auth/register', good({ email: 'ana.perez@dominio.com' }));
    const r = await anon(request).post('/establishment', est({ email: 'ana.perez@dominio.com' }));
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('EMAIL_TAKEN');
    expect(await db(request, 'establishment')).toHaveLength(0);
  });
  test('TC-008 exige la aceptación de términos', async ({ request }) => {
    const r = await anon(request).post('/establishment', est({ acceptTerms: false }));
    expect(r.status).toBe(400);
    expect(r.body.fields.acceptTerms).toBeTruthy();
  });
  test('TC-009 cierra el registro una vez creado', async ({ request }) => {
    expect((await anon(request).post('/establishment', est())).status).toBe(201);
    const r = await anon(request).post('/establishment', est({ email: 'otra@glamtime.pe' }));
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('ESTABLISHMENT_EXISTS');
    expect((await anon(request).get('/establishment')).body.registered).toBe(true);
  });
});

test.describe('HU-023 Gestión de administradores', () => {
  const NEW = 'nuevo.admin@glamtime.pe';
  async function invite(request: any, marta: Client, email = NEW) {
    const r = await marta.post('/admin/admins/invite', { email });
    const inv = (await tokens(request, email, 'invite'))[0];
    return { r, inv };
  }
  test('TC-010 invita a un administrador por correo', async ({ request }) => {
    const marta = await login(request, 'marta');
    const { r, inv } = await invite(request, marta);
    expect(r.status).toBe(201);
    expect(inv.expires_at - Date.now()).toBeDefined();
    const mails = await outbox(request, NEW, 'invite');
    expect(mails).toHaveLength(1);
    expect(mails[0].link).toContain(inv.token);
    const list = await marta.get('/admin/admins');
    expect(list.body.invitations.map((i: any) => i.status)).toContain('Invitado');
  });
  test('TC-011 el enlace de invitación es válido a las 47 h 59 min', async ({ request }) => {
    await setNow(request, `${D}T09:00:00`);
    const marta = await login(request, 'marta');
    const { inv } = await invite(request, marta);
    await setNow(request, '2026-12-17T08:59:00');
    const a = anon(request);
    expect((await a.get(`/auth/invite/${inv.token}`)).status).toBe(200);
    const r = await a.post('/auth/accept-invite', { token: inv.token, name: 'Nora Díaz', password: 'Clave2026!' });
    expect(r.status).toBe(201);
    expect(r.body.user.role).toBe('ADMIN');
  });
  test('TC-012 rechaza el enlace de invitación a las 48 h 01 min', async ({ request }) => {
    await setNow(request, `${D}T09:00:00`);
    const marta = await login(request, 'marta');
    const { inv } = await invite(request, marta);
    await setNow(request, '2026-12-17T09:01:00');
    const r = await anon(request).post('/auth/accept-invite', { token: inv.token, name: 'Nora Díaz', password: 'Clave2026!' });
    expect(r.status).toBe(410);
    expect(r.body.code).toBe('INVITE_EXPIRED');
  });
  test('TC-013 no invita un correo que ya tiene cuenta de cliente', async ({ request }) => {
    const marta = await login(request, 'marta');
    const r = await marta.post('/admin/admins/invite', { email: PERSONAS.luis.email });
    expect(r.status).toBe(409);
    expect(await outbox(request, PERSONAS.luis.email, 'invite')).toHaveLength(0);
  });
  test('TC-014 revoca una invitación pendiente', async ({ request }) => {
    const marta = await login(request, 'marta');
    const { inv } = await invite(request, marta);
    expect((await marta.post(`/admin/admins/invitations/${inv.id}/revoke`)).status).toBe(200);
    const r = await anon(request).get(`/auth/invite/${inv.token}`);
    expect(r.status).toBe(400);
  });
  test('TC-014b reenviar invita con enlace nuevo y anula el anterior', async ({ request }) => {
    const marta = await login(request, 'marta');
    const { inv } = await invite(request, marta);
    await marta.post(`/admin/admins/invitations/${inv.id}/resend`);
    expect((await anon(request).get(`/auth/invite/${inv.token}`)).status).toBe(400);
    const fresh = (await tokens(request, NEW, 'invite'))[0];
    expect((await anon(request).get(`/auth/invite/${fresh.token}`)).status).toBe(200);
  });
  test('TC-015 desactiva un administrador con sesión activa', async ({ request }) => {
    const marta = await login(request, 'marta');
    const rosa = await login(request, 'rosa');
    expect((await rosa.get('/auth/me')).status).toBe(200);
    expect((await marta.post(`/admin/admins/${rosa.user.id}/active`, { active: false })).status).toBe(200);
    expect((await rosa.get('/auth/me')).status).toBe(401);
    const r = await request.post('/api/auth/login', { data: PERSONAS.rosa });
    expect(r.status()).toBe(403);
  });
  test('TC-016 impide que el Owner se desactive a sí mismo', async ({ request }) => {
    const marta = await login(request, 'marta');
    const r = await marta.post(`/admin/admins/${marta.user.id}/active`, { active: false });
    expect(r.status).toBe(400);
    expect((await marta.get('/auth/me')).status).toBe(200);
  });
  test('TC-017 deniega a un administrador invitado la gestión de administradores', async ({ request }) => {
    const rosa = await login(request, 'rosa');
    expect((await rosa.get('/admin/admins')).status).toBe(403);
    expect((await rosa.post('/admin/admins/invite', { email: 'x@y.com' })).status).toBe(403);
  });
  test('TC-018 el Owner opera las citas', async ({ request }) => {
    const b = await seedBooking(request, { start: h(15), end: h(15, 30), status: 'PENDING' });
    const marta = await login(request, 'marta');
    const r = await marta.post(`/admin/bookings/${b.id}/approve`, { specialistId: 3 });
    expect(r.status).toBe(200);
    expect(r.body.booking).toMatchObject({ status: 'CONFIRMED', specialist: 'Lucía' });
  });
  test('TC-018b aceptar la invitación crea la cuenta y la lista muestra Activo', async ({ request }) => {
    const marta = await login(request, 'marta');
    const { inv } = await invite(request, marta);
    await anon(request).post('/auth/accept-invite', { token: inv.token, name: 'Nora Díaz', password: 'Clave2026!' });
    const list = await marta.get('/admin/admins');
    expect(list.body.admins.find((a: any) => a.email === NEW).status).toBe('Activo');
    expect(list.body.invitations).toHaveLength(0);
  });
});

test.describe('HU-001 Registro de cliente', () => {
  const reg = (request: any, o: Record<string, unknown> = {}) => anon(request).post('/auth/register', good(o));

  test('TC-019 registra un cliente en un solo paso', async ({ request }) => {
    const r = await reg(request, { name: 'Ana Pérez Ruiz', email: 'nueva.ana@dominio.com' });
    expect(r.status).toBe(201);
    expect(r.body.user.role).toBe('CLIENT');
    expect(r.body.token).toBeTruthy();
    expect(await outbox(request, 'nueva.ana@dominio.com', 'verify')).toHaveLength(1);
    const u = (await db(request, 'users')).find((x: any) => x.email === 'nueva.ana@dominio.com');
    expect(u.consent_at).toBeGreaterThan(0);
    expect(u.consent_version).toBeTruthy();
  });
  test('TC-020 rechaza un correo con formato inválido', async ({ request }) => {
    for (const email of ['ana.perez@', 'sin-arroba', 'a b@c.com', '']) {
      const r = await reg(request, { email });
      expect(r.status, email).toBe(400);
      expect(r.body.fields.email).toBeTruthy();
    }
  });
  test('TC-021 rechaza celulares inválidos', async ({ request }) => {
    for (const phone of ['12345', '887654321', '98765432']) {
      const r = await reg(request, { phone });
      expect(r.status, phone).toBe(400);
      expect(r.body.fields.phone).toBeTruthy();
    }
  });
  test('TC-022 acepta celular con prefijo +51', async ({ request }) => {
    expect((await reg(request, { phone: '+51 987654321' })).status).toBe(201);
  });
  test('TC-023 rechaza contraseña de 7 caracteres', async ({ request }) => {
    const r = await reg(request, { password: 'Clave12' });
    expect(r.status).toBe(400);
    expect(r.body.fields.password).toBeTruthy();
  });
  test('TC-024 acepta contraseñas de 8 y 64 caracteres', async ({ request }) => {
    expect((await reg(request, { password: 'Clave123' })).status).toBe(201);
    expect((await reg(request, { email: 'otra.cuenta@dominio.com', password: 'a'.repeat(64) })).status).toBe(201);
  });
  test('TC-025 rechaza contraseña de 65 caracteres', async ({ request }) => {
    expect((await reg(request, { password: 'a'.repeat(65) })).status).toBe(400);
  });
  test('TC-026 acepta apóstrofe y rechaza emoji en el nombre', async ({ request }) => {
    expect((await reg(request, { name: "O'Connor Peña" })).status).toBe(201);
    const r = await reg(request, { email: 'emoji@dominio.com', name: 'Ana 😀' });
    expect(r.status).toBe(400);
    expect(r.body.fields.name).toBeTruthy();
  });
  test('TC-027 no crea la cuenta con un correo ya registrado', async ({ request }) => {
    const r = await reg(request, { email: PERSONAS.ana.email });
    expect(r.status).toBe(409);
    expect(r.body.message).toContain('ya está registrado');
    expect(r.body.actions).toEqual(['login', 'forgot-password']);
  });
  test('TC-028 no crea la cuenta con el correo de un administrador', async ({ request }) => {
    expect((await reg(request, { email: PERSONAS.marta.email })).status).toBe(409);
  });
  test('TC-029 ignora el rol manipulado en el registro público', async ({ request }) => {
    const r = await reg(request, { role: 'ADMIN', email: 'hacker@dominio.com' });
    expect(r.status).toBe(201);
    expect(r.body.user.role).toBe('CLIENT');
    expect((await new Client(request, r.body.token).get('/admin/agenda')).status).toBe(403);
  });
  test('TC-030 impide seleccionar intervalos con el correo sin verificar', async ({ request }) => {
    const r = await reg(request);
    const c = new Client(request, r.body.token);
    const a = await c.get(`/availability?serviceId=1&date=${D}`);
    expect(a.status).toBe(200); // puede consultar
    expect(a.body.verified).toBe(false);
    const hres = await c.post('/holds', { serviceId: 1, date: D, intervals: [900] });
    expect(hres.status).toBe(403);
    expect(hres.body.code).toBe('EMAIL_NOT_VERIFIED');
    await c.post('/auth/resend-verification');
    expect(await outbox(request, 'carla.rojas@dominio.com', 'verify')).toHaveLength(2);
  });
  test('TC-031 verifica el correo a las 23 h 59 min', async ({ request }) => {
    await setNow(request, `${D}T09:00:00`);
    await reg(request);
    const t = (await tokens(request, 'carla.rojas@dominio.com', 'verify'))[0].token;
    await setNow(request, '2026-12-16T08:59:00');
    expect((await anon(request).post('/auth/verify', { token: t })).status).toBe(200);
    const c = await login(request, { email: 'carla.rojas@dominio.com', password: 'Clave2026!' });
    expect(c.user.verified).toBe(true);
  });
  test('TC-032 rechaza el enlace de verificación a las 24 h 01 min', async ({ request }) => {
    await setNow(request, `${D}T09:00:00`);
    await reg(request);
    const t = (await tokens(request, 'carla.rojas@dominio.com', 'verify'))[0].token;
    await setNow(request, '2026-12-16T09:01:00');
    const r = await anon(request).post('/auth/verify', { token: t });
    expect(r.status).toBe(410);
    expect(r.body.canResend).toBe(true);
  });
  test('TC-033 exige la aceptación de términos y datos personales', async ({ request }) => {
    const r = await reg(request, { acceptTerms: false });
    expect(r.status).toBe(400);
    expect((await db(request, 'users')).some((u: any) => u.email === 'carla.rojas@dominio.com')).toBe(false);
  });
});

test.describe('HU-002 Inicio y cierre de sesión', () => {
  test('TC-034 inicia sesión como cliente y como administrador', async ({ request }) => {
    expect((await login(request, 'ana')).user.role).toBe('CLIENT');
    expect((await login(request, 'marta')).user.role).toBe('OWNER');
  });
  test('TC-035 muestra el mismo mensaje con correo inexistente y contraseña errónea', async ({ request }) => {
    const a = await anon(request).post('/auth/login', { email: 'nadie@dominio.com', password: 'Clave2026!' });
    const b = await anon(request).post('/auth/login', { email: PERSONAS.ana.email, password: 'Mala12345' });
    expect(a.status).toBe(401);
    expect(a.body.message).toBe(M.M01);
    expect(b.body.message).toBe(M.M01);
  });
  test('TC-036 permite el 5.º intento tras 4 fallos', async ({ request }) => {
    for (let i = 0; i < 4; i++) await anon(request).post('/auth/login', { email: PERSONAS.ana.email, password: 'Mala12345' });
    expect((await anon(request).post('/auth/login', PERSONAS.ana)).status).toBe(200);
  });
  test('TC-037 bloquea 15 minutos tras 5 fallos', async ({ request }) => {
    let r: any;
    for (let i = 0; i < 5; i++) r = await anon(request).post('/auth/login', { email: PERSONAS.ana.email, password: 'Mala12345' });
    expect(r.body.message).toBe(M.M02);
    await advance(request, 14 * 60 + 59);
    const during = await anon(request).post('/auth/login', PERSONAS.ana);
    expect(during.status).toBe(429);
    expect(during.body.message).toBe(M.M02);
    await advance(request, 2);
    expect((await anon(request).post('/auth/login', PERSONAS.ana)).status).toBe(200);
  });
  test('TC-038 deniega a un cliente el acceso a funciones de administrador', async ({ request }) => {
    const ana = await login(request, 'ana');
    expect((await ana.get('/admin/agenda')).status).toBe(403);
    expect((await ana.get('/admin/bookings')).status).toBe(403);
  });
  test('TC-039 invalida el token al cerrar sesión', async ({ request }) => {
    const ana = await login(request, 'ana');
    expect((await ana.post('/auth/logout')).status).toBe(200);
    expect((await ana.get('/auth/me')).status).toBe(401);
  });
  test('TC-040 mantiene la sesión del cliente a los 59 s de inactividad', async ({ request }) => {
    const ana = await login(request, 'ana');
    await advance(request, 59);
    expect((await ana.get('/auth/me')).status).toBe(200);
  });
  test('TC-041 cierra la sesión del cliente a los 61 s de inactividad', async ({ request }) => {
    const ana = await login(request, 'ana');
    await advance(request, 61);
    const r = await ana.get('/auth/me');
    expect(r.status).toBe(401);
    expect(r.body.code).toBe('SESSION_EXPIRED');
    expect(r.body.message).toBe(M.M03);
    expect((await ana.get('/auth/me')).body.code).toBe('SESSION_EXPIRED'); // el token quedó invalidado
  });
  test('TC-042 el refresco de disponibilidad mantiene viva la sesión', async ({ request }) => {
    const ana = await login(request, 'ana');
    for (let i = 0; i < 10; i++) {
      await advance(request, 30);
      const r = await ana.get(`/availability?serviceId=1&date=${D}`);
      expect(r.status, `refresco ${i}`).toBe(200);
    }
    expect((await ana.get('/auth/me')).status).toBe(200); // 5 min después
  });
  test('TC-043 cierra la sesión del administrador a los 15 min', async ({ request }) => {
    const marta = await login(request, 'marta');
    await advance(request, 14 * 60);
    expect((await marta.get('/admin/agenda')).status).toBe(200);
    await advance(request, 14 * 60); // 14 min desde la última actividad
    expect((await marta.get('/admin/agenda')).status).toBe(200);
    await advance(request, 16 * 60);
    const r = await marta.get('/admin/agenda');
    expect(r.status).toBe(401);
    expect(r.body.message).toBe(M.M03);
  });
  test('TC-045 impide el acceso a un administrador desactivado', async ({ request }) => {
    const r = await anon(request).post('/auth/login', PERSONAS.pedro);
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('ACCOUNT_DISABLED');
  });
});

test.describe('HU-003 Recuperación de contraseña', () => {
  const forgot = (request: any, email = PERSONAS.ana.email) => anon(request).post('/auth/forgot', { email });
  const tk = async (request: any) => (await tokens(request, PERSONAS.ana.email, 'reset'))[0].token as string;

  test('TC-046 restablece la contraseña con el enlace a los 29 min 59 s', async ({ request }) => {
    await setNow(request, `${D}T10:00:00`);
    await forgot(request);
    const t = await tk(request);
    await setNow(request, `${D}T10:29:59`);
    expect((await anon(request).post('/auth/reset', { token: t, password: 'Nueva2026!' })).status).toBe(200);
    expect((await anon(request).post('/auth/login', { email: PERSONAS.ana.email, password: 'Nueva2026!' })).status).toBe(200);
  });
  test('TC-047 rechaza el enlace a los 30 min 01 s', async ({ request }) => {
    await setNow(request, `${D}T10:00:00`);
    await forgot(request);
    const t = await tk(request);
    await setNow(request, `${D}T10:30:01`);
    expect((await anon(request).post('/auth/reset', { token: t, password: 'Nueva2026!' })).status).toBe(410);
  });
  test('TC-048 no reutiliza el enlace de un solo uso', async ({ request }) => {
    await forgot(request);
    const t = await tk(request);
    expect((await anon(request).post('/auth/reset', { token: t, password: 'Nueva2026!' })).status).toBe(200);
    expect((await anon(request).post('/auth/reset', { token: t, password: 'Otra2026!x' })).status).toBe(400);
  });
  test('TC-049 muestra el mismo mensaje para un correo inexistente', async ({ request }) => {
    const a = await forgot(request, 'sin.cuenta@dominio.com');
    const b = await forgot(request);
    expect(a.body.message).toBe(M.M04);
    expect(b.body.message).toBe(M.M04);
    expect(await outbox(request, 'sin.cuenta@dominio.com')).toHaveLength(0);
  });
  test('TC-050 cierra las sesiones activas al cambiar la contraseña', async ({ request }) => {
    const s1 = await login(request, 'ana');
    const s2 = await login(request, 'ana');
    await forgot(request);
    await anon(request).post('/auth/reset', { token: await tk(request), password: 'Nueva2026!' });
    expect((await s1.get('/auth/me')).status).toBe(401);
    expect((await s2.get('/auth/me')).status).toBe(401);
  });
  test('TC-051 rechaza una nueva contraseña de 7 caracteres', async ({ request }) => {
    await forgot(request);
    const r = await anon(request).post('/auth/reset', { token: await tk(request), password: 'Nueva12' });
    expect(r.status).toBe(400);
  });
  test('TC-052 niega la recuperación a un administrador', async ({ request }) => {
    const r = await forgot(request, PERSONAS.marta.email);
    expect(r.body.message).toBe(M.M04); // sin revelar nada
    expect(await outbox(request, PERSONAS.marta.email, 'reset')).toHaveLength(0);
  });
});
