// Sprint 2 — HU-004, HU-006, HU-007, HU-005 (casos TC-053 a TC-078)
import { expect, test } from '../support/evidencia';
import { D, S, SP, Client, avail, book, h, hold, ivs, login, outbox, reset, seedBooking, slot, PERSONAS } from '../support/api';

let marta: Client;
test.beforeEach(async ({ request }) => {
  await reset(request);
  marta = await login(request, 'marta');
});
const weekly = (spans: [number, number][], days = [1, 2, 3, 4, 5, 6]) =>
  ({ days: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ dow: d, open: days.includes(d), spans: days.includes(d) ? spans : [] })) });

test.describe('HU-004 Servicios', () => {
  test('TC-053 crea un servicio con duración mínima de 60 min', async () => {
    const r = await marta.post('/admin/services', { name: 'Balayage', description: 'Tinte completo', minDuration: 60 });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ active: true, minDuration: 60 });
  });
  test('TC-054 acepta duraciones mínimas de 30 y 120 min', async () => {
    expect((await marta.post('/admin/services', { name: 'Express', minDuration: 30 })).status).toBe(201);
    expect((await marta.post('/admin/services', { name: 'Spa', minDuration: 120 })).status).toBe(201);
  });
  test('TC-055 rechaza duraciones de 150 y 45 min', async () => {
    for (const m of [150, 45]) {
      const r = await marta.post('/admin/services', { name: `Mal ${m}`, minDuration: m });
      expect(r.status, String(m)).toBe(400);
      expect(r.body.fields.minDuration).toBeTruthy();
    }
  });
  test('TC-056 rechaza un nombre de servicio repetido', async () => {
    for (const n of ['Corte', 'corte']) expect((await marta.post('/admin/services', { name: n, minDuration: 30 })).status).toBe(400);
  });
  test('TC-057 desactiva en vez de eliminar un servicio con reservas', async ({ request }) => {
    const b = await seedBooking(request, { start: h(10), end: h(10, 30) });
    const r = await marta.del(`/admin/services/${S.Corte}`);
    expect(r.body).toMatchObject({ deleted: false, deactivated: true });
    const ana = await login(request, 'ana');
    expect((await ana.get(`/bookings/${b.code}`)).body).toMatchObject({ status: 'CONFIRMED', service: 'Corte', start: h(10) });
  });
  test('TC-058 no admite reservas nuevas de un servicio inactivo', async ({ request }) => {
    const ana = await login(request, 'ana');
    expect((await ana.get('/services')).body.map((s: any) => s.name)).not.toContain('Manicure');
    const r = await book(ana, { service: 'Manicure', start: h(15), end: h(15, 30) });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('SERVICE_INACTIVE');
  });
  test('TC-059 cambiar la duración mínima no toca las reservas existentes', async ({ request }) => {
    const b = await seedBooking(request, { service: 'Tinte', start: h(10), end: h(11) });
    expect((await marta.put(`/admin/services/${S.Tinte}`, { minDuration: 90 })).body.minDuration).toBe(90);
    const ana = await login(request, 'ana');
    expect((await ana.get(`/bookings/${b.code}`)).body.durationMin).toBe(60);
  });
});

