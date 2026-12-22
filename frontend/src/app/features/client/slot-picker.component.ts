import { Component, EventEmitter, Input, OnDestroy, OnInit, Output, inject, signal, computed } from '@angular/core';
import { Api, Availability, DateInfo, Hold, Slot, dayName, errMsg, fmtDate, hhmm, fmtLong, monthShort } from '../../core';

const SLOT_ICON: Record<string, string> = { available: '✓', mine: '★', held: '⏳', reserved: '✖', unavailable: '–' };

export interface Selection { date: string; start: number; end: number; expiresAt: number; serviceId: number }

// =====================================================================================
// Selector de fecha e intervalos con bloqueo temporal (HU-009, HU-010)
// =====================================================================================
@Component({
  selector: 'slot-picker',
  standalone: true,
  template: `
    <h3>Fecha</h3>
    @if (loadingDays()) { <p class="muted" role="status" data-testid="loading-dates">Cargando fechas…</p> }
    <div class="dates" data-testid="dates">
      @for (d of days(); track d.date) {
        <button type="button" class="date" [class.on]="d.date === date()" [disabled]="d.state !== 'open'"
          [attr.data-testid]="'date-' + d.date" [attr.aria-pressed]="d.date === date()" (click)="selectDate(d.date)"
          [attr.aria-label]="long(d.date) + (d.state !== 'open' ? ', ' + (d.state === 'blocked' ? 'bloqueado' : 'cerrado') : '')">
          <span class="dn">{{ dn(d.date) }}</span><span class="dd">{{ day(d.date) }}</span><span class="dm">{{ mon(d.date) }}</span>
          @if (d.state !== 'open') { <span class="dl">{{ d.state === 'blocked' ? 'Bloqueado' : 'Cerrado' }}</span> }
        </button>
      }
    </div>
    @if (date()) {
      <h3 class="cap">Horarios del {{ long(date()) }}</h3>
      <ul class="legend" aria-label="Leyenda de colores">
        <li><span class="slot s-available">✓ Disponible</span></li><li><span class="slot s-mine">★ Mi selección</span></li>
        <li><span class="slot s-held">⏳ Bloqueado temporalmente</span></li><li><span class="slot s-reserved">✖ Reservado</span></li>
        <li><span class="slot s-unavailable">– No disponible</span></li>
      </ul>
      @if (!verified()) { <div class="alert warn" data-testid="unverified">Verifica tu correo para poder seleccionar horarios.</div> }
      @if (error()) { <div class="alert error" role="alert" data-testid="pick-error">{{ error() }}</div> }
      <div class="slots" data-testid="slots">
        @for (s of slots(); track s.start) {
          <button type="button" class="slot" [class]="'slot s-' + s.state" [disabled]="!s.selectable || !verified()"
            [attr.data-testid]="'slot-' + s.start" [attr.data-state]="s.state" [attr.aria-label]="'de ' + t(s.start) + ' a ' + t(s.end) + ', ' + s.label" (click)="toggle(s)">
            <b>{{ t(s.start) }} – {{ t(s.end) }}</b><span>{{ icon(s.state) }} {{ s.label }}</span>
          </button>
        }
        @if (loadingSlots() && !slots().length) { <p class="muted" role="status" data-testid="loading-slots">Cargando horarios…</p> }
        @else if (!slots().length) { <p class="muted">No hay horarios de atención para esta fecha.</p> }
      </div>
      @if (hold()) {
        <p class="timer" data-testid="timer" role="timer">Tu horario está bloqueado por <b>{{ mmss() }}</b></p>
      }
    }
  `,
})
export class SlotPickerComponent implements OnInit, OnDestroy {
  private api = inject(Api);
  @Input({ required: true }) serviceId!: number;
  @Input() modifyBookingId: number | null = null;
  @Input() beneficiary = '';
  @Output() selection = new EventEmitter<Selection | null>();

