import { Component, EventEmitter, Input, OnDestroy, OnInit, Output, inject, signal, computed } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, Auth, Drafts, STATUS_ES, STATUS_ICON, dayName, errMsg, fmtDate, hhmm, uuid, fmtDateTime, fmtLong, monthShort } from '../core';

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
export class SlotPicker implements OnInit, OnDestroy {
  private api = inject(Api);
  @Input({ required: true }) serviceId!: number;
  @Input() modifyBookingId: number | null = null;
  @Input() beneficiary = '';
  @Output() selection = new EventEmitter<Selection | null>();

  days = signal<{ date: string; state: string }[]>([]);
  loadingDays = signal(true); loadingSlots = signal(false);
  date = signal('');
  slots = signal<any[]>([]);
  verified = signal(true);
  error = signal('');
  hold = signal<Selection | null>(null);
  left = signal(0);
  private tick: any; private refresh: any;
  mmss = computed(() => `${String(Math.floor(this.left() / 60)).padStart(2, '0')}:${String(this.left() % 60).padStart(2, '0')}`);
  dn = (d: string) => dayName(d).slice(0, 3);
  fmt = fmtDate; t = hhmm; icon = (s: string) => SLOT_ICON[s];
  long = fmtLong; mon = monthShort; day = (d: string) => Number(d.slice(8));

  async ngOnInit() {
    // Fechas y bloqueo vigente se piden a la vez (antes, una después de la otra)
    const [dates, current] = await Promise.all([this.api.get('/availability/dates'), this.api.get('/holds/current')]);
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
    const p: any = { serviceId: this.serviceId, date: this.date() };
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
      const r = await this.api.get('/availability', this.params());
      this.slots.set(r.intervals); this.verified.set(r.verified);
      if (this.hold() && !r.intervals.some((i: any) => i.state === 'mine') && this.hold()!.date === this.date()) { /* el bloqueo venció: la selección permanece */ }
    } catch (e: any) { this.error.set(errMsg(e)); }
    finally { this.loadingSlots.set(false); }
  }
  private setHold(h: any) {
    const s: Selection = { date: h.date, start: h.start, end: h.end, expiresAt: Date.now() + h.secondsLeft * 1000, serviceId: h.serviceId };
    this.hold.set(s); this.left.set(h.secondsLeft); this.selection.emit(s);
  }
  async release() {
    try { await this.api.del('/holds'); } catch { /* */ }
    this.hold.set(null); this.selection.emit(null);
  }
  async toggle(s: any) {
    this.error.set('');
    const mine = this.slots().filter((x) => x.state === 'mine').map((x) => x.start);
    let intervals: number[];
    if (s.state === 'mine') intervals = mine.filter((x) => x < s.start);
    else intervals = [...mine, s.start];
    try {
      if (!intervals.length) { await this.release(); }
      else {
        const body: any = { serviceId: this.serviceId, date: this.date(), intervals };
        if (this.modifyBookingId) body.modifyBookingId = this.modifyBookingId;
        else if (this.beneficiary) body.beneficiary = this.beneficiary;
        this.setHold((await this.api.post('/holds', body)).hold);
      }
    } catch (e: any) { this.error.set(errMsg(e)); }
    await this.load();
  }
}

// =====================================================================================
// Reserva (HU-008, HU-010, HU-011)
// =====================================================================================
@Component({
  selector: 'page-book',
  standalone: true,
  imports: [FormsModule, SlotPicker, RouterLink],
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
  services = signal<any[]>([]); loaded = signal(false); service = signal<any>(null);
  benMode: 'self' | 'other' = 'self'; benName = ''; benError = signal('');
  pickerOn = signal(true); sel = signal<Selection | null>(null);
  error = signal(''); sending = signal(false); done = signal<any>(null); resent = signal(false);
  private idem = uuid();
  fmt = fmtDate; long = fmtLong; t = hhmm;
  async ngOnInit() { this.services.set(await this.api.get('/services')); this.loaded.set(true); }
  benValue() { return this.benMode === 'other' ? this.benName.trim() : ''; }
  async pick(s: any) {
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
      this.done.set(await this.api.post('/bookings', { serviceId: this.service().id, date: s.date, startMin: s.start, endMin: s.end, beneficiary: ben }, { 'Idempotency-Key': this.idem }));
    } catch (e: any) {
      this.error.set(errMsg(e)); this.idem = uuid();
      if (['TOO_SOON', 'SLOT_TAKEN', 'NO_SPECIALIST'].includes(e?.error?.code)) { this.sel.set(null); this.refreshPicker(); }
    } finally { this.sending.set(false); }
  }
  again() { this.done.set(null); this.service.set(null); this.sel.set(null); this.idem = uuid(); }
}

