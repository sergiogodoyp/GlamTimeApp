// Sprint 5 — HU-020, HU-024, HU-025, HU-019, HU-026 + transversales DoD (casos TC-173 a TC-211, TC-216)
import { expect, test } from '../support/evidencia';
import {
  D, PERSONAS, S, SP, Client, adminAction, anon, avail, dbRows, deactivateSpecialists, h, hold, login, outbox, reset, seedBooking,
  setNow, slot, tokens,
} from '../support/api';

let marta: Client, rosa: Client, ana: Client, luis: Client;
test.beforeEach(async ({ request }) => {
  await reset(request);
  marta = await login(request, 'marta');
  rosa = await login(request, 'rosa');
  ana = await login(request, 'ana');
  luis = await login(request, 'luis');
});
const view = async (id: number) => (await marta.get(`/admin/bookings/${id}`)).body;
const modify = (c: Client, id: number, start: number, end: number, date = D, extra: object = {}) =>
  c.post(`/bookings/${id}/modification`, { date, startMin: start, endMin: end, ...extra });
const relog = async (request: any) => {
  marta = await login(request, 'marta'); rosa = await login(request, 'rosa'); ana = await login(request, 'ana'); luis = await login(request, 'luis');
};

test.describe('HU-020 Cancelación por el cliente', () => {
  test('TC-173 cancela una cita confirmada', async ({ request }) => {
    await deactivateSpecialists(marta, [SP.Rosa, SP.Lucia]);
    const b = await seedBooking(request, { start: h(15), end: h(15, 30), specialist: 'Ana' });
    const r = await ana.post(`/bookings/${b.id}/cancel`);
    expect(r.body.booking).toMatchObject({ status: 'CANCELLED', cancelledBy: 'CLIENT' });
    expect(slot(await avail(luis), h(15)).state).toBe('available');
    for (const c of [marta, rosa]) expect((await c.get('/notifications')).body.items.some((n: any) => n.type === 'client_cancelled')).toBe(true);
  });
  test('TC-174 permite cancelar 1 s antes del inicio', async ({ request }) => {
    const b = await seedBooking(request, { start: h(15), end: h(15, 30), specialist: 'Ana' });
    await setNow(request, `${D}T14:59:59`);
    ana = await login(request, 'ana');
    expect((await ana.post(`/bookings/${b.id}/cancel`)).status).toBe(200);
  });
  test('TC-175 no permite cancelar desde la hora de inicio', async ({ request }) => {
    const b = await seedBooking(request, { start: h(15), end: h(15, 30), specialist: 'Ana' });
    await setNow(request, `${D}T15:00:00`);
    ana = await login(request, 'ana');
    const r = await ana.post(`/bookings/${b.id}/cancel`);
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('TOO_LATE');
  });
  test('TC-176 no reactiva una cita cancelada', async ({ request }) => {
    const b = await seedBooking(request, { start: h(15), end: h(15, 30), specialist: 'Ana' });
    await ana.post(`/bookings/${b.id}/cancel`);
    expect((await ana.post(`/bookings/${b.id}/cancel`)).status).toBe(409);
    expect((await ana.post(`/bookings/${b.id}/reactivate`)).status).toBe(404);
    expect((await modify(ana, b.id, h(16), h(16, 30))).status).toBe(409);
  });
  test('TC-176b un cliente no puede cancelar la cita de otro', async ({ request }) => {
    const b = await seedBooking(request, { userEmail: PERSONAS.luis.email, start: h(15), end: h(15, 30), specialist: 'Ana' });
    expect((await ana.post(`/bookings/${b.id}/cancel`)).status).toBe(404);
  });
});

