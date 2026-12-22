import { Component, OnInit, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Api, Booking, BookingList, STATUS_ES, STATUS_ICON, errMsg, fmtDate, hhmm, fmtLong } from '../../core';
import { Selection, SlotPickerComponent } from './slot-picker.component';

// =====================================================================================
// Mis reservas (HU-019, HU-020, HU-024)
// =====================================================================================
const startMs = (b: { date: string; start: number }) => { const [y, m, d] = b.date.split('-').map(Number); return Date.UTC(y, m - 1, d, 0, b.start) + 5 * 3600_000; };

@Component({
  selector: 'page-my-bookings',
  standalone: true,
  imports: [FormsModule, SlotPickerComponent, NgTemplateOutlet],
  template: `
    <h1>Mis reservas</h1>
    @if (msg()) { <div class="alert ok" role="status" data-testid="msg">{{ msg() }}</div> }
    @if (error()) { <div class="alert error" role="alert" data-testid="error">{{ error() }}</div> }
    <h2>Próximas</h2>
    @for (b of upcoming(); track b.id) { <ng-container *ngTemplateOutlet="card; context: { b: b, past: false }" /> }
    @if (!upcoming().length) { <p class="muted" data-testid="empty-upcoming">No tienes citas próximas.</p> }
    <h2>Historial</h2>
    @for (b of history(); track b.id) { <ng-container *ngTemplateOutlet="card; context: { b: b, past: true }" /> }
    @if (!history().length) { <p class="muted">Aún no tienes historial.</p> }

    <ng-template #card let-b="b" let-past="past">
      <article class="card booking" [attr.data-testid]="'booking-' + b.code">
        <header>
          <b>{{ b.service }}</b>
          <span class="status" [attr.data-status]="b.status">{{ icon(b.status) }} {{ st(b.status) }}</span>
          @if (b.needsAttention) { <span class="chip warn" data-testid="attention">⚠ Requiere atención</span> }
          @if (b.modification) { <span class="chip" data-testid="mod-flag">✎ Modificación pendiente</span> }
        </header>
        <p class="when"><b>{{ long(b.date) }}</b><span class="time">{{ t(b.start) }} – {{ t(b.end) }}</span></p>
        <p class="meta muted">Para: {{ b.beneficiary }} · Código {{ b.code }}</p>
        @if (b.specialist) { <p>Especialista: <b>{{ b.specialist }}</b></p> }
        @if (b.reason) { <p>Motivo: {{ b.reason }}</p> }
        @if (b.modification) { <p>Horario solicitado: <b>{{ long(b.modification.date) }}</b>, {{ t(b.modification.start) }} – {{ t(b.modification.end) }}</p> }
        @if (!past) {
          <div class="row">
            @if (canCancel(b)) { <button class="btn" (click)="askCancel(b)" data-testid="cancel">Cancelar</button> }
            @if (canModify(b)) { <button class="btn" (click)="startModify(b)" data-testid="modify">Modificar fecha u hora</button> }
            @if (b.modification) { <button class="btn" (click)="withdraw(b)" data-testid="withdraw">Retirar modificación</button> }
          </div>
        }
        @if (cancelling()?.id === b.id) {
          <div class="alert warn" data-testid="cancel-box">
            <p>¿Seguro que deseas cancelar esta cita? Esta acción no se puede deshacer.</p>
            <input placeholder="Motivo (opcional)" [(ngModel)]="reason" name="reason">
            <div class="actions">
              <button class="btn primary" (click)="doCancel(b)" data-testid="cancel-confirm">Sí, cancelar</button>
              <button class="btn" (click)="cancelling.set(null)">No</button>
            </div>
          </div>
        }
        @if (modifying()?.id === b.id) {
          <div class="card inner" data-testid="modify-box">
            <h3>Nuevo horario para {{ b.service }}</h3>
            <p class="muted small">Solo cambian la fecha y el horario. Para cambiar el servicio o la persona, cancela y crea otra cita.</p>
            <slot-picker [serviceId]="b.serviceId" [modifyBookingId]="b.id" (selection)="msel.set($event)" />
            @if (msel(); as s) {
              <p>Nuevo horario: <b>{{ long(s.date) }}, {{ t(s.start) }} – {{ t(s.end) }}</b></p>
              }
            <div class="actions">
              @if (msel()) { <button class="btn primary" (click)="sendModify(b)" data-testid="modify-submit">Enviar modificación</button> }
              <button class="btn" (click)="closeModify()">Cerrar</button>
            </div>
          </div>
        }
      </article>
    </ng-template>
  `,
})
export class MyBookingsPage implements OnInit {
  private api = inject(Api);
  upcoming = signal<Booking[]>([]); history = signal<Booking[]>([]); msg = signal(''); error = signal('');
  cancelling = signal<Booking | null>(null); modifying = signal<Booking | null>(null); msel = signal<Selection | null>(null); reason = '';
  fmt = fmtDate; long = fmtLong; t = hhmm; st = (s: string) => STATUS_ES[s]; icon = (s: string) => STATUS_ICON[s];
  async ngOnInit() { await this.load(); }
  async load() { const r = await this.api.get<BookingList>('/bookings'); this.upcoming.set(r.upcoming); this.history.set(r.history); }
  canCancel(b: Booking) { return ['PENDING', 'CONFIRMED'].includes(b.status) && Date.now() < startMs(b); }
  canModify(b: Booking) { return ['PENDING', 'CONFIRMED'].includes(b.status) && !b.modification && startMs(b) - Date.now() >= 2 * 3600_000; }
  askCancel(b: Booking) { this.cancelling.set(b); this.reason = ''; }
  async doCancel(b: Booking) {
    this.error.set('');
    try { await this.api.post(`/bookings/${b.id}/cancel`, { reason: this.reason }); this.msg.set('Tu cita fue cancelada.'); this.cancelling.set(null); await this.load(); }
    catch (e) { this.error.set(errMsg(e)); }
  }
  startModify(b: Booking) { this.modifying.set(b); this.msel.set(null); this.error.set(''); }
  async closeModify() { try { await this.api.del('/holds'); } catch { /* */ } this.modifying.set(null); this.msel.set(null); }
  async sendModify(b: Booking) {
    const s = this.msel(); if (!s) return;
    this.error.set('');
    try {
      await this.api.post(`/bookings/${b.id}/modification`, { date: s.date, startMin: s.start, endMin: s.end });
      this.msg.set(b.status === 'PENDING' ? 'Cambio aplicado: tu solicitud sigue pendiente con el nuevo horario.' : 'Solicitud de modificación enviada. Tu cita original se conserva hasta que el centro la apruebe.');
      this.modifying.set(null); this.msel.set(null); await this.load();
    } catch (e) { this.error.set(errMsg(e)); }
  }
  async withdraw(b: Booking) {
    try { await this.api.del(`/bookings/${b.id}/modification`); this.msg.set('Retiraste la modificación; tu cita original sigue vigente.'); await this.load(); }
    catch (e) { this.error.set(errMsg(e)); }
  }
}
