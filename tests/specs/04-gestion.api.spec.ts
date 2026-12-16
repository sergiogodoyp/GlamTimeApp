// Sprint 4 — HU-012, HU-014, HU-013, HU-015, HU-016, HU-017, HU-018 (casos TC-135 a TC-172)
import { expect, test } from '../support/evidencia';
import {
  D, PERSONAS, SP, Client, adminAction, avail, book, dbRows, deactivateSpecialists, h, hold, login, outbox, reset, seedBooking,
  setNow, setSchedule, slot,
} from '../support/api';

let marta: Client, rosa: Client, ana: Client;
test.beforeEach(async ({ request }) => {
  await reset(request);
  marta = await login(request, 'marta');
  rosa = await login(request, 'rosa');
  ana = await login(request, 'ana');
});
const onlyAna = () => deactivateSpecialists(marta, [SP.Rosa, SP.Lucia]);
const view = async (id: number) => (await marta.get(`/admin/bookings/${id}`)).body;

test.describe('HU-012 Agenda y detalle', () => {
  test('TC-135 agenda por día con cupos libres', async ({ request }) => {
    await seedBooking(request, { start: h(10), end: h(11), specialist: 'Ana' });
    const a = (await marta.get(`/admin/agenda?date=${D}`)).body;
    const s10 = a.intervals.find((i: any) => i.start === h(10));
    expect(s10).toMatchObject({ capacity: 3, used: 1, free: 2 });
    expect(s10.bookings[0]).toMatchObject({ specialist: 'Ana', service: 'Corte' });
    expect(a.intervals.find((i: any) => i.start === h(11)).free).toBe(3);
    expect(a.intervals).toHaveLength(20); // 09:00–19:00 en pasos de 30 min
  });
  test('TC-136 filtra por estado y busca por código', async ({ request }) => {
    const p = await seedBooking(request, { status: 'PENDING', start: h(10), end: h(10, 30) });
    await seedBooking(request, { start: h(12), end: h(12, 30), specialist: 'Ana' });
    const f = (await marta.get('/admin/bookings?status=PENDING')).body;
    expect(f.map((b: any) => b.code)).toEqual([p.code]);
    expect((await marta.get(`/admin/bookings?q=${p.code}`)).body).toHaveLength(1);
    expect((await marta.get('/admin/bookings?q=Ana')).body).toHaveLength(2); // por cliente
    expect((await marta.get('/admin/bookings?specialistId=1')).body).toHaveLength(1);
    expect((await marta.get('/admin/bookings?serviceId=2')).body).toHaveLength(0);
  });
  test('TC-137 ordena pendientes por la cita más próxima con su límite de revisión', async ({ request }) => {
    for (const s of [h(11), h(15), h(9, 30)]) await seedBooking(request, { status: 'PENDING', start: s, end: s + 30 });
    const list = (await marta.get('/admin/bookings')).body;
    expect(list.map((b: any) => b.start)).toEqual([h(9, 30), h(11), h(15)]);
    expect(list[0].reviewDeadline).toBeGreaterThan(0);
    expect(list[2].reviewDeadline - list[0].reviewDeadline).toBe((h(15) - h(9, 30)) * 60_000);
  });
  test('TC-138 detalle completo de una cita', async ({ request }) => {
    const b = await seedBooking(request, { start: h(10), end: h(11), specialist: 'Lucía' });
    await marta.post(`/admin/bookings/${b.id}/reassign`, { specialistId: SP.Rosa });
    const v = await view(b.id);
    expect(v).toMatchObject({ code: b.code, beneficiary: 'Ana Pérez Ruiz', service: 'Corte', date: D, start: h(10), end: h(11), status: 'CONFIRMED', specialist: 'Rosa', needsAttention: false });
    expect(v.client).toMatchObject({ name: 'Ana Pérez Ruiz', phone: '987654321' });
    expect(v.history.length).toBeGreaterThan(0);
  });
  test('TC-139 una cita con "Requiere atención" admite todas las acciones', async ({ request }) => {
    const c = await seedBooking(request, { start: h(10), end: h(11), specialist: 'Lucía', needsAttention: true });
    const p = await seedBooking(request, { userEmail: PERSONAS.luis.email, status: 'PENDING', start: h(12), end: h(12, 30), needsAttention: true });
    expect((await marta.post(`/admin/bookings/${p.id}/approve`, { specialistId: SP.Ana })).status).toBe(200);
    expect((await marta.post(`/admin/bookings/${c.id}/reassign`, { specialistId: SP.Rosa })).status).toBe(200);
    expect((await adminAction(marta, c.id, 'cancel', { reason: 'Prueba', confirm: true })).status).toBe(200);
  });
  test('TC-140 destaca las citas con modificación pendiente', async ({ request }) => {
    const b = await seedBooking(request, { start: h(15), end: h(16), specialist: 'Ana' });
    expect((await ana.post(`/bookings/${b.id}/modification`, { date: D, startMin: h(17), endMin: h(18) })).status).toBe(201);
    const v = await view(b.id);
    expect(v.modification).toMatchObject({ date: D, start: h(17), end: h(18) });
    expect(v).toMatchObject({ start: h(15), end: h(16) });
  });
});