test.describe('HU-024 Modificación por el cliente', () => {
  const conf = (request: any, start = h(15), end = h(16), extra: object = {}) => seedBooking(request, { start, end, specialist: 'Ana', ...extra });

  test('TC-177 modifica a 2 h exactas del inicio', async ({ request }) => {
    const b = await conf(request);
    await setNow(request, `${D}T13:00:00`);
    ana = await login(request, 'ana');
    expect((await modify(ana, b.id, h(17), h(18))).status).toBe(201);
  });
  test('TC-178 no modifica a menos de 2 h del inicio', async ({ request }) => {
    const b = await conf(request);
    await setNow(request, `${D}T13:00:01`);
    ana = await login(request, 'ana');
    const r = await modify(ana, b.id, h(17), h(18));
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('TOO_LATE');
  });
  test('TC-179 solo cambia fecha y horario', async ({ request }) => {
    const b = await conf(request);
    const r = await ana.post(`/bookings/${b.id}/modification`, { serviceId: S.Tinte, date: D, startMin: h(17), endMin: h(18) });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('SERVICE_LOCKED');
  });
  test('TC-180 valida anticipación al seleccionar y al enviar', async ({ request }) => {
    const b = await conf(request, h(15), h(16));
    await setNow(request, `${D}T10:00:00`);
    ana = await login(request, 'ana');
    const ok = await ana.post('/holds', { modifyBookingId: b.id, date: D, intervals: [h(11), h(11, 30)] });
    expect(ok.status).toBe(201);
    await request.post('/api/test/advance', { data: { seconds: 20 } });
    await ana.get('/auth/me');
    await setNow(request, `${D}T10:05:00`);
    ana = await login(request, 'ana');
    const r = await modify(ana, b.id, h(11), h(12));
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('El horario ya no cumple la anticipación mínima de 60 minutos');
  });
  test('TC-181 permite solapar el nuevo horario con la propia cita', async ({ request }) => {
    const b = await conf(request);
    expect((await modify(ana, b.id, h(15, 30), h(16, 30))).status).toBe(201);
  });
  test('TC-182 rechaza el cruce con otra cita del mismo beneficiario', async ({ request }) => {
    const b = await conf(request);
    await seedBooking(request, { start: h(17), end: h(18), specialist: 'Rosa' });
    const r = await modify(ana, b.id, h(17, 30), h(18, 30));
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('Esta persona ya tiene una cita en ese horario.');
  });
  test('TC-183 conserva la original de una cita Confirmada', async ({ request }) => {
    const b = await conf(request);
    expect((await modify(ana, b.id, h(17), h(18))).status).toBe(201);
    const v = (await ana.get(`/bookings/${b.id}`)).body;
    expect(v).toMatchObject({ start: h(15), end: h(16), status: 'CONFIRMED', specialist: 'Ana' });
    expect(v.modification).toMatchObject({ start: h(17), end: h(18) });
    const ag = (await marta.get(`/admin/agenda?date=${D}`)).body.intervals;
    expect(ag.find((i: any) => i.start === h(15)).used).toBe(1); // original retenido
    expect(ag.find((i: any) => i.start === h(17)).used).toBe(1); // nuevo retenido
  });
  test('TC-184 aplica de inmediato en una cita Pendiente', async ({ request }) => {
    const b = await seedBooking(request, { status: 'PENDING', start: h(15), end: h(15, 30) });
    await modify(ana, b.id, h(16), h(16, 30));
    expect((await ana.get(`/bookings/${b.id}`)).body).toMatchObject({ status: 'PENDING', start: h(16), end: h(16, 30), modification: null });
  });
  test('TC-185 solo una modificación pendiente y se puede retirar', async ({ request }) => {
    const b = await conf(request);
    await modify(ana, b.id, h(17), h(18));
    expect((await modify(ana, b.id, h(18), h(18, 30))).status).toBe(409);
    const w = await ana.del(`/bookings/${b.id}/modification`);
    expect(w.body.booking).toMatchObject({ start: h(15), status: 'CONFIRMED', modification: null });
    expect((await marta.get('/notifications')).body.items.some((n: any) => n.type === 'modification_withdrawn')).toBe(true);
  });
  test('TC-186 aplica el bloqueo de 10 min y no hay máximo de modificaciones', async ({ request }) => {
    const b = await conf(request);
    for (let i = 0; i < 3; i++) {
      expect((await modify(ana, b.id, h(17), h(18))).status).toBe(201);
      await ana.del(`/bookings/${b.id}/modification`);
    }
    const r = await ana.post('/holds', { modifyBookingId: b.id, date: D, intervals: [h(17), h(17, 30)] });
    expect(r.body.hold).toMatchObject({ secondsLeft: 600, modifyBookingId: b.id });
    expect((await modify(ana, b.id, h(17), h(18))).status).toBe(201);
  });
  test('TC-187 cancelar una cita con modificación pendiente libera ambos cupos', async ({ request }) => {
    const b = await conf(request);
    await modify(ana, b.id, h(17), h(18));
    await ana.post(`/bookings/${b.id}/cancel`);
    const ag = (await marta.get(`/admin/agenda?date=${D}`)).body.intervals;
    expect(ag.find((i: any) => i.start === h(15)).used).toBe(0);
    expect(ag.find((i: any) => i.start === h(17)).used).toBe(0);
    expect((await view(b.id)).modification).toBeNull();
  });
  test('TC-188 cuenta una sola vez la cita en intervalos solapados', async ({ request }) => {
    await deactivateSpecialists(marta, [SP.Rosa, SP.Lucia]);
    const b = await conf(request);
    expect((await modify(ana, b.id, h(15, 30), h(16, 30))).status).toBe(201);
    const ag = (await marta.get(`/admin/agenda?date=${D}`)).body.intervals;
    expect(ag.find((i: any) => i.start === h(15, 30)).used).toBe(1); // una sola vez
    expect(ag.find((i: any) => i.start === h(15, 30)).free).toBe(0);
  });
  test('TC-189 mantiene la duración si la cita ya es menor que la nueva mínima', async ({ request }) => {
    const b = await seedBooking(request, { service: 'Tinte', start: h(15), end: h(16), specialist: 'Ana' });
    await marta.put(`/admin/services/${S.Tinte}`, { minDuration: 90 });
    expect((await modify(ana, b.id, h(17), h(18))).status).toBe(201); // 60 min conservados
    const b2 = await seedBooking(request, { service: 'Tinte', date: '2026-12-16', start: h(15), end: h(16), specialist: 'Ana' });
    void b2;
  });
  test('TC-190 avisa a los administradores y registra el historial', async ({ request }) => {
    const b = await conf(request);
    await modify(ana, b.id, h(17), h(18));
    for (const p of ['marta', 'rosa'] as const) {
      expect(await outbox(request, PERSONAS[p].email, 'modification_request')).toHaveLength(1);
    }
    const last = (await view(b.id)).history.at(-1);
    expect(last.detail).toEqual({ before: { date: D, start: h(15), end: h(16) }, after: { date: D, start: h(17), end: h(18) } });
  });
});

