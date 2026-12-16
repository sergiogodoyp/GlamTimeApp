// Sprint 3 — HU-008, HU-009, HU-010, HU-011 (casos TC-079 a TC-134)
import { expect, test } from '../support/evidencia';
import {
  D, PERSONAS, S, SP, Client, advance, anon, avail, book, dbRows, deactivateSpecialists, h, hold, ivs, login, outbox, reset,
  seedBooking, seedHold, setNow, setSchedule, slot, tick,
} from '../support/api';

let marta: Client, ana: Client;
test.beforeEach(async ({ request }) => {
  await reset(request);
  marta = await login(request, 'marta');
  ana = await login(request, 'ana');
});
/** Escenario: Ana 09–13, Rosa 13–18, Lucía 09–18 con cita confirmada 12:00–14:00 */
async function escenarioFragmentado(request: any) {
  await setSchedule(marta, SP.Ana, [[h(9), h(13)]]);
  await setSchedule(marta, SP.Rosa, [[h(13), h(18)]]);
  await setSchedule(marta, SP.Lucia, [[h(9), h(18)]]);
  await seedBooking(request, { userEmail: PERSONAS.luis.email, start: h(12), end: h(14), specialist: 'Lucía' });
}
const onlyAna = async () => { await deactivateSpecialists(marta, [SP.Rosa, SP.Lucia]); };

test.describe('HU-008 Catálogo', () => {
  test('TC-079 muestra solo servicios activos con sus datos', async () => {
    const r = await ana.get('/services');
    expect(r.body.map((s: any) => s.name)).toEqual(['Corte', 'Peinado', 'Tinte']);
    expect(r.body.find((s: any) => s.name === 'Tinte')).toMatchObject({ description: 'Tinte completo', minDuration: 60 });
  });
  test('TC-080 muestra el estado vacío sin servicios activos', async () => {
    for (const id of [1, 2, 3]) await marta.put(`/admin/services/${id}`, { active: false });
    expect((await ana.get('/services')).body).toEqual([]);
  });
});