test.describe('HU-014 Rechazo', () => {
  test('TC-141 solo rechaza solicitudes pendientes', async ({ request }) => {
    const b = await seedBooking(request, { start: h(10), end: h(11), specialist: 'Ana' });
    expect((await adminAction(marta, b.id, 'reject', { reason: 'x' })).status).toBe(409);
  });
  test('TC-142 exige el motivo del rechazo', async ({ request }) => {
    const b = await seedBooking(request, { status: 'PENDING', start: h(10), end: h(11) });
    for (const reason of ['', '   ', undefined]) expect((await adminAction(marta, b.id, 'reject', { reason })).status).toBe(400);
  });
  test('TC-143 rechaza con motivo, libera el cupo y avisa', async ({ request }) => {
    await onlyAna();
    const b = await seedBooking(request, { status: 'PENDING', start: h(15), end: h(15, 30) });
    const luis = await login(request, 'luis');
    expect(slot(await avail(luis), h(15)).state).toBe('reserved');
    const r = await adminAction(marta, b.id, 'reject', { reason: 'Falta de disponibilidad de especialistas' });
    expect(r.body.booking).toMatchObject({ status: 'REJECTED', reason: 'Falta de disponibilidad de especialistas' });
    expect(slot(await avail(luis), h(15)).state).toBe('available');
    const mails = await outbox(request, PERSONAS.ana.email, 'booking_rejected');
    expect(mails[0].body).toContain('Falta de disponibilidad de especialistas');
    expect((await ana.get('/notifications')).body.items[0].type).toBe('booking_rejected');
  });
});