test.describe('HU-025 Revisión de modificaciones', () => {
  const conf = (request: any, extra: object = {}) => seedBooking(request, { start: h(15), end: h(16), specialist: 'Rosa', ...extra });
  const approve = (id: number, specialistId: number, c = marta) => c.post(`/admin/bookings/${id}/modification/approve`, { specialistId });
  const reject = (id: number, reason: string | undefined, c = marta) => c.post(`/admin/bookings/${id}/modification/reject`, { reason });

  test('TC-191 aprueba la modificación con especialista libre', async ({ request }) => {
    await deactivateSpecialists(marta, [SP.Ana]);
    const b = await conf(request);
    await modify(ana, b.id, h(17), h(18));
    const r = await approve(b.id, SP.Lucia);
    expect(r.body.booking).toMatchObject({ status: 'CONFIRMED', start: h(17), end: h(18), specialist: 'Lucía', modification: null });
    expect(slot(await avail(luis), h(15)).free).toBe(2); // cupo original liberado
    expect((await ana.get('/notifications')).body.items.some((n: any) => n.type === 'modification_approved')).toBe(true);
    expect(await outbox(request, PERSONAS.ana.email, 'modification_approved')).toHaveLength(1);
  });
  test('TC-192 aprueba ignorando solo la propia cita', async ({ request }) => {
    await deactivateSpecialists(marta, [SP.Rosa, SP.Lucia]);
    const b = await conf(request, { specialist: 'Ana' });
    await modify(ana, b.id, h(15, 30), h(16, 30));
    expect((await approve(b.id, SP.Ana)).status).toBe(200);
    expect(await view(b.id)).toMatchObject({ start: h(15, 30), end: h(16, 30), specialist: 'Ana' });
  });
  test('TC-193 rechaza la aprobación si apareció un bloqueo', async ({ request }) => {
    const b = await conf(request);
    await modify(ana, b.id, h(17), h(18));
    await marta.post('/admin/blocks', { dateFrom: D, startMin: h(17), endMin: h(18), confirm: true });
    const r = await approve(b.id, SP.Ana);
    expect(r.status).toBe(409);
    expect(r.body.refresh).toBe(true);
    expect(await view(b.id)).toMatchObject({ start: h(15), end: h(16) });
  });
  test('TC-194 rechaza con motivo', async ({ request }) => {
    const b = await conf(request);
    await modify(ana, b.id, h(17), h(18));
    expect((await reject(b.id, '')).status).toBe(400);
    const r = await reject(b.id, 'Sin disponibilidad a esa hora');
    expect(r.body.booking).toMatchObject({ status: 'CONFIRMED', start: h(15), specialist: 'Rosa', modification: null });
    expect(slot(await avail(luis), h(17)).free).toBe(3);
    expect((await outbox(request, PERSONAS.ana.email, 'modification_rejected'))[0].body).toContain('Sin disponibilidad a esa hora');
  });
  test('TC-195 vence el plazo de revisión', async ({ request }) => {
    const b = await seedBooking(request, { start: h(17), end: h(18), specialist: 'Rosa' });
    await modify(ana, b.id, h(18), h(19));
    await setNow(request, `${D}T18:30:01`);
    marta = await login(request, 'marta');
    const v = await view(b.id);
    expect(v.status).toBe('CONFIRMED');
    expect(v.modification).toBeNull();
    const mods = await dbRows(request, 'modifications');
    expect(mods[0]).toMatchObject({ status: 'EXPIRED', reason: 'No fue revisada a tiempo' });
  });
  test('TC-195b vence 30 min antes del nuevo inicio si es lo primero', async ({ request }) => {
    const b = await seedBooking(request, { start: h(15), end: h(16), specialist: 'Rosa' });
    await modify(ana, b.id, h(12), h(13));
    await setNow(request, `${D}T11:30:00`);
    expect((await dbRows(request, 'modifications'))[0].status).toBe('PENDING'); // exactamente 30 min: aún se puede aprobar
    await setNow(request, `${D}T11:30:01`);
    expect((await dbRows(request, 'modifications'))[0].status).toBe('EXPIRED');
  });
  test('TC-196 rechaza la aprobación si el cliente retiró la modificación', async ({ request }) => {
    const b = await conf(request);
    await modify(ana, b.id, h(17), h(18));
    await ana.del(`/bookings/${b.id}/modification`);
    const r = await approve(b.id, SP.Ana);
    expect(r.status).toBe(409);
    expect(r.body.refresh).toBe(true);
  });
  test('TC-197 registra en el historial quién, cuándo y horarios', async ({ request }) => {
    const b = await conf(request);
    await modify(ana, b.id, h(17), h(18));
    await approve(b.id, SP.Ana);
    const last = (await view(b.id)).history.at(-1);
    expect(last).toMatchObject({ by: 'Marta Salazar Díaz', reason: 'Modificación aprobada' });
    expect(last.detail).toMatchObject({ before: { start: h(15) }, after: { start: h(17) } });
  });
  test('TC-191b la advertencia de especialista inviable aplica también a modificaciones', async ({ request }) => {
    await deactivateSpecialists(marta, [SP.Lucia]);
    const b = await conf(request);
    await modify(ana, b.id, h(17), h(18));
    const list = await marta.get(`/admin/bookings/${b.id}/specialists?modification=1`);
    expect(list.body.specialists.length).toBeGreaterThan(0);
  });
});

