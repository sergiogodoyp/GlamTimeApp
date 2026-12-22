// Reglas del catálogo de servicios (HU-004): validación, nombres únicos y baja lógica si ya tiene reservas.
import { bad, notFound } from '../../core';
import type { ServiceRow } from '../../types';
import { servicesRepo } from './services.repository';

type Body = Record<string, unknown>;
const asBody = (b: unknown): Body => (b && typeof b === 'object' ? (b as Body) : {});
const DUPLICATE = 'Ya existe un servicio con ese nombre.';

interface Parsed { name?: string; minDuration?: number; description?: string; active?: number }
function parseFields(b: Body, partial: boolean): Parsed {
  const f: Record<string, string> = {};
  const out: Parsed = {};
  if (!partial || b.name !== undefined) {
    const name = typeof b.name === 'string' ? b.name.trim() : '';
    if (name.length < 2 || name.length > 80) f.name = 'El nombre es obligatorio (2 a 80 caracteres).';
    else out.name = name;
  }
  if (!partial || b.minDuration !== undefined) {
    const d = Number(b.minDuration);
    if (!Number.isInteger(d) || d < 30 || d > 120 || d % 30 !== 0) f.minDuration = 'La duración mínima debe ser múltiplo de 30, entre 30 y 120 minutos.';
    else out.minDuration = d;
  }
  if (b.description !== undefined) out.description = String(b.description).slice(0, 300);
  if (b.active !== undefined) out.active = b.active ? 1 : 0;
  if (Object.keys(f).length) throw bad('VALIDATION', 'Revisa los datos ingresados.', { fields: f });
  return out;
}
const view = (s: ServiceRow) => ({ id: s.id, name: s.name, description: s.description, minDuration: s.min_duration, active: !!s.active });
const duplicate = () => bad('VALIDATION', DUPLICATE, { fields: { name: DUPLICATE } });

export const servicesService = {
  async list() {
    return (await servicesRepo.all()).map(view);
  },
  async create(body: unknown) {
    const o = parseFields(asBody(body), false);
    if (await servicesRepo.nameTaken(o.name!)) throw duplicate();
    const id = await servicesRepo.insert({ name: o.name!, description: o.description ?? '', minDuration: o.minDuration!, active: o.active ?? 1 });
    return view((await servicesRepo.find(id))!);
  },
  async update(id: number, body: unknown) {
    const s = await servicesRepo.find(id);
    if (!s) throw notFound();
    const o = parseFields(asBody(body), true);
    if (o.name && (await servicesRepo.nameTaken(o.name, s.id))) throw duplicate();
    await servicesRepo.update(s.id, {
      name: o.name ?? s.name, description: o.description ?? s.description, minDuration: o.minDuration ?? s.min_duration, active: o.active ?? s.active,
    });
    return view((await servicesRepo.find(s.id))!);
  },
  async remove(id: number) {
    const s = await servicesRepo.find(id);
    if (!s) throw notFound();
    if (await servicesRepo.hasBookings(s.id)) {
      await servicesRepo.deactivate(s.id); // S-02: se desactiva, no se elimina
      return { deleted: false, deactivated: true, service: view((await servicesRepo.find(s.id))!) };
    }
    await servicesRepo.remove(s.id);
    return { deleted: true };
  },
};
