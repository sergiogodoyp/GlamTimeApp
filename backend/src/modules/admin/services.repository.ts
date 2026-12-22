// SQL del catálogo de servicios (administrador).
import { q } from '../../db';
import type { ServiceRow } from '../../types';

export interface ServiceData { name: string; description: string; minDuration: number; active: number }

export const servicesRepo = {
  all: () => q.all<ServiceRow>(`SELECT * FROM services ORDER BY name`),
  find: (id: number) => q.get<ServiceRow>(`SELECT * FROM services WHERE id=?`, id),
  async nameTaken(name: string, exceptId?: number): Promise<boolean> {
    return exceptId === undefined
      ? !!(await q.get(`SELECT 1 FROM services WHERE LOWER(name)=LOWER(?)`, name))
      : !!(await q.get(`SELECT 1 FROM services WHERE LOWER(name)=LOWER(?) AND id<>?`, name, exceptId));
  },
  async insert(s: ServiceData): Promise<number> {
    return (await q.run(`INSERT INTO services(name,description,min_duration,active) VALUES (?,?,?,?)`, s.name, s.description, s.minDuration, s.active)).lastInsertRowid;
  },
  async update(id: number, s: ServiceData): Promise<void> {
    await q.run(`UPDATE services SET name=?, description=?, min_duration=?, active=? WHERE id=?`, s.name, s.description, s.minDuration, s.active, id);
  },
  async hasBookings(id: number): Promise<boolean> {
    return !!(await q.get(`SELECT 1 FROM bookings WHERE service_id=?`, id));
  },
  async deactivate(id: number): Promise<void> {
    await q.run(`UPDATE services SET active=0 WHERE id=?`, id);
  },
  async remove(id: number): Promise<void> {
    await q.run(`DELETE FROM services WHERE id=?`, id);
  },
};
