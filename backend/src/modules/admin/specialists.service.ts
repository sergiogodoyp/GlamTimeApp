// Reglas de especialistas, jornadas y ausencias (HU-005).
import { Span, amap, bad, isDate, notFound, parseJson, validPersonName, validateSpans } from '../../core';
import { tx } from '../../db';
import { withConfigChange } from '../../rules';
import { SpecialistRow, specialistsRepo } from './specialists.repository';
import { parseTimeRange } from './schedule.service';

type Body = Record<string, unknown>;
const asBody = (b: unknown): Body => (b && typeof b === 'object' ? (b as Body) : {});
const confirmed = (b: Body) => b.confirm === true;
const NAME_REQUIRED = 'El nombre es obligatorio.';
const nameError = () => bad('VALIDATION', NAME_REQUIRED, { fields: { name: NAME_REQUIRED } });

/** Jornada por día de la semana (0 = domingo) en formato JSON, o null si el especialista sigue el horario del centro. */
function parseSchedule(s: unknown): string | null {
  if (s == null) return null;
  const map = s as Record<string, unknown>;
  const out: Record<string, Span[]> = {};
  for (let d = 0; d <= 6; d++) if (map[d] !== undefined || map[String(d)] !== undefined) out[String(d)] = validateSpans(map[d] ?? map[String(d)]);
  return JSON.stringify(out);
}

const view = async (s: SpecialistRow) => ({
  id: s.id, name: s.name, active: !!s.active, schedule: s.schedule ? parseJson(s.schedule, null) : null,
  absences: await specialistsRepo.absencesOf(s.id),
});

async function existing(id: number): Promise<SpecialistRow> {
  const s = await specialistsRepo.find(id);
  if (!s) throw notFound();
  return s;
}

export const specialistsService = {
  async list() {
    return amap(await specialistsRepo.all(), view);
  },
  async create(body: unknown) {
    const b = asBody(body);
    const name = validPersonName(b.name);
    if (!name) throw nameError();
    const sch = parseSchedule(b.schedule);
    const id = await tx(() => withConfigChange(confirmed(b), () => specialistsRepo.insert(name, sch)));
    return view((await specialistsRepo.find(id))!);
  },
  async update(id: number, body: unknown) {
    const s = await existing(id);
    const b = asBody(body);
    const name = b.name !== undefined ? validPersonName(b.name) : s.name;
    if (!name) throw nameError();
    const sch = b.schedule !== undefined ? parseSchedule(b.schedule) : s.schedule;
    const active = b.active !== undefined ? (b.active ? 1 : 0) : s.active;
    await tx(() => withConfigChange(confirmed(b), () => specialistsRepo.update(s.id, name, active, sch)));
    return view((await specialistsRepo.find(s.id))!);
  },
  async addAbsence(id: number, body: unknown) {
    const s = await existing(id);
    const b = asBody(body);
    if (!isDate(b.date)) throw bad('INVALID_DATE', 'Fecha inválida.');
    const date = b.date;
    const range = parseTimeRange(b);
    const reason = b.reason ? String(b.reason).slice(0, 200) : null;
    const newId = await tx(() => withConfigChange(confirmed(b), () => specialistsRepo.insertAbsence(s.id, date, range.start, range.end, reason)));
    return { id: newId };
  },
  async deleteAbsence(id: number) {
    await tx(() => withConfigChange(true, () => specialistsRepo.deleteAbsence(id)));
  },
};