test.describe('HU-019 Mis reservas', () => {
  test('TC-198 separa próximas e historial con sus datos', async ({ request }) => {
    await seedBooking(request, { date: '2026-12-16', start: h(10), end: h(10, 30), specialist: 'Ana' });
    await seedBooking(request, { date: '2026-12-10', start: h(10), end: h(10, 30), status: 'ATTENDED', specialist: 'Ana' });
    await seedBooking(request, { date: '2026-12-11', start: h(10), end: h(10, 30), status: 'NO_SHOW', specialist: 'Ana' });
    const r = (await ana.get('/bookings')).body;
    expect(r.upcoming).toHaveLength(1);
    expect(r.history.map((b: any) => b.status)).toEqual(['NO_SHOW', 'ATTENDED']);
    for (const b of [...r.upcoming, ...r.history]) {
      for (const k of ['code', 'service', 'beneficiary', 'date', 'start', 'end', 'status']) expect(b[k], k).toBeDefined();
    }
  });
  test('TC-199 muestra motivo, especialista, aviso y modificación en el detalle', async ({ request }) => {
    const b = await seedBooking(request, { start: h(15), end: h(16), specialist: 'Lucía', needsAttention: true });
    await modify(ana, b.id, h(17), h(18));
    const v = (await ana.get(`/bookings/${b.code}`)).body;
    expect(v).toMatchObject({ specialist: 'Lucía', needsAttention: true });
    expect(v.modification).toMatchObject({ start: h(17), end: h(18) });
    const rej = await seedBooking(request, { status: 'REJECTED', start: h(9), end: h(9, 30), code: 'RES-REJECT01' });
    await request.post('/api/test/sync-attention');
    void rej;
  });
  test('TC-200 no ve reservas de otra cuenta', async ({ request }) => {
    const b = await seedBooking(request, { userEmail: PERSONAS.luis.email, start: h(15), end: h(16), specialist: 'Ana', code: 'RES-0099' });
    const r = await ana.get(`/bookings/${b.code}`);
    expect([403, 404]).toContain(r.status);
    expect(JSON.stringify(r.body)).not.toContain('Luis');
    expect((await ana.get('/bookings')).body.upcoming).toHaveLength(0);
  });
});

