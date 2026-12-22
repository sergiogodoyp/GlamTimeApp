// SQL de horarios semanales, fechas especiales y bloqueos (administrador).
import { nextSeq, q } from '../../db';

export interface WeeklyRow { dow: number; open: number; spans: string }
export interface SpecialRow { id: number; date: string; spans: string; seq: number }
export interface BlockRow { id: number; date_from: string; date_to: string; start_min: number | null; end_min: number | null; reason: string | null; seq: number }

export const scheduleRepo = {
  weekly: (dow: number) => q.get<WeeklyRow>(`SELECT * FROM weekly_hours WHERE dow=?`, dow),
  specialDates: () => q.all<SpecialRow>(`SELECT * FROM special_dates ORDER BY date`),
  blocks: () => q.all<BlockRow>(`SELECT * FROM blocks ORDER BY date_from`),
  async saveWeekly(dow: number, open: boolean, spans: string): Promise<void> {
    await q.run(`INSERT INTO weekly_hours(dow,open,spans) VALUES (?,?,?) ON CONFLICT(dow) DO UPDATE SET open=excluded.open, spans=excluded.spans`, dow, open ? 1 : 0, spans);
  },
  async hasFullDayBlock(date: string): Promise<boolean> {
    return !!(await q.get(`SELECT 1 FROM blocks WHERE date_from<=? AND date_to>=? AND start_min IS NULL`, date, date));
  },
  async hasSpecialBetween(from: string, to: string): Promise<boolean> {
    return !!(await q.get(`SELECT 1 FROM special_dates WHERE date>=? AND date<=?`, from, to));
  },
  async replaceSpecialDate(date: string, spans: string): Promise<number> {
    await q.run(`DELETE FROM special_dates WHERE date=?`, date);
    return (await q.run(`INSERT INTO special_dates(date,spans,seq) VALUES (?,?,?)`, date, spans, await nextSeq())).lastInsertRowid;
  },
  async deleteSpecialDate(id: number): Promise<void> {
    await q.run(`DELETE FROM special_dates WHERE id=?`, id);
  },
  async insertBlock(from: string, to: string, startMin: number | null, endMin: number | null, reason: string | null): Promise<number> {
    return (await q.run(`INSERT INTO blocks(date_from,date_to,start_min,end_min,reason,seq) VALUES (?,?,?,?,?,?)`, from, to, startMin, endMin, reason, await nextSeq())).lastInsertRowid;
  },
  async deleteBlock(id: number): Promise<void> {
    await q.run(`DELETE FROM blocks WHERE id=?`, id);
  },
};
