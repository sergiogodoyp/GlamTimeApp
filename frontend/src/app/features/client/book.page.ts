import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, Auth, Service, SubmitResult, errCode, errMsg, fmtDate, hhmm, uuid, fmtLong } from '../../core';
import { Selection, SlotPickerComponent } from './slot-picker.component';

// =====================================================================================
// Reserva (HU-008, HU-010, HU-011)
// =====================================================================================
@Component({
  selector: 'page-book',
  standalone: true,
  imports: [FormsModule, SlotPickerComponent, RouterLink],
  template: `
    <h1>Reservar una cita</h1>
    @if (!auth.user()?.verified) {
      <div class="alert warn" data-testid="verify-banner">Verifica tu correo para poder reservar. Puedes ver servicios y horarios mientras tanto.
        <button class="btn" (click)="resend()">Reenviar correo de verificación</button> @if (resent()) { <b>Enviado.</b> }</div>
    }
    @if (done(); as b) {
      <section class="card ok-card" data-testid="success">
        <h2>¡Solicitud enviada!</h2>
        <p>Código <b data-testid="code">{{ b.booking.code }}</b></p>
        <p data-testid="notice">{{ b.notice }}</p>
        <div class="actions">
          <a class="btn primary" routerLink="/cliente/mis-reservas">Ver mis reservas</a>
          <button class="btn" (click)="again()">Hacer otra reserva</button>
        </div>
      </section>
    } @else {
      <h2>1. Servicio</h2>
      <div class="grid" data-testid="services">
        @for (s of services(); track s.id) {
          <button type="button" class="card choice" [class.on]="service()?.id === s.id" [attr.data-testid]="'service-' + s.id" (click)="pick(s)">
            <b>{{ s.name }}</b><span class="muted">{{ s.description }}</span><span>Duración mínima: {{ s.minDuration }} min</span>
          </button>
        }
        @if (loaded() && !services().length) { <p class="muted" data-testid="empty">Por ahora no hay servicios disponibles.</p> }
      </div>
      @if (service()) {
        <h2>2. ¿Para quién es?</h2>
        <div class="row">
          <label class="check"><input type="radio" name="ben" value="self" [(ngModel)]="benMode" (ngModelChange)="benChanged()"> Para mí</label>
          <label class="check"><input type="radio" name="ben" value="other" [(ngModel)]="benMode" (ngModelChange)="benChanged()" data-testid="ben-other"> Para otra persona</label>
          @if (benMode === 'other') {
            <input name="benName" placeholder="Nombre de la persona" [(ngModel)]="benName" (change)="benChanged()" data-testid="ben-name">
          }
        </div>
        @if (benError()) { <small class="err">{{ benError() }}</small> }
        <h2>3. Fecha y horario</h2>
        @if (pickerOn()) {
          <slot-picker [serviceId]="service().id" [beneficiary]="benValue()" (selection)="sel.set($event)" />
        }
        @if (sel(); as s) {
          <section class="card summary" data-testid="summary">
            <h2>4. Resumen</h2>
            <dl>
              <dt>Servicio</dt><dd>{{ service().name }}</dd>
              <dt>Fecha</dt><dd>{{ long(s.date) }}</dd>
              <dt>Horario</dt><dd>{{ t(s.start) }} – {{ t(s.end) }} ({{ s.end - s.start }} min)</dd>
              <dt>Beneficiario</dt><dd>{{ benMode === 'self' ? 'Yo (' + auth.user()?.name + ')' : benName }}</dd>
            </dl>
            @if (error()) { <div class="alert error" role="alert" data-testid="error">{{ error() }}</div> }
            <button class="btn primary" data-testid="submit" [disabled]="sending()" [attr.aria-busy]="sending()" (click)="submit()">{{ sending() ? 'Enviando…' : 'Enviar solicitud' }}</button>
          </section>
        }
      }
    }
  `,
})
export class BookPage implements OnInit {
  auth = inject(Auth); private api = inject(Api);
  services = signal<Service[]>([]); loaded = signal(false); service = signal<Service | null>(null);
  benMode: 'self' | 'other' = 'self'; benName = ''; benError = signal('');
  pickerOn = signal(true); sel = signal<Selection | null>(null);
  error = signal(''); sending = signal(false); done = signal<SubmitResult | null>(null); resent = signal(false);
  private idem = uuid();
  fmt = fmtDate; long = fmtLong; t = hhmm;
  async ngOnInit() { this.services.set(await this.api.get<Service[]>('/services')); this.loaded.set(true); }
  benValue() { return this.benMode === 'other' ? this.benName.trim() : ''; }
  async pick(s: Service) {
    if (this.service()?.id !== s.id) { await this.releaseIfAny(); }
    this.service.set(s); this.sel.set(null); this.error.set('');
    this.refreshPicker();
  }
  async benChanged() {
    this.benError.set('');
    if (this.benMode === 'other' && !this.benName.trim()) { this.benError.set('Escribe el nombre de la persona.'); return; }
    await this.releaseIfAny();
    this.sel.set(null); this.refreshPicker();
  }
  private refreshPicker() { this.pickerOn.set(false); setTimeout(() => this.pickerOn.set(true), 0); }
  private async releaseIfAny() { try { await this.api.del('/holds'); } catch { /* */ } }
  async resend() { await this.api.post('/auth/resend-verification'); this.resent.set(true); }
  async submit() {
    const s = this.sel(); if (!s || this.sending()) return;
    this.sending.set(true); this.error.set('');
    try {
      const ben = this.benMode === 'self' ? { self: true } : { name: this.benName };
      this.done.set(await this.api.post<SubmitResult>('/bookings', { serviceId: this.service()!.id, date: s.date, startMin: s.start, endMin: s.end, beneficiary: ben }, { 'Idempotency-Key': this.idem }));
    } catch (e) {
      this.error.set(errMsg(e)); this.idem = uuid();
      if (['TOO_SOON', 'SLOT_TAKEN', 'NO_SPECIALIST'].includes(errCode(e) ?? '')) { this.sel.set(null); this.refreshPicker(); }
    } finally { this.sending.set(false); }
  }
  again() { this.done.set(null); this.service.set(null); this.sel.set(null); this.idem = uuid(); }
}