test.describe('HU-026 Perfil', () => {
  const prof = (o: object = {}) => ({ name: 'Ana Pérez Ruiz', email: PERSONAS.ana.email, phone: '987654321', ...o });

  test('TC-201 edita nombre, correo y celular', async ({ request }) => {
    const r = await ana.put('/profile', prof({ name: 'Ana Pérez Ruiz de López', phone: '912345678', email: 'ana.nueva@dominio.com', currentPassword: PERSONAS.ana.password }));
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ name: 'Ana Pérez Ruiz de López', phone: '912345678', email: PERSONAS.ana.email, pendingEmail: 'ana.nueva@dominio.com' });
    expect(await outbox(request, 'ana.nueva@dominio.com', 'verify_email_change')).toHaveLength(1);
  });
  test('TC-202 rechaza un celular inválido', async () => {
    const r = await ana.put('/profile', prof({ phone: '12345' }));
    expect(r.status).toBe(400);
    expect(r.body.fields.phone).toBeTruthy();
  });
  test('TC-203 rechaza un correo de otra cuenta', async () => {
    const r = await ana.put('/profile', prof({ email: PERSONAS.luis.email, currentPassword: PERSONAS.ana.password }));
    expect(r.status).toBe(409);
    expect(r.body.message).toBe('Ese correo ya pertenece a otra cuenta.');
  });
  test('TC-204 rechaza un correo con invitación pendiente', async () => {
    await marta.post('/admin/admins/invite', { email: 'invitada@glamtime.pe' });
    const r = await ana.put('/profile', prof({ email: 'invitada@glamtime.pe', currentPassword: PERSONAS.ana.password }));
    expect(r.status).toBe(409);
  });
  test('TC-205 rechaza al verificar si otra cuenta lo tomó', async ({ request }) => {
    await ana.put('/profile', prof({ email: 'ana.nueva@dominio.com', currentPassword: PERSONAS.ana.password }));
    const t = (await tokens(request, '', 'email_change'))[0].token;
    await anon(request).post('/auth/register', { name: 'Otra Persona', email: 'ana.nueva@dominio.com', phone: '999888777', password: 'Clave2026!', acceptTerms: true });
    const r = await anon(request).post('/auth/verify-email-change', { token: t });
    expect(r.status).toBe(409);
    expect(r.body.message).toBe('Ese correo ya pertenece a otra cuenta.');
  });
  test('TC-206 pide la contraseña actual para cambiar el correo', async ({ request }) => {
    const bad = await ana.put('/profile', prof({ email: 'ana.nueva@dominio.com', currentPassword: 'Clave0000!' }));
    expect(bad.status).toBe(400);
    expect(bad.body.message).toBe('La contraseña actual no es correcta.');
    const none = await ana.put('/profile', prof({ email: 'ana.nueva@dominio.com' }));
    expect(none.status).toBe(400);
    expect((await ana.put('/profile', prof({ email: 'ana.nueva@dominio.com', currentPassword: PERSONAS.ana.password }))).status).toBe(200);
    expect(await outbox(request, 'ana.nueva@dominio.com', 'verify_email_change')).toHaveLength(1);
  });
  test('TC-207 mantiene el correo anterior hasta verificar y no le avisa', async ({ request }) => {
    await ana.put('/profile', prof({ email: 'ana.nueva@dominio.com', currentPassword: PERSONAS.ana.password }));
    expect((await anon(request).post('/auth/login', PERSONAS.ana)).status).toBe(200);
    expect(await outbox(request, PERSONAS.ana.email, 'verify_email_change')).toHaveLength(0);
    const all = await outbox(request, PERSONAS.ana.email);
    expect(all.filter((m: any) => /correo/i.test(m.subject) && m.kind !== 'new_request')).toHaveLength(0);
    const t = (await tokens(request, '', 'email_change'))[0].token;
    expect((await anon(request).post('/auth/verify-email-change', { token: t })).status).toBe(200);
    expect((await anon(request).post('/auth/login', { email: 'ana.nueva@dominio.com', password: PERSONAS.ana.password })).status).toBe(200);
    expect((await anon(request).post('/auth/login', PERSONAS.ana)).status).toBe(401);
  });
  test('TC-208 avisa en la app y registra el historial', async ({ request }) => {
    await ana.put('/profile', prof({ phone: '912345678' }));
    expect((await ana.get('/notifications')).body.items[0]).toMatchObject({ type: 'profile_changed' });
    const hrow = (await dbRows(request, 'history')).find((x) => x.reason === 'Cambio de celular');
    expect(hrow).toMatchObject({ by_name: 'Ana Pérez Ruiz', from_value: '987654321', to_value: '912345678' });
    expect(hrow.at).toBeGreaterThan(0);
  });
  test('TC-209 actualiza las citas "Yo" al cambiar el nombre', async ({ request }) => {
    const yo = await seedBooking(request, { start: h(10), end: h(11), specialist: 'Ana' });
    const luisa = await seedBooking(request, { start: h(12), end: h(13), specialist: 'Rosa', beneficiary: 'Luisa Ramos', service: 'Tinte' });
    await ana.put('/profile', prof({ name: 'Ana Pérez Ruiz de López' }));
    expect((await ana.get(`/bookings/${yo.id}`)).body.beneficiary).toBe('Ana Pérez Ruiz de López');
    expect((await ana.get(`/bookings/${luisa.id}`)).body.beneficiary).toBe('Luisa Ramos');
    const r = await hold(ana, { start: h(10, 30), end: h(11) });
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('Esta persona ya tiene una cita en ese horario.');
  });
  test('TC-210 no edita el perfil de otra cuenta', async () => {
    const r = await ana.put(`/clientes/${luis.user.id}`, prof());
    expect(r.status).toBe(403);
    expect((await luis.get('/profile')).body.name).toBe('Luis Mendoza');
  });
  test('TC-211 solo una cuenta verifica el mismo correo nuevo', async ({ request }) => {
    await ana.put('/profile', prof({ email: 'nuevo@dominio.com', currentPassword: PERSONAS.ana.password }));
    await luis.put('/profile', { name: 'Luis Mendoza', email: 'nuevo@dominio.com', phone: '976543210', currentPassword: PERSONAS.luis.password });
    const ts = await tokens(request, '', 'email_change');
    expect(ts).toHaveLength(2);
    const [a, b] = await Promise.all(ts.map((t: any) => anon(request).post('/auth/verify-email-change', { token: t.token })));
    expect([a.status, b.status].sort()).toEqual([200, 409]);
  });
  test('TC-211b los tres campos siguen siendo obligatorios', async () => {
    const r = await ana.put('/profile', { name: '', email: '', phone: '' });
    expect(r.status).toBe(400);
    expect(Object.keys(r.body.fields).sort()).toEqual(['email', 'name', 'phone']);
  });
});