test.describe('HU-006 Horario semanal', () => {
  test('TC-060 horario partido de lunes a sábado', async ({ request }) => {
    expect((await marta.put('/admin/hours/weekly', weekly([[540, 780], [900, 1140]]))).status).toBe(200);
    const ana = await login(request, 'ana');
    const a = await avail(ana);
    const starts = a.body.intervals.map((i: any) => i.start);
    expect(starts).toContain(h(9));
    expect(starts).toContain(h(12, 30));
    expect(starts).not.toContain(h(13));
    expect(starts).not.toContain(h(14, 30));
    expect(starts).toContain(h(15));
    expect(starts).toContain(h(18, 30));
    expect(starts).not.toContain(h(19)); // TC-084: ningún intervalo fuera de los tramos
  });
  test('TC-084 muestra intervalos de 30 min solo dentro de los tramos del horario partido', async ({ request }) => {
    // Horario partido 09:00–13:00 y 15:00–19:00; se consulta el 15/12/2026 (D)
    expect((await marta.put('/admin/hours/weekly', weekly([[540, 780], [900, 1140]]))).status).toBe(200);
    const ana = await login(request, 'ana');
    const a = await avail(ana, { date: D });
    expect(a.status).toBe(200);
    const starts: number[] = a.body.intervals.map((i: any) => i.start);
    const esperados = [...ivs(540, 780), ...ivs(900, 1140)];
    expect(starts).toEqual(esperados); // exactamente 8 + 8 intervalos, de 09:00 a 13:00 y de 15:00 a 19:00
    expect(starts.filter((s) => s >= 780 && s < 900)).toEqual([]); // ninguno entre 13:00 y 15:00
    expect(starts.every((s) => (s - 540) % 30 === 0)).toBe(true);
  });
  test('TC-061 rechaza tramos superpuestos o invertidos', async () => {
    for (const spans of [[[540, 780], [720, 900]], [[780, 540]], [[540, 540]]]) {
      const r = await marta.put('/admin/hours/weekly', weekly(spans as [number, number][]));
      expect(r.status, JSON.stringify(spans)).toBe(400);
    }
  });
  test('TC-062 acepta cierre a las 24:00 y rechaza horas fuera de la rejilla', async () => {
    expect((await marta.put('/admin/hours/weekly', weekly([[540, 1440]]))).status).toBe(200);
    expect((await marta.put('/admin/hours/weekly', weekly([[540, 1470]]))).status).toBe(400);
    expect((await marta.put('/admin/hours/weekly', weekly([[555, 1140]]))).status).toBe(400);
  });
  test('TC-063 marca "Requiere atención" al acortar el horario', async ({ request }) => {
    const b = await seedBooking(request, { start: h(18), end: h(19), specialist: 'Ana' });
    const short = weekly([[540, 1080]]); // cierre 19:00 -> 18:00
    const r = await marta.put('/admin/hours/weekly', short);
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('AFFECTED_BOOKINGS');
    expect(r.body.affected.map((a: any) => a.id)).toEqual([b.id]);
    // no se aplicó
    expect((await marta.get('/admin/hours')).body.weekly[2].spans).toEqual([[540, 1140]]);
    expect((await marta.put('/admin/hours/weekly', { ...short, confirm: true })).status).toBe(200);
    const v = (await marta.get(`/admin/bookings/${b.id}`)).body;
    expect(v).toMatchObject({ status: 'CONFIRMED', needsAttention: true });
    expect(await outbox(request, PERSONAS.marta.email, 'needs_attention')).toHaveLength(1);
    expect(await outbox(request, PERSONAS.ana.email, 'needs_attention')).toHaveLength(1);
  });
  test('TC-064 no ofrece horarios en un día cerrado', async ({ request }) => {
    const ana = await login(request, 'ana');
    const dates = (await ana.get('/availability/dates')).body.days;
    expect(dates.find((d: any) => d.date === '2026-12-20').state).toBe('closed');
    expect((await avail(ana, { date: '2026-12-20' })).body.intervals).toHaveLength(0);
  });
});

