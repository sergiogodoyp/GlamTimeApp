import { describe, expect, it } from 'vitest';
import { DayCtx, Item, SLOTS, Spec, feasible } from './engine';

const mask = (from: number, to: number) => Array.from({ length: SLOTS }, (_, k) => k >= from && k < to); // intervalos de 30 min
const spec = (id: number, from = 18, to = 36): Spec => ({ id, name: 'Esp ' + id, mask: mask(from, to), cls: `c${from}-${to}` });
const item = (s: number, e: number, fixed: number | null = null, broken = false): Item => ({ key: `i${s}-${e}-${fixed}`, s, e, fixed, broken, isHold: false });
const ctx = (specs: Spec[], items: Item[] = []): DayCtx => ({
  date: '2026-12-15', center: { state: 'open', mask: mask(18, 36) } as DayCtx['center'], specs, items, cap: [], used: [], holdUsed: [],
});

describe('feasible (motor de asignación)', () => {
  it('sin ítems siempre es factible', () => {
    expect(feasible(ctx([spec(1)]))).toEqual({ ok: true, timeout: false });
  });
  it('un especialista no puede atender dos citas a la vez', () => {
    const c = ctx([spec(1)], [item(20, 22)]);
    expect(feasible(c, [{ s: 21, e: 23 }]).ok).toBe(false);
    expect(feasible(c, [{ s: 22, e: 24 }]).ok).toBe(true); // contiguas sí
  });
  it('con dos especialistas se atienden dos citas simultáneas', () => {
    const c = ctx([spec(1), spec(2)], [item(20, 22)]);
    expect(feasible(c, [{ s: 20, e: 22 }]).ok).toBe(true);
    expect(feasible(c, [{ s: 20, e: 22 }, { s: 20, e: 22 }]).ok).toBe(false);
  });
  it('un especialista solo atiende dentro de su jornada completa', () => {
    const c = ctx([spec(1, 18, 24)]);
    expect(feasible(c, [{ s: 22, e: 26 }]).ok).toBe(false); // se sale de su jornada
    expect(feasible(c, [{ s: 20, e: 24 }]).ok).toBe(true);
  });
  it('una cita con especialista fijo ocupa a ese especialista y empuja a las flotantes a otro', () => {
    const floating = item(20, 22);
    expect(feasible(ctx([spec(1), spec(2)], [floating]), [{ s: 20, e: 22, fixed: 1 }]).ok).toBe(true); // la flotante va con el 2
    expect(feasible(ctx([spec(1)], [floating]), [{ s: 20, e: 22, fixed: 1 }]).ok).toBe(false); // no queda nadie
  });
  it('reasigna ítems flotantes para que todos quepan (no es voraz)', () => {
    // A: 18-24 solo la cubre el especialista 1; B: 20-26 la cubren 1 y 2. Debe poner A con 1 y B con 2.
    const c = ctx([spec(1, 18, 30), spec(2, 20, 30)], [item(20, 26)]);
    expect(feasible(c, [{ s: 18, e: 24 }]).ok).toBe(true);
  });
  it('ignora los ítems marcados como rotos', () => {
    const c = ctx([spec(1)], [item(20, 22, null, true)]);
    expect(feasible(c, [{ s: 20, e: 22 }]).ok).toBe(true);
  });
  it('sin especialistas no hay asignación posible', () => {
    expect(feasible(ctx([]), [{ s: 20, e: 22 }]).ok).toBe(false);
  });
  it('resuelve muchas citas sin agotar el presupuesto de tiempo', () => {
    const specs = Array.from({ length: 6 }, (_, i) => spec(i + 1));
    const items = Array.from({ length: 12 }, (_, i) => item(18 + (i % 6) * 3, 21 + (i % 6) * 3));
    const r = feasible(ctx(specs, items));
    expect(r.timeout).toBe(false);
    expect(r.ok).toBe(true);
  });
});