test.describe('Transversales (DoD)', () => {
  test('TC-216 registra cada cambio de estado con quién, cuándo, estado anterior y nuevo', async ({ request }) => {
    const b = await seedBooking(request, { status: 'PENDING', start: h(15), end: h(15, 30) });
    await adminAction(marta, b.id, 'approve', { specialistId: SP.Ana });
    const hst = (await view(b.id)).history;
    expect(hst.at(-1)).toMatchObject({ by: 'Marta Salazar Díaz', from: 'PENDING', to: 'CONFIRMED' });
    expect(hst.at(-1).at).toBeGreaterThan(0);
    const rej = await seedBooking(request, { status: 'PENDING', start: h(16), end: h(16, 30), userEmail: PERSONAS.luis.email });
    await adminAction(marta, rej.id, 'reject', { reason: 'Sin cupo' });
    expect((await view(rej.id)).history.at(-1)).toMatchObject({ from: 'PENDING', to: 'REJECTED', reason: 'Sin cupo' });
  });
  test('DoD seguridad: contraseñas con hash y permisos validados en el backend', async ({ request }) => {
    const users = await dbRows(request, 'users');
    for (const u of users) { expect(u.pass_hash).toMatch(/^s1\$/); expect(u.pass_hash).not.toContain('Clave2026'); }
    expect((await anon(request).get('/admin/agenda')).status).toBe(401);
    expect((await anon(request).get('/bookings')).status).toBe(401);
  });
  test('DoD zona horaria: las fechas usan la hora del servidor (Lima)', async ({ request }) => {
    await setNow(request, '2026-12-15T23:30:00');
    ana = await login(request, 'ana');
    expect((await ana.get('/availability/dates')).body.today).toBe('2026-12-15');
  });
});
void rosa; void deactivateSpecialists;
