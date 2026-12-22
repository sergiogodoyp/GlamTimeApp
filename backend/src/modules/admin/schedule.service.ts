// Reglas de horarios, fechas especiales y bloqueos del centro (HU-006, HU-007).
// Cada cambio pasa por withConfigChange: si afecta citas ya aceptadas pide confirmación.
import { Span, amap, bad, conflict, isDate, parseJson, validateSpans } from '../../core';
import { tx } from '../../db';
import { withConfigChange } from '../../rules';
import { scheduleRepo } from './schedule.repository';

type Body = Record<string, unknown>;
const asBody = (b: unknown): Body => (b && typeof b === 'object' ? (b as Body) : {});
const confirmed = (b: Body) => b.confirm === true;

/** Rango de horas opcional (bloqueo parcial o ausencia parcial): ambos null = día completo. */
export function parseTimeRange(b: Body): { start: number | null; end: number | null } {
  if (b.startMin == null && b.endMin == null) return { start: null, end: null };
  const sm = Number(b.startMin), em = Number(b.endMin);
  if (!Number.isInteger(sm) || !Number.isInteger(em) || sm % 30 || em % 30 || em <= sm || sm < 0 || em > 1440) throw bad('INVALID_SPANS', 'El rango de horas no es válido.');
  return { start: sm, end: em };
}

export const scheduleService = {
  async hours() {
    const weekly = await amap([0, 1, 2, 3, 4, 5, 6], async (d) => {
      const w = await scheduleRepo.weekly(d);
      return { dow: d, open: !!w?.open, spans: parseJson<Span[]>(w?.spans, []) };
    });
    return {
      weekly,
      special: (await scheduleRepo.specialDates()).map((s) => ({ id: s.id, date: s.date, spans: parseJson(s.spans, []), seq: s.seq })),
      blocks: (await scheduleRepo.blocks()).map((b) => ({ id: b.id, dateFrom: b.date_from, dateTo: b.date_to, startMin: b.start_min, endMin: b.end_min, reason: b.reason, seq: b.seq })),
    };
  },

  async saveWeekly(body: unknown) {
    const b = asBody(body);
    if (!Array.isArray(b.days)) throw bad('VALIDATION', 'Datos inválidos.');
    const parsed = (b.days as Body[]).map((d) => ({ dow: Number(d.dow), open: !!d.open, spans: d.open ? validateSpans(d.spans) : [] }));
    for (const d of parsed) if (!(d.dow >= 0 && d.dow <= 6)) throw bad('VALIDATION', 'Día inválido.');
    for (const d of parsed) if (d.open && !d.spans.length) throw bad('INVALID_SPANS', 'Un día abierto necesita al menos un tramo.');
    await tx(() => withConfigChange(confirmed(b), async () => {
      for (const d of parsed) await scheduleRepo.saveWeekly(d.dow, d.open, JSON.stringify(d.spans));
    }));
  },

  async addSpecialDate(body: unknown) {
    const b = asBody(body);
    const date = b.date;
    if (!isDate(date)) throw bad('INVALID_DATE', 'Fecha inválida.');
    const spans = validateSpans(b.spans);
    if (!spans.length) throw bad('INVALID_SPANS', 'Define al menos un tramo.');
    if ((await scheduleRepo.hasFullDayBlock(date)) && b.acknowledgeConflict !== true)
      throw conflict('CONFLICT_WARNING', 'La fecha ya tiene un bloqueo. Al guardar el horario especial regirá el último cambio registrado.');
    const id = await tx(() => withConfigChange(confirmed(b), () => scheduleRepo.replaceSpecialDate(date, JSON.stringify(spans))));
    return { id };
  },
  async deleteSpecialDate(id: number) {
    await tx(() => withConfigChange(true, () => scheduleRepo.deleteSpecialDate(id)));
  },

  async addBlock(body: unknown) {
    const b = asBody(body);
    const from = b.dateFrom, to = b.dateTo ?? b.dateFrom;
    if (!isDate(from) || !isDate(to) || to < from) throw bad('INVALID_DATE', 'Fechas inválidas.');
    const range = parseTimeRange(b);
    if (range.start !== null && to !== from) throw bad('INVALID_DATE', 'El bloqueo parcial aplica a una sola fecha.');
    if (range.start === null && (await scheduleRepo.hasSpecialBetween(from, to)) && b.acknowledgeConflict !== true)
      throw conflict('CONFLICT_WARNING', 'Alguna fecha tiene horario especial. Al guardar el bloqueo regirá el último cambio registrado.');
    const reason = b.reason ? String(b.reason).slice(0, 200) : null;
    const id = await tx(() => withConfigChange(confirmed(b), () => scheduleRepo.insertBlock(from, to, range.start, range.end, reason)));
    return { id };
  },
  async deleteBlock(id: number) {
    await tx(() => withConfigChange(true, () => scheduleRepo.deleteBlock(id)));
  },
};