test.describe('HU-007 Fechas especiales y bloqueos', () => {
  test('TC-065 un horario especial prevalece sobre el semanal', async ({ request }) => {
    expect((await marta.post('/admin/special-dates', { date: '2026-12-24', spans: [[540, 780]] })).status).toBe(201);
    const ana = await login(request, 'ana');
    const starts = (await avail(ana, { date: '2026-12-24' })).body.intervals.map((i: any) => i.start);
    expect(Math.min(...starts)).toBe(h(9));
    expect(Math.max(...starts)).toBe(h(12, 30));
  });
  test('TC-066 bloquea un rango de fechas', async ({ request }) => {
    expect((await marta.post('/admin/blocks', { dateFrom: '2026-12-25', dateTo: '2026-12-26', reason: 'Navidad' })).status).toBe(201);
    const ana = await login(request, 'ana');
    const days = (await ana.get('/availability/dates')).body.days;
    for (const d of ['2026-12-25', '2026-12-26']) expect(days.find((x: any) => x.date === d).state).toBe('blocked');
    expect(days.find((x: any) => x.date === '2026-12-24').state).toBe('open');
  });
  test('TC-067 bloquea un rango de horas de un día', async ({ request }) => {
    expect((await marta.post('/admin/blocks', { dateFrom: D, startMin: h(14), endMin: h(16) })).status).toBe(201);
    const ana = await login(request, 'ana');
    const starts = (await avail(ana)).body.intervals.map((i: any) => i.start);
    for (const s of [h(14), h(14, 30), h(15), h(15, 30)]) expect(starts).not.toContain(s);
    expect(starts).toContain(h(13, 30));
    expect(starts).toContain(h(16));
  });
  test('TC-068 rechaza en el servidor una reserva en horas bloqueadas', async ({ request }) => {
    await marta.post('/admin/blocks', { dateFrom: D, startMin: h(14), endMin: h(16) });
    const ana = await login(request, 'ana');
    const r = await book(ana, { start: h(14, 30), end: h(15) });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('OUTSIDE_HOURS');
  });
  test('TC-069 advierte y rige el último cambio ante horario especial y bloqueo', async ({ request }) => {
    await marta.post('/admin/special-dates', { date: '2026-12-24', spans: [[540, 780]] });
    const warn = await marta.post('/admin/blocks', { dateFrom: '2026-12-24' });
    expect(warn.status).toBe(409);
    expect(warn.body.code).toBe('CONFLICT_WARNING');
    expect((await marta.post('/admin/blocks', { dateFrom: '2026-12-24', acknowledgeConflict: true })).status).toBe(201);
    const ana = await login(request, 'ana');
    const state = async () => (await ana.get('/availability/dates')).body.days.find((x: any) => x.date === '2026-12-24').state;
    expect(await state()).toBe('blocked'); // el bloqueo fue lo último
    const warn2 = await marta.post('/admin/special-dates', { date: '2026-12-24', spans: [[600, 720]] });
    expect(warn2.body.code).toBe('CONFLICT_WARNING');
    await marta.post('/admin/special-dates', { date: '2026-12-24', spans: [[600, 720]], acknowledgeConflict: true });
    expect(await state()).toBe('open'); // ahora rige el horario especial
  });
  test('TC-070 quita un bloqueo y vuelve al horario semanal', async ({ request }) => {
    const id = (await marta.post('/admin/blocks', { dateFrom: '2026-12-25' })).body.id;
    expect((await marta.del(`/admin/blocks/${id}`)).status).toBe(200);
    const ana = await login(request, 'ana');
    expect((await ana.get('/availability/dates')).body.days.find((x: any) => x.date === '2026-12-25').state).toBe('open');
  });
  test('TC-071 marca "Requiere atención" con reservas afectadas por un bloqueo', async ({ request }) => {
    const b = await seedBooking(request, { start: h(14), end: h(15), specialist: 'Lucía' });
    const body = { dateFrom: D, startMin: h(14), endMin: h(16) };
    const r = await marta.post('/admin/blocks', body);
    expect(r.status).toBe(409);
    expect(r.body.affected[0].code).toBe(b.code);
    expect((await marta.post('/admin/blocks', { ...body, confirm: true })).status).toBe(201);
    expect((await marta.get(`/admin/bookings/${b.id}`)).body).toMatchObject({ status: 'CONFIRMED', needsAttention: true });
    expect(await outbox(request, PERSONAS.ana.email, 'needs_attention')).toHaveLength(1);
  });
});