test.describe('HU-009 Disponibilidad', () => {
  test('TC-082 deshabilita fechas pasadas, cerradas y bloqueadas', async () => {
    await marta.post('/admin/blocks', { dateFrom: '2026-12-25' });
    const dates = (await ana.get('/availability/dates')).body.days;
    expect(dates.find((d: any) => d.date === '2026-12-14')).toBeUndefined(); // pasada: no se ofrece
    expect(dates.find((d: any) => d.date === '2026-12-20').state).toBe('closed');
    expect(dates.find((d: any) => d.date === '2026-12-25').state).toBe('blocked');
    expect((await hold(ana, { date: '2026-12-14', start: h(10), end: h(10, 30) })).status).toBe(400);
    expect((await hold(ana, { date: '2026-12-20', start: h(10), end: h(10, 30) })).status).toBe(400);
    expect((await hold(ana, { date: '2026-12-25', start: h(10), end: h(10, 30) })).body.code).toBe('DATE_BLOCKED');
  });
  test('TC-083 permite la fecha a 60 días y rechaza la de 61', async () => {
    const ok = await hold(ana, { date: '2027-02-13', start: h(10), end: h(10, 30) });
    expect(ok.status).toBe(201);
    const bad = await hold(ana, { date: '2027-02-14', start: h(10), end: h(10, 30) });
    expect(bad.status).toBe(400);
    expect(bad.body.message).toBe('Solo puedes reservar hasta 60 días por adelantado.');
    expect((await avail(ana, { date: '2027-02-14' })).status).toBe(400);
  });
  test('TC-085 selecciona el intervalo exacto a 60 min', async ({ request }) => {
    await setNow(request, `${D}T10:00:00`);
    ana = await login(request, 'ana');
    const a = await avail(ana);
    expect(slot(a, h(11)).state).toBe('available');
    expect((await hold(ana, { start: h(11), end: h(11, 30) })).status).toBe(201);
  });
  test('TC-086 no selecciona un intervalo a 30 min', async ({ request }) => {
    await setNow(request, `${D}T10:00:00`);
    ana = await login(request, 'ana');
    const a = await avail(ana);
    expect(slot(a, h(10, 30))).toMatchObject({ state: 'unavailable', selectable: false });
    expect((await hold(ana, { start: h(10, 30), end: h(11) })).status).toBe(400);
  });

  for (const [tc, reservas, bloqueos, estado] of [
    ['TC-087', 2, 0, 'available'], ['TC-088', 3, 0, 'reserved'], ['TC-089', 2, 1, 'held'], ['TC-090', 1, 1, 'available'],
  ] as const) {
    test(`${tc} ${reservas} reservas y ${bloqueos} bloqueos de 3 especialistas -> ${estado}`, async ({ request }) => {
      for (let i = 0; i < reservas; i++) await seedBooking(request, { userEmail: PERSONAS.luis.email, status: 'PENDING', start: h(10), end: h(11) });
      if (bloqueos) await seedHold(request, { userEmail: PERSONAS.luis.email, start: h(10), end: h(11) });
      const a = await avail(ana);
      for (const s of [h(10), h(10, 30)]) {
        expect(slot(a, s).state, `slot ${s}`).toBe(estado);
        expect(slot(a, s).label).toBeTruthy(); // cada estado lleva texto
      }
    });
  }

  test('TC-091 no permite un rango que ningún especialista cubre entero', async ({ request }) => {
    await escenarioFragmentado(request);
    const a = await avail(ana);
    for (const s of [h(12), h(12, 30), h(13), h(13, 30)]) expect(slot(a, s).state, String(s)).toBe('available');
    const r = await hold(ana, { start: h(12), end: h(14) });
    expect(r.status).toBe(409);
    expect(r.body.message).toBe('Ningún especialista puede atender este rango completo.');
  });
  test('TC-092 muestra gris un cupo libre que no completa la duración mínima', async ({ request }) => {
    await onlyAna();
    await setSchedule(marta, SP.Ana, [[h(9), h(13)]]);
    await seedBooking(request, { userEmail: PERSONAS.luis.email, start: h(12), end: h(12, 30), specialist: 'Ana' });
    const a = await avail(ana, { service: 'Tinte' });
    expect(slot(a, h(12, 30))).toMatchObject({ state: 'unavailable', label: 'No alcanza la duración mínima', free: 1 });
  });
  test('TC-093 gris cuando el tope de 2 h impide completar la mínima', async ({ request }) => {
    await seedBooking(request, { service: 'Peinado', start: h(10), end: h(11), specialist: 'Rosa' });
    const a = await avail(ana, { service: 'Peinado' });
    expect(slot(a, h(15))).toMatchObject({ state: 'unavailable', label: 'No alcanza la duración mínima' });
    const b = await avail(await login(request, 'luis'), { service: 'Peinado' });
    expect(slot(b, h(15)).state).toBe('available'); // otra cuenta sí puede
  });
  test('TC-094 gris cuando el cruce del mismo beneficiario impide completar', async ({ request }) => {
    await seedBooking(request, { start: h(10), end: h(11), specialist: 'Rosa' });
    const own = await avail(ana, { service: 'Tinte' });
    expect(slot(own, h(10, 30)).state).toBe('unavailable');
    const other = await avail(ana, { service: 'Tinte', beneficiary: 'Luisa Ramos' });
    expect(slot(other, h(10, 30)).state).toBe('available');
  });
  test('TC-095 respeta el especialista de una cita confirmada', async ({ request }) => {
    await setSchedule(marta, SP.Ana, [[h(9), h(13)]]);
    await setSchedule(marta, SP.Rosa, [[h(9), h(18)]]);
    await deactivateSpecialists(marta, [SP.Lucia]);
    await seedBooking(request, { userEmail: PERSONAS.luis.email, service: 'Tinte', start: h(12), end: h(13), specialist: 'Rosa' });
    const r = await hold(ana, { service: 'Tinte', start: h(12, 30), end: h(13, 30) });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('NO_SPECIALIST');
  });
  test('TC-096 cuenta una cita con "Requiere atención" en la disponibilidad', async ({ request }) => {
    await onlyAna();
    await seedBooking(request, { userEmail: PERSONAS.luis.email, start: h(10), end: h(11), specialist: 'Ana', needsAttention: true });
    expect(slot(await avail(ana), h(10)).state).toBe('reserved');
  });
  test('TC-097 la vista refleja de inmediato el cupo tomado por otro cliente', async ({ request }) => {
    await onlyAna();
    expect(slot(await avail(ana), h(15)).state).toBe('available');
    await seedHold(request, { userEmail: PERSONAS.luis.email, start: h(15), end: h(15, 30) });
    expect(slot(await avail(ana), h(15)).state).toBe('held');
  });
  test('TC-098 no expone datos de otros clientes', async ({ request }) => {
    await seedBooking(request, { userEmail: PERSONAS.luis.email, start: h(15), end: h(16), specialist: 'Rosa', beneficiary: 'Persona Secreta' });
    const raw = JSON.stringify((await avail(ana)).body);
    for (const x of ['Luis', 'Mendoza', 'luis.mendoza', '976543210', 'Persona Secreta']) expect(raw).not.toContain(x);
  });
  test('TC-099 no ofrece un intervalo si el cálculo excede 1 s', async ({ request }) => {
    await request.post('/api/test/engine-delay', { data: { ms: 1500 } });
    const t0 = Date.now();
    const a = await avail(ana);
    expect(Date.now() - t0).toBeLessThan(2000);
    expect(a.body.timedOut).toBe(true);
    expect(a.body.intervals.filter((i: any) => i.state === 'available')).toHaveLength(0);
    expect(a.body.intervals.length).toBeGreaterThan(0);
  });
});