// =====================================================================================
// Mis reservas (HU-019, HU-020, HU-024)
// =====================================================================================
const startMs = (b: { date: string; start: number }) => { const [y, m, d] = b.date.split('-').map(Number); return Date.UTC(y, m - 1, d, 0, b.start) + 5 * 3600_000; };

@Component({
  selector: 'page-my-bookings',
  standalone: true,
  imports: [FormsModule, SlotPicker, NgTemplateOutlet],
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
  upcoming = signal<any[]>([]); history = signal<any[]>([]); msg = signal(''); error = signal('');
  cancelling = signal<any>(null); modifying = signal<any>(null); msel = signal<Selection | null>(null); reason = '';
  fmt = fmtDate; long = fmtLong; t = hhmm; st = (s: string) => STATUS_ES[s]; icon = (s: string) => STATUS_ICON[s];
  async ngOnInit() { await this.load(); }
  async load() { const r = await this.api.get('/bookings'); this.upcoming.set(r.upcoming); this.history.set(r.history); }
  canCancel(b: any) { return ['PENDING', 'CONFIRMED'].includes(b.status) && Date.now() < startMs(b); }
  canModify(b: any) { return ['PENDING', 'CONFIRMED'].includes(b.status) && !b.modification && startMs(b) - Date.now() >= 2 * 3600_000; }
  askCancel(b: any) { this.cancelling.set(b); this.reason = ''; }
  async doCancel(b: any) {
    this.error.set('');
    try { await this.api.post(`/bookings/${b.id}/cancel`, { reason: this.reason }); this.msg.set('Tu cita fue cancelada.'); this.cancelling.set(null); await this.load(); }
    catch (e: any) { this.error.set(errMsg(e)); }
  }
  startModify(b: any) { this.modifying.set(b); this.msel.set(null); this.error.set(''); }
  async closeModify() { try { await this.api.del('/holds'); } catch { /* */ } this.modifying.set(null); this.msel.set(null); }
  async sendModify(b: any) {
    const s = this.msel(); if (!s) return;
    this.error.set('');
    try {
      await this.api.post(`/bookings/${b.id}/modification`, { date: s.date, startMin: s.start, endMin: s.end });
      this.msg.set(b.status === 'PENDING' ? 'Cambio aplicado: tu solicitud sigue pendiente con el nuevo horario.' : 'Solicitud de modificación enviada. Tu cita original se conserva hasta que el centro la apruebe.');
      this.modifying.set(null); this.msel.set(null); await this.load();
    } catch (e: any) { this.error.set(errMsg(e)); }
  }
  async withdraw(b: any) {
    try { await this.api.del(`/bookings/${b.id}/modification`); this.msg.set('Retiraste la modificación; tu cita original sigue vigente.'); await this.load(); }
    catch (e: any) { this.error.set(errMsg(e)); }
  }
}

// =====================================================================================
// Perfil (HU-026)
// =====================================================================================
@Component({
  selector: 'page-profile',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="card narrow">
      <h1>Mi perfil</h1>
      @if (msg()) { <div class="alert ok" role="status" data-testid="msg">{{ msg() }}</div> }
      @if (pending()) { <div class="alert warn" data-testid="pending-email">Falta verificar {{ pending() }}. Mientras tanto sigues ingresando con tu correo actual.</div> }
      <form (ngSubmit)="save()" novalidate>
        <label>Nombre completo <input name="name" [(ngModel)]="f.name" (ngModelChange)="draft()">
          @if (fe().name) { <small class="err" data-testid="err-name">{{ fe().name }}</small> }</label>
        <label>Correo <input name="email" type="email" [(ngModel)]="f.email" (ngModelChange)="draft()">
          @if (fe().email) { <small class="err" data-testid="err-email">{{ fe().email }}</small> }</label>
        <label>Celular <input name="phone" [(ngModel)]="f.phone" (ngModelChange)="draft()">
          @if (fe().phone) { <small class="err" data-testid="err-phone">{{ fe().phone }}</small> }</label>
        @if (emailChanged()) {
          <label>Contraseña actual (necesaria para cambiar el correo) <input name="cp" type="password" [(ngModel)]="f.currentPassword" autocomplete="current-password">
            @if (fe().currentPassword) { <small class="err" data-testid="err-password">{{ fe().currentPassword }}</small> }</label>
        }
        @if (error()) { <div class="alert error" role="alert" data-testid="error">{{ error() }}</div> }
        <button class="btn primary" type="submit" data-testid="save">Guardar cambios</button>
      </form>
    </section>`,
})
export class ProfilePage implements OnInit {
  private api = inject(Api); private auth = inject(Auth);
  f: any = { name: '', email: '', phone: '', currentPassword: '' }; orig: any = {};
  fe = signal<Record<string, string>>({}); msg = signal(''); error = signal(''); pending = signal<string | null>(null);
  emailChanged = () => this.f.email?.trim().toLowerCase() !== this.orig.email;
  async ngOnInit() {
    const p = await this.api.get('/profile');
    this.orig = p; this.pending.set(p.pendingEmail);
    const d = Drafts.load<any>('profile'); // el formulario conserva sus datos al vencer la sesión
    this.f = { name: p.name, email: p.email, phone: p.phone, currentPassword: '', ...(d ?? {}) };
  }
  draft() { Drafts.save('profile', { name: this.f.name, email: this.f.email, phone: this.f.phone }); }
  async save() {
    this.fe.set({}); this.error.set(''); this.msg.set('');
    try {
      const r = await this.api.put('/profile', this.f);
      Drafts.clear('profile');
      this.orig = r; this.pending.set(r.pendingEmail); this.f = { name: r.name, email: r.email, phone: r.phone, currentPassword: '' };
      this.msg.set(r.pendingEmail ? 'Datos guardados. Te enviamos un enlace para verificar tu nuevo correo.' : 'Datos guardados.');
      await this.auth.refreshUnread();
    } catch (e: any) { this.fe.set(e?.error?.fields ?? {}); if (!e?.error?.fields) this.error.set(errMsg(e)); }
  }
}

// =====================================================================================
// Avisos (HU-021)
// =====================================================================================
@Component({
  selector: 'page-notifications',
  standalone: true,
  template: `
    <header class="page-head">
      <h1>Avisos <span class="count" data-testid="unread-count">{{ unread() }}</span></h1>
      <button class="btn" (click)="all()" [disabled]="!unread()" data-testid="read-all">Marcar todos como leídos</button>
    </header>
    <ul class="notifs">
      @for (n of items(); track n.id) {
        <li class="notif" [class.new]="!n.read" [attr.data-testid]="'notif-' + n.id">
          <div class="head"><b>{{ n.title }}</b><time class="muted small">{{ when(n.at) }}</time></div>
          <pre>{{ n.body }}</pre>
          @if (!n.read) { <div class="foot"><button class="btn" (click)="read(n)">Marcar como leído</button></div> }
        </li>
      }
    </ul>
    @if (!items().length) { <p class="muted" data-testid="empty">No tienes avisos.</p> }
  `,
})
export class NotificationsPage implements OnInit {
  private api = inject(Api); private auth = inject(Auth);
  items = signal<any[]>([]); unread = signal(0); when = fmtDateTime;
  async ngOnInit() { await this.load(); }
  async load() { const r = await this.api.get('/notifications'); this.items.set(r.items); this.unread.set(r.unread); this.auth.unread.set(r.unread); }
  async read(n: any) { const r = await this.api.post(`/notifications/${n.id}/read`); n.read = true; this.unread.set(r.unread); this.auth.unread.set(r.unread); }
  async all() { await this.api.post('/notifications/read-all'); await this.load(); }
}