test.describe('HU-005 Especialistas', () => {
  const capacity = async (at: number) => {
    const a = (await marta.get(`/admin/agenda?date=${D}`)).body.intervals.find((i: any) => i.start === at);
    return a?.capacity ?? 0;
  };
  test('TC-072 crea un especialista', async () => {
    const r = await marta.post('/admin/specialists', { name: 'Lucía Torres' });
    expect(r.status).toBe(201);
    expect(r.body.active).toBe(true);
  });
  test('TC-073 hereda la jornada del centro por defecto', async () => {
    const r = await marta.post('/admin/specialists', { name: 'Rosa Quispe' });
    expect(r.body.schedule).toBeNull();
    expect(await capacity(h(9))).toBe(4);
    expect(await capacity(h(18, 30))).toBe(4);
    expect(await capacity(h(8, 30))).toBe(0);
  });
  test('TC-074 registra una ausencia parcial', async () => {
    expect((await marta.post(`/admin/specialists/${SP.Rosa}/absences`, { date: D, startMin: h(14), endMin: h(18) })).status).toBe(201);
    expect(await capacity(h(13, 30))).toBe(3);
    expect(await capacity(h(14))).toBe(2);
    expect(await capacity(h(17, 30))).toBe(2);
    expect(await capacity(h(18))).toBe(3);
  });
  test('TC-075 cuenta solo especialistas activos, en jornada y sin ausencia', async () => {
    await marta.post(`/admin/specialists/${SP.Rosa}/absences`, { date: D, startMin: h(11), endMin: h(12) });
    await marta.put(`/admin/specialists/${SP.Lucia}`, { active: false });
    expect(await capacity(h(11))).toBe(1);
  });
  test('TC-076 no cuenta capacidad fuera del horario del centro', async () => {
    await marta.put(`/admin/specialists/${SP.Ana}`, { schedule: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, [[480, 1200]]])) });
    expect(await capacity(h(8, 30))).toBe(0);
    expect(await capacity(h(9))).toBe(3);
  });
  test('TC-077 lista las reservas afectadas antes de desactivar', async ({ request }) => {
    const b = await seedBooking(request, { start: h(10), end: h(11), specialist: 'Lucía' });
    const r = await marta.put(`/admin/specialists/${SP.Lucia}`, { active: false });
    expect(r.status).toBe(409);
    expect(r.body.affected.map((a: any) => a.id)).toEqual([b.id]);
    expect((await marta.get('/admin/specialists')).body[2].active).toBe(true); // nada cambió todavía
  });
  test('TC-078 no cancela las reservas afectadas', async ({ request }) => {
    const b = await seedBooking(request, { start: h(10), end: h(11), specialist: 'Lucía' });
    const body = { date: D, startMin: h(9), endMin: h(19) };
    expect((await marta.post(`/admin/specialists/${SP.Lucia}/absences`, body)).status).toBe(409);
    expect((await marta.post(`/admin/specialists/${SP.Lucia}/absences`, { ...body, confirm: true })).status).toBe(201);
    expect((await marta.get(`/admin/bookings/${b.id}`)).body).toMatchObject({ status: 'CONFIRMED', needsAttention: true });
    expect(await outbox(request, PERSONAS.marta.email, 'needs_attention')).toHaveLength(1);
  });
  test('TC-078b la cita vuelve a la normalidad al reasignarla (indicador resuelto)', async ({ request }) => {
    const b = await seedBooking(request, { start: h(10), end: h(11), specialist: 'Lucía' });
    await marta.post(`/admin/specialists/${SP.Lucia}/absences`, { date: D, startMin: h(9), endMin: h(19), confirm: true });
    expect((await marta.post(`/admin/bookings/${b.id}/reassign`, { specialistId: SP.Ana })).status).toBe(200);
    expect((await marta.get(`/admin/bookings/${b.id}`)).body.needsAttention).toBe(false);
    const ana = await login(request, 'ana');
    expect((await ana.get('/notifications')).body.items.some((n: any) => n.type === 'attention_resolved')).toBe(true);
  });
});
void slot; void hold;