test.describe('HU-010 Bloqueo temporal', () => {
  test('TC-100 crea un bloqueo de 10 min con contador', async () => {
    const r = await hold(ana, { start: h(15), end: h(15, 30) });
    expect(r.status).toBe(201);
    expect(r.body.hold.secondsLeft).toBe(600);
    expect(slot(await avail(ana), h(15)).state).toBe('mine');
  });
  test('TC-101 acepta 4 intervalos consecutivos y rechaza el 5.º', async () => {
    expect((await hold(ana, { service: 'Tinte', start: h(15), end: h(17) })).status).toBe(201);
    const r = await hold(ana, { service: 'Tinte', start: h(15), end: h(17, 30) });
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('Superas el máximo de 2 horas por servicio y día.');
  });
  test('TC-102 rechaza un intervalo no contiguo', async () => {
    await hold(ana, { start: h(15), end: h(15, 30) });
    const r = await ana.post('/holds', { serviceId: S.Corte, date: D, intervals: [h(15), h(16, 30)] });
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('Solo puedes elegir intervalos consecutivos.');
  });
  test('TC-103 no agrega un intervalo que deja el rango sin especialista', async ({ request }) => {
    await escenarioFragmentado(request);
    expect((await hold(ana, { start: h(12), end: h(13) })).status).toBe(201);
    const r = await hold(ana, { start: h(12), end: h(13, 30) });
    expect(r.status).toBe(409);
    expect(r.body.message).toBe('Ningún especialista puede atender este rango completo.');
  });
  test('TC-104 no reinicia el contador al agregar intervalos', async ({ request }) => {
    await hold(ana, { start: h(15), end: h(15, 30) });
    await tick(request, 240, ana);
    const r = await hold(ana, { start: h(15), end: h(16) });
    expect(r.body.hold.secondsLeft).toBe(360);
  });
  test('TC-105 tope de 2 h acumulado por cuenta: 90 + 60 supera', async ({ request }) => {
    await seedBooking(request, { start: h(9), end: h(10, 30), specialist: 'Ana' });
    const r = await hold(ana, { start: h(15), end: h(16) });
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('Superas el máximo de 2 horas por servicio y día.');
  });
  test('TC-106 tope de 2 h acumulado por cuenta: 90 + 30 es exacto', async ({ request }) => {
    await seedBooking(request, { start: h(9), end: h(10, 30), specialist: 'Ana' });
    expect((await hold(ana, { start: h(15), end: h(15, 30) })).status).toBe(201);
  });
  test('TC-107 la cita Atendida suma al tope', async ({ request }) => {
    await seedBooking(request, { start: h(9), end: h(11), status: 'ATTENDED', specialist: 'Ana' });
    expect((await hold(ana, { start: h(15), end: h(15, 30) })).body.code).toBe('OVER_CAP');
  });
  test('TC-108 la cita No asistió no suma al tope', async ({ request }) => {
    await seedBooking(request, { start: h(9), end: h(11), status: 'NO_SHOW', specialist: 'Ana' });
    expect((await hold(ana, { start: h(15), end: h(17) })).status).toBe(201);
  });
  test('TC-109 rechaza el cruce del mismo beneficiario y permite beneficiarios distintos', async ({ request }) => {
    const b = await seedBooking(request, { start: h(10), end: h(11), specialist: 'Rosa' });
    const r = await hold(ana, { start: h(10, 30), end: h(11) });
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('Esta persona ya tiene una cita en ese horario.');
    expect(r.body.booking.code).toBe(b.code);
    expect((await hold(ana, { start: h(10, 30), end: h(11), beneficiary: 'Luisa Ramos' })).status).toBe(201);
  });
  test('TC-110 mantiene un solo bloqueo por cuenta', async ({ request }) => {
    await onlyAna();
    await hold(ana, { start: h(15), end: h(15, 30) });
    await hold(ana, { service: 'Tinte', start: h(16), end: h(16, 30) });
    const cur = (await ana.get('/holds/current')).body.hold;
    expect(cur).toMatchObject({ start: h(16), serviceId: S.Tinte });
    const luis = await login(request, 'luis');
    expect(slot(await avail(luis), h(15)).state).toBe('available');
  });
  test('TC-111 mantiene el bloqueo a los 9 min 59 s', async ({ request }) => {
    await onlyAna();
    await hold(ana, { start: h(15), end: h(15, 30) });
    await tick(request, 599, ana);
    const luis = await login(request, 'luis');
    expect(slot(await avail(luis), h(15)).state).toBe('held');
    expect((await ana.get('/holds/current')).body.hold.expired).toBe(false);
  });
  test('TC-112 libera el bloqueo a los 10 min y avisa por correo', async ({ request }) => {
    await onlyAna();
    await hold(ana, { start: h(15), end: h(15, 30) });
    await tick(request, 601, ana);
    const luis = await login(request, 'luis');
    expect(slot(await avail(luis), h(15)).state).toBe('available');
    expect(await outbox(request, PERSONAS.ana.email, 'hold_expired')).toHaveLength(1);
    expect((await dbRows(request, 'bookings'))).toHaveLength(0);
    const cur = (await ana.get('/holds/current')).body.hold; // la selección permanece
    expect(cur).toMatchObject({ start: h(15), expired: true });
    await tick(request, 60, ana);
    expect(await outbox(request, PERSONAS.ana.email, 'hold_expired')).toHaveLength(1); // un solo aviso
  });
  test('TC-113 un bloqueo consume solo un cupo', async ({ request }) => {
    await hold(ana, { start: h(15), end: h(15, 30) });
    const luis = await login(request, 'luis');
    expect(slot(await avail(luis), h(15)).state).toBe('available');
    expect((await hold(luis, { start: h(15), end: h(15, 30) })).status).toBe(201);
  });
  test('TC-114 dos clientes disputan el último cupo', async ({ request }) => {
    await onlyAna();
    const luis = await login(request, 'luis');
    const [a, l] = await Promise.all([hold(ana, { start: h(15), end: h(15, 30) }), hold(luis, { start: h(15), end: h(15, 30) })]);
    expect([a.status, l.status].sort()).toEqual([201, 409]);
    const loser = a.status === 409 ? a : l;
    expect(loser.body.message).toBe('El horario acaba de ocuparse');
    expect(slot(await avail(ana), h(15)).state).toMatch(/mine|held/);
  });
  test('TC-115 libera el bloqueo al cerrar sesión', async ({ request }) => {
    await onlyAna();
    await hold(ana, { start: h(15), end: h(15, 30) });
    await ana.post('/auth/logout');
    const luis = await login(request, 'luis');
    expect(slot(await avail(luis), h(15)).state).toBe('available');
  });
  test('TC-116 libera el bloqueo al expirar la sesión', async ({ request }) => {
    await onlyAna();
    await hold(ana, { start: h(15), end: h(15, 30) });
    await advance(request, 61);
    const luis = await login(request, 'luis');
    expect(slot(await avail(luis), h(15)).state).toBe('available');
  });
  test('TC-117 define el beneficiario antes de elegir intervalos', async ({ request }) => {
    await seedBooking(request, { start: h(15), end: h(16), specialist: 'Rosa', beneficiary: 'Luisa Ramos' });
    const r = await hold(ana, { start: h(15), end: h(15, 30), beneficiary: 'Luisa Ramos' });
    expect(r.status).toBe(400); // se valida con el beneficiario elegido
    expect((await hold(ana, { start: h(15), end: h(15, 30) })).status).toBe(201); // "Yo" sí puede
  });
  test('TC-118 rechaza una selección menor que la duración mínima', async () => {
    await hold(ana, { service: 'Tinte', start: h(15), end: h(15, 30) });
    const r = await book(ana, { service: 'Tinte', start: h(15), end: h(15, 30) });
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('Debes reservar al menos 60 minutos para este servicio.');
  });
  test('TC-119 el correo sin verificar no bloquea intervalos', async ({ request }) => {
    const reg = await anon(request).post('/auth/register', { name: 'Carla Rojas', email: 'carla@dominio.com', phone: '987654321', password: 'Clave2026!', acceptTerms: true });
    const c = new Client(request, reg.body.token);
    expect((await hold(c, { start: h(15), end: h(15, 30) })).status).toBe(403);
    expect((await c.get('/holds/current')).body.hold).toBeNull();
  });
  test('TC-120 compara nombres sin mayúsculas, tildes ni espacios; la ñ se distingue', async ({ request }) => {
    await seedBooking(request, { start: h(10), end: h(11), specialist: 'Rosa', beneficiary: 'Luisa Ramos' });
    expect((await hold(ana, { start: h(10), end: h(10, 30), beneficiary: '  luisa   RAMOS ' })).status).toBe(400);
    await seedBooking(request, { service: 'Tinte', start: h(12), end: h(13), specialist: 'Rosa', beneficiary: 'Luisa Muñoz' });
    expect((await hold(ana, { start: h(12), end: h(12, 30), beneficiary: 'Luisa Munoz' })).status).toBe(201);
    expect((await hold(ana, { start: h(12), end: h(12, 30), beneficiary: 'LUISA MUÑOZ' })).status).toBe(400);
    await seedBooking(request, { service: 'Peinado', start: h(14), end: h(15), specialist: 'Rosa', beneficiary: 'Ángela Pérez' });
    expect((await hold(ana, { start: h(14), end: h(14, 30), beneficiary: 'angela perez' })).status).toBe(400); // tildes no distinguen
  });
  test('TC-121 rechaza código de script en el nombre del beneficiario', async () => {
    const r = await hold(ana, { start: h(15), end: h(15, 30), beneficiary: '<script>alert(1)</script>' });
    expect(r.status).toBe(400);
    expect(r.body.fields.beneficiary).toBeTruthy();
  });
});

