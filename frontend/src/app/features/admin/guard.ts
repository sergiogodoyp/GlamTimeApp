import { signal } from '@angular/core';
import { Affected, errCode, errExtra, errMsg } from '../../core';

export interface Flags { confirm: boolean; ack: boolean }
/** Confirmaciones del servidor: lista de reservas afectadas (HU-006 CA-05) y advertencia de conflicto (HU-007 CA-06). */
export class Guard {
  affected = signal<Affected[]>([]); warning = signal(''); error = signal(''); ok = signal('');
  private retry: ((flags: Flags) => Promise<unknown>) | null = null;
  async run<T>(fn: (flags: Flags) => Promise<T>, flags: Flags = { confirm: false, ack: false }): Promise<T | undefined> {
    this.error.set(''); this.ok.set('');
    try { const r = await fn(flags); this.affected.set([]); this.warning.set(''); this.retry = null; return r; }
    catch (e) {
      const c = errCode(e);
      if (c === 'AFFECTED_BOOKINGS') { this.affected.set(errExtra(e).affected ?? []); this.retry = fn; this.flags = { ...flags }; }
      else if (c === 'CONFLICT_WARNING') { this.warning.set(errMsg(e)); this.retry = fn; this.flags = { ...flags }; }
      else this.error.set(errMsg(e));
      return undefined;
    }
  }
  private flags: Flags = { confirm: false, ack: false };
  async confirm() {
    const fn = this.retry; if (!fn) return;
    const f = { confirm: this.flags.confirm || this.affected().length > 0, ack: this.flags.ack || !!this.warning() };
    return this.run(fn, f);
  }
  cancel() { this.affected.set([]); this.warning.set(''); this.retry = null; }
}