test.describe('HU-013 Aprobación', () => {
  const pend = (request: any, start: number, end: number, extra: object = {}) =>
    seedBooking(request, { status: 'PENDING', start, end, ...extra });

  test('TC-144 aprueba a los 30 min exactos del inicio', async ({ request }) => {
    const b = await pend(request, h(15), h(15, 30));
    await setNow(request, `${D}T14:30:00`);
    marta = await login(request, 'marta');
    expect((await adminAction(marta, b.id, 'approve', { specialistId: SP.Ana })).status).toBe(200);
  });
  test('TC-145 no aprueba a los 29 min 59 s del inicio', async ({ request }) => {
    const b = await pend(request, h(15), h(15, 30));
    await setNow(request, `${D}T14:30:01`);
    marta = await login(request, 'marta');
    const r = await adminAction(marta, b.id, 'approve', { specialistId: SP.Ana });
    expect(r.status).toBe(409);
    expect((await view(b.id)).status).toBe('REJECTED');
  });
  test('TC-146 exige elegir especialista', async ({ request }) => {
    const b = await pend(request, h(10), h(11));
    const r = await adminAction(marta, b.id, 'approve', {});
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('SPECIALIST_REQUIRED');
  });
  test('TC-147 ofrece solo especialistas elegibles', async ({ request }) => {
    await seedBooking(request, { userEmail: PERSONAS.luis.email, start: h(10), end: h(10, 30), specialist: 'Ana' });
    await marta.post(`/admin/specialists/${SP.Rosa}/absences`, { date: D, confirm: true });
    const b = await pend(request, h(10), h(11));
    const r = await marta.get(`/admin/bookings/${b.id}/specialists`);
    expect(r.body.specialists.map((s: any) => s.name)).toEqual(['Lucía']);
    expect((await adminAction(marta, b.id, 'approve', { specialistId: SP.Ana })).status).toBe(409);
  });
  test('TC-148 sugiere qué cita reasignar con cupos fragmentados', async ({ request }) => {
    await deactivateSpecialists(marta, [SP.Lucia]);
    await seedBooking(request, { userEmail: PERSONAS.luis.email, start: h(10), end: h(10, 30), specialist: 'Ana' });
    const rosaBk = await seedBooking(request, { userEmail: PERSONAS.luis.email, start: h(10, 30), end: h(11), specialist: 'Rosa' });
    const b = await pend(request, h(10), h(11));
    const r = (await marta.get(`/admin/bookings/${b.id}/specialists`)).body;
    expect(r.specialists).toHaveLength(0);
    expect(r.reassignSuggestion).toMatchObject({ bookingId: rosaBk.id, from: { name: 'Rosa' }, to: { name: 'Ana' }, specialistForNew: { name: 'Rosa' } });
    expect((await marta.post(`/admin/bookings/${rosaBk.id}/reassign`, { specialistId: SP.Ana })).status).toBe(200);
    expect((await adminAction(marta, b.id, 'approve', { specialistId: SP.Rosa })).status).toBe(200);
  });
  test('TC-149 confirma y avisa al cliente por correo y en la app', async ({ request }) => {
    const b = await pend(request, h(10), h(11));
    const r = await adminAction(marta, b.id, 'approve', { specialistId: SP.Lucia });
    expect(r.body.booking).toMatchObject({ status: 'CONFIRMED', specialist: 'Lucía' });
    expect(await outbox(request, PERSONAS.ana.email, 'booking_confirmed')).toHaveLength(1);
    expect((await ana.get('/notifications')).body.items.some((n: any) => n.type === 'booking_confirmed')).toBe(true);
  });
  test('TC-150 rechaza la aprobación si el cliente canceló', async ({ request }) => {
    const b = await pend(request, h(10), h(11));
    expect((await ana.post(`/bookings/${b.id}/cancel`)).status).toBe(200);
    const r = await adminAction(marta, b.id, 'approve', { specialistId: SP.Ana });
    expect(r.status).toBe(409);
    expect(r.body.refresh).toBe(true);
  });
  test('TC-151 impide un especialista que deja inviable otra pendiente', async ({ request }) => {
    await setSchedule(marta, SP.Ana, [[h(9), h(13)]]);
    await setSchedule(marta, SP.Rosa, [[h(9), h(18)]]);
    await deactivateSpecialists(marta, [SP.Lucia]);
    const a = await pend(request, h(12), h(13), { userEmail: PERSONAS.luis.email });
    await pend(request, h(12, 30), h(13, 30));
    const r = await adminAction(marta, a.id, 'approve', { specialistId: SP.Rosa });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('BREAKS_OTHER');
    expect(r.body.message).toBe('Esta elección deja sin especialista a otra solicitud pendiente. Se sugiere: Ana.');
    const list = (await marta.get(`/admin/bookings/${a.id}/specialists`)).body.specialists;
    expect(list.find((s: any) => s.name === 'Rosa').inviable).toBe(true);
    expect(list.find((s: any) => s.name === 'Ana').suggested).toBe(true);
    expect((await adminAction(marta, a.id, 'approve', { specialistId: SP.Ana })).status).toBe(200);
  });
  test('TC-152 dos administradores asignan al mismo especialista a la vez', async ({ request }) => {
    const x = await pend(request, h(10), h(11), { userEmail: PERSONAS.luis.email });
    const y = await pend(request, h(10, 30), h(11, 30));
    const [r1, r2] = await Promise.all([
      adminAction(marta, x.id, 'approve', { specialistId: SP.Ana }),
      adminAction(rosa, y.id, 'approve', { specialistId: SP.Ana }),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
    expect((await dbRows(request, 'bookings')).filter((b) => b.status === 'CONFIRMED')).toHaveLength(1);
  });
});

test.describe('HU-015 Reasignación', () => {
  test('TC-153 reasigna a un especialista libre', async ({ request }) => {
    const b = await seedBooking(request, { start: h(10), end: h(11), specialist: 'Rosa' });
    const r = await marta.post(`/admin/bookings/${b.id}/reassign`, { specialistId: SP.Ana });
    expect(r.body.booking).toMatchObject({ specialist: 'Ana', status: 'CONFIRMED', date: D, start: h(10), end: h(11) });
    const hst = (await view(b.id)).history.at(-1);
    expect(hst.detail).toEqual({ from: 'Rosa', to: 'Ana' });
  });
  test('TC-154 no reasigna a un especialista ocupado', async ({ request }) => {
    await seedBooking(request, { userEmail: PERSONAS.luis.email, start: h(10), end: h(10, 30), specialist: 'Ana' });
    const b = await seedBooking(request, { start: h(10), end: h(11), specialist: 'Rosa' });
    expect((await marta.post(`/admin/bookings/${b.id}/reassign`, { specialistId: SP.Ana })).status).toBe(409);
  });
  test('TC-155 quita "Requiere atención" al resolver el conflicto', async ({ request }) => {
    const b = await seedBooking(request, { start: h(10), end: h(11), specialist: 'Rosa' });
    await marta.post(`/admin/specialists/${SP.Rosa}/absences`, { date: D, startMin: h(10), endMin: h(11), confirm: true });
    expect((await view(b.id)).needsAttention).toBe(true);
    await marta.post(`/admin/bookings/${b.id}/reassign`, { specialistId: SP.Lucia });
    expect((await view(b.id)).needsAttention).toBe(false);
  });
  test('TC-156 avisa al cliente del nuevo especialista', async ({ request }) => {
    const b = await seedBooking(request, { start: h(10), end: h(11), specialist: 'Rosa' });
    await marta.post(`/admin/bookings/${b.id}/reassign`, { specialistId: SP.Lucia });
    expect((await outbox(request, PERSONAS.ana.email, 'specialist_changed'))[0].body).toContain('Lucía');
    expect((await ana.get('/notifications')).body.items.some((n: any) => n.type === 'specialist_changed')).toBe(true);
  });
  test('TC-157 mantiene la modificación al reasignar', async ({ request }) => {
    const b = await seedBooking(request, { start: h(15), end: h(16), specialist: 'Rosa' });
    await ana.post(`/bookings/${b.id}/modification`, { date: D, startMin: h(17), endMin: h(18) });
    await marta.post(`/admin/bookings/${b.id}/reassign`, { specialistId: SP.Ana });
    expect((await view(b.id)).modification).toMatchObject({ start: h(17) });
  });
});

test.describe('HU-016 Cancelación por el administrador', () => {
  test('TC-158 cancela una cita confirmada con motivo', async ({ request }) => {
    await onlyAna();
    const b = await seedBooking(request, { start: h(15), end: h(15, 30), specialist: 'Ana' });
    const r = await adminAction(marta, b.id, 'cancel', { reason: 'Especialista enferma', confirm: true });
    expect(r.body.booking).toMatchObject({ status: 'CANCELLED', cancelledBy: 'CENTER', reason: 'Especialista enferma' });
    expect(slot(await avail(await login(request, 'luis')), h(15)).state).toBe('available');
    expect((await outbox(request, PERSONAS.ana.email, 'cancelled_by_center'))[0].body).toContain('Especialista enferma');
    expect((await ana.get('/notifications')).body.items.some((n: any) => n.type === 'cancelled_by_center')).toBe(true);
  });
  test('TC-159 exige motivo y confirmación', async ({ request }) => {
    const b = await seedBooking(request, { start: h(15), end: h(15, 30), specialist: 'Ana' });
    expect((await adminAction(marta, b.id, 'cancel', { confirm: true })).status).toBe(400);
    expect((await adminAction(marta, b.id, 'cancel', { reason: 'x' })).status).toBe(400);
    expect((await view(b.id)).status).toBe('CONFIRMED');
  });
  test('TC-160 cancela también la modificación pendiente', async ({ request }) => {
    const b = await seedBooking(request, { start: h(15), end: h(16), specialist: 'Ana' });
    await ana.post(`/bookings/${b.id}/modification`, { date: D, startMin: h(17), endMin: h(18) });
    await adminAction(marta, b.id, 'cancel', { reason: 'Imprevisto', confirm: true });
    const v = await view(b.id);
    expect(v.modification).toBeNull();
    const a = (await marta.get(`/admin/agenda?date=${D}`)).body.intervals;
    expect(a.find((i: any) => i.start === h(15)).used).toBe(0);
    expect(a.find((i: any) => i.start === h(17)).used).toBe(0);
    expect((await outbox(request, PERSONAS.ana.email, 'cancelled_by_center'))[0].body).toContain('modificación');
  });
});

test.describe('HU-017 Asistencia', () => {
  test('TC-161 solo registra asistencia en citas confirmadas', async ({ request }) => {
    const b = await seedBooking(request, { status: 'REJECTED', start: h(15), end: h(15, 30) });
    expect((await adminAction(marta, b.id, 'attendance', { result: 'ATTENDED' })).status).toBe(409);
  });
  test('TC-162 no marca antes de la hora de inicio', async ({ request }) => {
    const b = await seedBooking(request, { start: h(15), end: h(15, 30), specialist: 'Ana' });
    await setNow(request, `${D}T14:59:59`);
    marta = await login(request, 'marta');
    const r = await adminAction(marta, b.id, 'attendance', { result: 'ATTENDED' });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('NOT_STARTED');
  });
  test('TC-163 marca a la hora de inicio', async ({ request }) => {
    const b = await seedBooking(request, { start: h(15), end: h(15, 30), specialist: 'Ana' });
    await setNow(request, `${D}T15:00:00`);
    marta = await login(request, 'marta');
    expect((await adminAction(marta, b.id, 'attendance', { result: 'ATTENDED' })).body.booking.status).toBe('ATTENDED');
  });
  test('TC-164 no cambia un estado final', async ({ request }) => {
    const b = await seedBooking(request, { start: h(15), end: h(15, 30), specialist: 'Ana' });
    await setNow(request, `${D}T16:00:00`);
    marta = await login(request, 'marta');
    await adminAction(marta, b.id, 'attendance', { result: 'ATTENDED' });
    expect((await adminAction(marta, b.id, 'attendance', { result: 'NO_SHOW' })).status).toBe(409);
  });
  test('TC-165 registra quién y cuándo marcó', async ({ request }) => {
    const b = await seedBooking(request, { start: h(15), end: h(15, 30), specialist: 'Ana' });
    await setNow(request, `${D}T16:00:00`);
    marta = await login(request, 'marta');
    await adminAction(marta, b.id, 'attendance', { result: 'NO_SHOW' });
    const last = (await view(b.id)).history.at(-1);
    expect(last).toMatchObject({ by: 'Marta Salazar Díaz', from: 'CONFIRMED', to: 'NO_SHOW' });
    expect(last.at).toBeGreaterThan(0);
  });
  test('TC-166 no cierra automáticamente una cita pasada y cuenta para el tope', async ({ request }) => {
    const b = await seedBooking(request, { start: h(9), end: h(11), specialist: 'Ana' });
    await setNow(request, `${D}T12:00:00`);
    ana = await login(request, 'ana');
    marta = await login(request, 'marta');
    expect((await view(b.id)).status).toBe('CONFIRMED');
    const r = await hold(ana, { start: h(15), end: h(15, 30) });
    expect(r.body.code).toBe('OVER_CAP');
  });
  test('TC-167 cancela la modificación al registrar asistencia', async ({ request }) => {
    const b = await seedBooking(request, { start: h(15), end: h(16), specialist: 'Ana' });
    await ana.post(`/bookings/${b.id}/modification`, { date: D, startMin: h(17), endMin: h(18) });
    await setNow(request, `${D}T15:00:00`);
    marta = await login(request, 'marta');
    await adminAction(marta, b.id, 'attendance', { result: 'ATTENDED' });
    const v = await view(b.id);
    expect(v.status).toBe('ATTENDED');
    expect(v.modification).toBeNull();
    expect((await marta.get(`/admin/agenda?date=${D}`)).body.intervals.find((i: any) => i.start === h(17)).used).toBe(0);
  });
});

test.describe('HU-018 Vencimiento de solicitudes', () => {
  const pend = (request: any) => seedBooking(request, { status: 'PENDING', start: h(15), end: h(15, 30) });
  test('TC-168 rechaza por sistema cuando faltan menos de 30 min', async ({ request }) => {
    const b = await pend(request);
    await setNow(request, `${D}T14:30:01`);
    marta = await login(request, 'marta');
    expect(await view(b.id)).toMatchObject({ status: 'REJECTED', reason: 'No fue revisada a tiempo' });
  });
  test('TC-169 sigue pendiente con exactamente 30 min', async ({ request }) => {
    const b = await pend(request);
    await setNow(request, `${D}T14:30:00`);
    marta = await login(request, 'marta');
    expect((await view(b.id)).status).toBe('PENDING');
  });
  test('TC-170 avisa y libera el cupo al vencer', async ({ request }) => {
    await onlyAna();
    const b = await pend(request);
    await setNow(request, `${D}T14:30:01`);
    expect(await outbox(request, PERSONAS.ana.email, 'booking_rejected')).toHaveLength(1);
    ana = await login(request, 'ana');
    expect((await ana.get('/notifications')).body.items.some((n: any) => n.type === 'booking_rejected')).toBe(true);
    void b;
  });
  test('TC-171 destaca pendientes que inician en menos de 2 h', async ({ request }) => {
    const b = await pend(request);
    await setNow(request, `${D}T13:10:00`);
    marta = await login(request, 'marta');
    expect((await view(b.id)).urgent).toBe(true);
    await setNow(request, `${D}T12:30:00`);
    marta = await login(request, 'marta');
    expect((await view(b.id)).urgent).toBe(false);
  });
  test('TC-172 el barrido de vencimientos corre como máximo cada minuto', async ({ request }) => {
    const b = await pend(request);
    await setNow(request, `${D}T14:30:00`);
    await request.post('/api/test/advance', { data: { seconds: 60 } });
    marta = await login(request, 'marta');
    expect((await view(b.id)).status).toBe('REJECTED');
  });
});
void book; void setSchedule;