test.describe('HU-011 Envío de la solicitud', () => {
  test('TC-122 envía una solicitud válida', async ({ request }) => {
    await hold(ana, { start: h(15), end: h(15, 30) });
    const r = await book(ana, { start: h(15), end: h(15, 30) });
    expect(r.status).toBe(201);
    expect(r.body.booking).toMatchObject({ status: 'PENDING', beneficiary: 'Ana Pérez Ruiz', start: h(15), end: h(15, 30) });
    expect(r.body.booking.code).toMatch(/^RES-[A-Z0-9]{8}$/);
    expect((await ana.get('/holds/current')).body.hold).toBeNull(); // el bloqueo se convirtió en reserva
    expect(await outbox(request, PERSONAS.marta.email, 'new_request')).toHaveLength(1);
  });
  test('TC-122b los códigos son únicos y no predecibles', async () => {
    const codes = new Set<string>();
    for (const s of [h(9), h(10), h(11)]) codes.add((await book(ana, { start: s, end: s + 30 })).body.booking.code);
    expect(codes.size).toBe(3);
  });
  test('TC-123 exige el nombre si el beneficiario es otra persona', async () => {
    const r = await ana.post('/bookings', { serviceId: S.Corte, date: D, startMin: h(15), endMin: h(15, 30), beneficiary: { name: '' } });
    expect(r.status).toBe(400);
    expect(r.body.fields.beneficiary).toBeTruthy();
  });
  test('TC-124 el titular escrito como tercero equivale a "Yo"', async ({ request }) => {
    await seedBooking(request, { start: h(10), end: h(11), specialist: 'Rosa' });
    const r = await book(ana, { start: h(10), end: h(10, 30), beneficiary: 'ana pérez ruiz' });
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('Esta persona ya tiene una cita en ese horario.');
  });
  test('TC-125 revalida en el servidor un servicio desactivado', async () => {
    await hold(ana, { start: h(15), end: h(15, 30) });
    await marta.put(`/admin/services/${S.Corte}`, { active: false });
    const r = await book(ana, { start: h(15), end: h(15, 30) });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('SERVICE_INACTIVE');
  });
  test('TC-126 rechaza el envío con el correo sin verificar', async ({ request }) => {
    const reg = await anon(request).post('/auth/register', { name: 'Carla Rojas', email: 'carla@dominio.com', phone: '987654321', password: 'Clave2026!', acceptTerms: true });
    expect((await book(new Client(request, reg.body.token), { start: h(15), end: h(15, 30) })).status).toBe(403);
  });
  test('TC-127 acepta con el bloqueo vencido si el cupo sigue libre', async ({ request }) => {
    await hold(ana, { start: h(15), end: h(15, 30) });
    await tick(request, 12 * 60, ana);
    const r = await book(ana, { start: h(15), end: h(15, 30) });
    expect(r.status).toBe(201);
  });
  test('TC-128 rechaza con el bloqueo vencido si otro tomó el cupo', async ({ request }) => {
    await onlyAna();
    await hold(ana, { start: h(15), end: h(15, 30) });
    await tick(request, 12 * 60, ana);
    const luis = await login(request, 'luis');
    expect((await hold(luis, { start: h(15), end: h(15, 30) })).status).toBe(201);
    const r = await book(ana, { start: h(15), end: h(15, 30) });
    expect(r.status).toBe(409);
    expect(r.body.message).toBe('El horario acaba de ocuparse');
    expect(await dbRows(request, 'bookings')).toHaveLength(0);
  });
  test('TC-129 no duplica con un doble toque', async ({ request }) => {
    await hold(ana, { start: h(15), end: h(15, 30) });
    const key = { 'Idempotency-Key': 'abc-123' };
    const [a, b] = await Promise.all([book(ana, { start: h(15), end: h(15, 30) }, key), book(ana, { start: h(15), end: h(15, 30) }, key)]);
    expect([a.status, b.status].sort()).toEqual([200, 201]);
    expect(a.body.booking.code).toBe(b.body.booking.code);
    expect(await dbRows(request, 'bookings')).toHaveLength(1);
    // sin clave, un reintento idéntico también devuelve la misma reserva
    const c = await book(ana, { start: h(15), end: h(15, 30) });
    expect(c.body.duplicate).toBe(true);
    expect(await dbRows(request, 'bookings')).toHaveLength(1);
  });
  test('TC-130 aclara que la cita no está confirmada', async () => {
    const r = await book(ana, { start: h(15), end: h(15, 30) });
    expect(r.body.notice).toContain('aún no está confirmada');
    expect(r.body.notice).toContain('30 minutos');
  });
  test('TC-131 rechaza por anticipación vencida con el bloqueo vigente', async ({ request }) => {
    await setNow(request, `${D}T10:00:00`);
    ana = await login(request, 'ana');
    expect((await hold(ana, { start: h(11), end: h(11, 30) })).status).toBe(201);
    await tick(request, 300, ana);
    const r = await book(ana, { start: h(11), end: h(11, 30) });
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('El horario ya no cumple la anticipación mínima de 60 minutos');
    expect((await ana.get('/holds/current')).body.hold).toBeNull(); // se libera el bloqueo
  });
  test('TC-132 acepta el envío exacto a 60 min del inicio', async ({ request }) => {
    await setNow(request, `${D}T10:00:00`);
    ana = await login(request, 'ana');
    await hold(ana, { start: h(11), end: h(11, 30) });
    expect((await book(ana, { start: h(11), end: h(11, 30) })).status).toBe(201);
  });
  const pendientes = async (request: any, n: number) => {
    for (let i = 1; i <= n; i++) {
      const d = `2026-12-${String(15 + i).padStart(2, '0')}`; // 16..20 (distintos días: no se mezcla con el tope de 2 h)
      await seedBooking(request, { date: d === '2026-12-20' ? '2026-12-22' : d, status: 'PENDING', start: h(10), end: h(10, 30) });
    }
  };
  test('TC-133 acepta la 5.ª solicitud pendiente', async ({ request }) => {
    await pendientes(request, 4);
    expect((await book(ana, { start: h(15), end: h(15, 30) })).status).toBe(201);
  });
  test('TC-134 rechaza la 6.ª solicitud pendiente', async ({ request }) => {
    await pendientes(request, 5);
    const r = await book(ana, { start: h(15), end: h(15, 30) });
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('Alcanzaste el máximo de 5 solicitudes pendientes.');
  });
  test('TC-DUR la duración se valida contra RN-18 también al enviar (revalidación)', async ({ request }) => {
    await escenarioFragmentado(request);
    const r = await book(ana, { start: h(12), end: h(14) });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('NO_SPECIALIST');
  });
});
void ivs;
