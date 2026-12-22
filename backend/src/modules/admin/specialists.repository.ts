// SQL de especialistas, jornadas y ausencias (administrador).
import { q } from '../../db';

export interface SpecialistRow { id: number; name: string; active: number; schedule: string | null }
export interface AbsenceView { id: number; date: string; startMin: number | null; endMin: number | null; reason: string | null }

export const specialistsRepo = {
  all: () => q.all<SpecialistRow>(`SELECT * FROM specialists ORDER BY id`),
  find: (id: number) => q.get<SpecialistRow>(`SELECT * FROM specialists WHERE id=?`, id),
  absencesOf: (specialistId: number) => q.all<AbsenceView>(`SELECT id,date,start_min AS "startMin",end_min AS "endMin",reason FROM absences WHERE specialist_id=? ORDER BY date`, specialistId),
  async insert(name: string, schedule: string | null): Promise<number> {
    return (await q.run(`INSERT INTO specialists(name,active,schedule) VALUES (?,1,?)`, name, schedule)).lastInsertRowid;
  },
  async update(id: number, name: string, active: number, schedule: string | null): Promise<void> {
    await q.run(`UPDATE specialists SET name=?, active=?, schedule=? WHERE id=?`, name, active, schedule, id);
  },
  async insertAbsence(specialistId: number, date: string, start: number | null, end: number | null, reason: string | null): Promise<number> {
    return (await q.run(`INSERT INTO absences(specialist_id,date,start_min,end_min,reason) VALUES (?,?,?,?,?)`, specialistId, date, start, end, reason)).lastInsertRowid;
  },
  async deleteAbsence(id: number): Promise<void> {
    await q.run(`DELETE FROM absences WHERE id=?`, id);
  },
};