  days = signal<DateInfo[]>([]);
  loadingDays = signal(true); loadingSlots = signal(false);
  date = signal('');
  slots = signal<Slot[]>([]);
  verified = signal(true);
  error = signal('');
  hold = signal<Selection | null>(null);
  left = signal(0);
  private tick?: ReturnType<typeof setInterval>; private refresh?: ReturnType<typeof setInterval>;
  mmss = computed(() => `${String(Math.floor(this.left() / 60)).padStart(2, '0')}:${String(this.left() % 60).padStart(2, '0')}`);
  dn = (d: string) => dayName(d).slice(0, 3);
  fmt = fmtDate; t = hhmm; icon = (s: string) => SLOT_ICON[s];
  long = fmtLong; mon = monthShort; day = (d: string) => Number(d.slice(8));

  async ngOnInit() {
    // Fechas y bloqueo vigente se piden a la vez (antes, una después de la otra)
    const [dates, current] = await Promise.all([this.api.get<{ days: DateInfo[] }>('/availability/dates'), this.api.get<{ hold: Hold | null }>('/holds/current')]);
    this.days.set(dates.days); this.loadingDays.set(false);
    this.tick = setInterval(() => { const h = this.hold(); this.left.set(h ? Math.max(0, Math.floor((h.expiresAt - Date.now()) / 1000)) : 0); }, 1000);
    // La vista se actualiza al menos cada 30 s (S-05); esta llamada cuenta como actividad (P-12)
    this.refresh = setInterval(() => { if (this.date()) this.load(); }, 30_000);
    const cur = current.hold;
    if (cur && (this.modifyBookingId ? cur.modifyBookingId === this.modifyBookingId : cur.serviceId === this.serviceId && !cur.modifyBookingId)) {
      this.setHold(cur); await this.selectDate(cur.date);
    }
  }
  ngOnDestroy() { clearInterval(this.tick); clearInterval(this.refresh); }

  private params() {
    const p: Record<string, string | number> = { serviceId: this.serviceId, date: this.date() };
    if (this.modifyBookingId) p.modifyBookingId = this.modifyBookingId;
    else if (this.beneficiary) p.beneficiary = this.beneficiary;
    return p;
  }
  async selectDate(d: string) {
    if (this.date() && this.date() !== d && this.hold()) await this.release();
    this.date.set(d); this.error.set('');
    await this.load();
  }
  async load() {
    this.loadingSlots.set(true);
    try {
      const r = await this.api.get<Availability>('/availability', this.params());
      this.slots.set(r.intervals); this.verified.set(r.verified);
      if (this.hold() && !r.intervals.some((i) => i.state === 'mine') && this.hold()!.date === this.date()) { /* el bloqueo venció: la selección permanece */ }
    } catch (e) { this.error.set(errMsg(e)); }
    finally { this.loadingSlots.set(false); }
  }
  private setHold(h: Hold) {
    const s: Selection = { date: h.date, start: h.start, end: h.end, expiresAt: Date.now() + h.secondsLeft * 1000, serviceId: h.serviceId };
    this.hold.set(s); this.left.set(h.secondsLeft); this.selection.emit(s);
  }
  async release() {
    try { await this.api.del('/holds'); } catch { /* */ }
    this.hold.set(null); this.selection.emit(null);
  }
  async toggle(s: Slot) {
    this.error.set('');
    const mine = this.slots().filter((x) => x.state === 'mine').map((x) => x.start);
    let intervals: number[];
    if (s.state === 'mine') intervals = mine.filter((x) => x < s.start);
    else intervals = [...mine, s.start];
    try {
      if (!intervals.length) { await this.release(); }
      else {
        const body: Record<string, unknown> = { serviceId: this.serviceId, date: this.date(), intervals };
        if (this.modifyBookingId) body.modifyBookingId = this.modifyBookingId;
        else if (this.beneficiary) body.beneficiary = this.beneficiary;
        this.setHold((await this.api.post<{ hold: Hold }>('/holds', body)).hold);
      }
    } catch (e) { this.error.set(errMsg(e)); }
    await this.load();
  }
}
