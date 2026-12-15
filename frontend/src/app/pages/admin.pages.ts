import { Component, EventEmitter, HostListener, Input, OnInit, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, DOW_NAMES, STATUS_ES, STATUS_ICON, errMsg, fmtDate, fmtDateTime, fmtLong, hhmm, spansText } from '../core';

const TIMES = Array.from({ length: 49 }, (_, i) => i * 30); // 00:00 .. 24:00
const REJECT_REASONS = ['Falta de disponibilidad de especialistas', 'El centro no atenderá en ese horario', 'Otro motivo'];
const todayStr = () => new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);

/** Confirmaciones del servidor: lista de reservas afectadas (HU-006 CA-05) y advertencia de conflicto (HU-007 CA-06). */
class Guard {
  affected = signal<any[]>([]); warning = signal(''); error = signal(''); ok = signal('');
  private retry: ((flags: { confirm: boolean; ack: boolean }) => Promise<any>) | null = null;
  async run(fn: (flags: { confirm: boolean; ack: boolean }) => Promise<any>, flags = { confirm: false, ack: false }) {
    this.error.set(''); this.ok.set('');
    try { const r = await fn(flags); this.affected.set([]); this.warning.set(''); this.retry = null; return r; }
    catch (e: any) {
      const c = e?.error?.code;
      if (c === 'AFFECTED_BOOKINGS') { this.affected.set(e.error.affected); this.retry = fn; this.flags = { ...flags }; }
      else if (c === 'CONFLICT_WARNING') { this.warning.set(e.error.message); this.retry = fn; this.flags = { ...flags }; }
      else this.error.set(errMsg(e));
      return undefined;
    }
  }
  private flags = { confirm: false, ack: false };
  async confirm() {
    const fn = this.retry; if (!fn) return;
    const f = { confirm: this.flags.confirm || this.affected().length > 0, ack: this.flags.ack || !!this.warning() };
    return this.run(fn, f);
  }
  cancel() { this.affected.set([]); this.warning.set(''); this.retry = null; }
}

@Component({
  selector: 'guard-box',
  standalone: true,
  template: `
    @if (g.error()) { <div class="alert error" role="alert" data-testid="error">{{ g.error() }}</div> }
    @if (g.warning()) {
      <div class="alert warn" role="alertdialog" data-testid="conflict">{{ g.warning() }}
        <button class="btn primary" (click)="ok.emit()" data-testid="conflict-confirm">Guardar de todos modos</button>
        <button class="btn" (click)="g.cancel()">Cancelar</button></div>
    }
    @if (g.affected().length) {
      <div class="alert warn" role="alertdialog" data-testid="affected">
        <b>Este cambio afecta {{ g.affected().length }} reserva(s) activa(s).</b> No se cancelan: quedarán con "Requiere atención" y se avisará por correo al administrador y al cliente.
        <ul>@for (a of g.affected(); track a.id) { <li>{{ a.code }} · {{ a.clientName }} · {{ long(a.date) }}, {{ t(a.start) }}–{{ t(a.end) }}</li> }</ul>
        <button class="btn primary" (click)="ok.emit()" data-testid="affected-confirm">Confirmar cambio</button>
        <button class="btn" (click)="g.cancel()">Cancelar</button>
      </div>
    }
    @if (g.ok()) { <div class="alert ok" role="status" data-testid="ok">{{ g.ok() }}</div> }
  `,
})
export class GuardBox {
  @Input({ required: true }) g!: Guard;
  @Output() ok = new EventEmitter<void>();
  long = fmtLong; t = hhmm;
}

@Component({
  selector: 'span-editor',
  standalone: true,
  imports: [FormsModule],
  template: `
    @for (s of spans; track $index) {
      <span class="span-row">
        <select [(ngModel)]="s[0]" [name]="'a' + $index" aria-label="Apertura">@for (t of times; track t) { <option [ngValue]="t">{{ h(t) }}</option> }</select>
        –
        <select [(ngModel)]="s[1]" [name]="'b' + $index" aria-label="Cierre">@for (t of times; track t) { <option [ngValue]="t">{{ h(t) }}</option> }</select>
        <button type="button" class="btn ghost" (click)="spans.splice($index, 1)" aria-label="Quitar tramo">✕</button>
      </span>
    }
    <button type="button" class="btn" (click)="spans.push([540, 1080])">+ Agregar tramo</button>
  `,
})
export class SpanEditor { @Input({ required: true }) spans!: [number, number][]; times = TIMES; h = hhmm; }

// =====================================================================================
// Agenda y gestión de citas (HU-012 a HU-018, HU-025)
// =====================================================================================
@Component({
  selector: 'page-agenda',
  standalone: true,
  imports: [FormsModule],
  template: `
    <h1>Agenda y solicitudes</h1>
    @if (msg()) { <div class="alert ok" role="status" data-testid="msg">{{ msg() }}</div> }
    <div class="tabs" role="tablist">
      <button class="tab" [class.on]="tab() === 'list'" (click)="tab.set('list')" data-testid="tab-list">Listado</button>
      <button class="tab" [class.on]="tab() === 'day'" (click)="tab.set('day'); loadDay()" data-testid="tab-day">Vista por día</button>
    </div>

    @if (tab() === 'list') {
      <form class="filters row" (ngSubmit)="loadList()">
        <label>Estado <select name="st" [(ngModel)]="fStatus" (ngModelChange)="loadList()" data-testid="f-status"><option value="">Todos</option>
          @for (k of statuses; track k) { <option [value]="k">{{ st(k) }}</option> }</select></label>
        <label>Fecha <input type="date" name="d" [(ngModel)]="fDate" (ngModelChange)="loadList()"></label>
        <label>Buscar <input name="q" [(ngModel)]="fText" placeholder="Cliente o código" data-testid="f-text"></label>
        <label class="check"><input type="checkbox" name="at" [(ngModel)]="fAttention" (ngModelChange)="loadList()"> Requiere atención</label>
        <button class="btn" type="submit">Buscar</button>
        <button class="btn" type="button" (click)="loadList()" data-testid="refresh">↻ Actualizar</button>
      </form>
      @for (b of list(); track b.id) {
        <article class="card booking" [class.urgent]="b.urgent" [class.pending]="b.status === 'PENDING'" [attr.data-testid]="'row-' + b.code" (click)="open(b)">
          <header>
            <b class="code">{{ b.code }}</b><span class="svc">{{ b.service }}</span>
            <span class="status" [attr.data-status]="b.status">{{ icon(b.status) }} {{ st(b.status) }}</span>
            @if (b.needsAttention) { <span class="chip warn">⚠ Requiere atención</span> }
            @if (b.modification) { <span class="chip" data-testid="mod-flag">✎ Modificación pendiente</span> }
            @if (b.urgent) { <span class="chip warn">⏰ Inicia en menos de 2 h</span> }
          </header>
          <p class="when"><b>{{ long(b.date) }}</b><span class="time">{{ t(b.start) }} – {{ t(b.end) }}</span></p>
          <p class="meta">{{ b.client.name }} · Para: {{ b.beneficiary }}@if (b.specialist) { · Especialista: <b>{{ b.specialist }}</b> }</p>
          @if (b.status === 'PENDING') { <p class="small muted">Límite de revisión: {{ when(b.reviewDeadline) }}</p> }
          @if (b.modification) { <p class="small muted">Vigente {{ t(b.start) }}–{{ t(b.end) }} → solicitado {{ long(b.modification.date) }}, {{ t(b.modification.start) }}–{{ t(b.modification.end) }}</p> }
        </article>
      }
      @if (!list().length) { <p class="muted" data-testid="empty">No hay citas con esos filtros.</p> }
    }

    @if (tab() === 'day') {
      <label>Día <input type="date" [ngModel]="day()" (ngModelChange)="day.set($event); loadDay()" name="day" data-testid="day"></label>
      @if (agenda(); as a) {
        <h2 class="cap">{{ long(day()) }}</h2>
        <p class="muted">Especialistas: {{ names(a.specialists) }}@if (a.dayState !== 'open') { · Día {{ a.dayState === 'blocked' ? 'bloqueado' : 'cerrado' }} }</p>
        <table class="table" data-testid="day-table">
          <thead><tr><th>Hora</th><th>Cupos libres</th><th>Citas</th></tr></thead>
          <tbody>
            @for (i of a.intervals; track i.start) {
              <tr><td>{{ t(i.start) }} – {{ t(i.end) }}</td><td>{{ i.free }} de {{ i.capacity }}</td>
                <td>@for (b of i.bookings; track b.id) { <a href="javascript:void(0)" class="chip" (click)="openById(b.id)">{{ b.code }} · {{ b.service }} · {{ b.specialist || 'sin asignar' }} · {{ st(b.status) }}</a> }</td></tr>
            }
          </tbody>
        </table>
      }
    }

    @if (sel(); as b) {
      <div class="scrim" (click)="sel.set(null)" aria-hidden="true" data-testid="detail-scrim"></div>
      <div class="drawer" role="dialog" aria-modal="true" aria-label="Detalle de la cita" data-testid="detail">
        <div class="drawer-head">
          <h2>{{ b.service }} · {{ b.code }}</h2>
          <button class="btn close" (click)="sel.set(null)" data-testid="close-detail" aria-label="Cerrar detalle">✕ Cerrar</button>
        </div>
        <p><span class="status" [attr.data-status]="b.status" data-testid="d-status">{{ icon(b.status) }} {{ st(b.status) }}</span>
          @if (b.needsAttention) { <span class="chip warn" data-testid="d-attention">⚠ Requiere atención</span> }</p>
        <dl>
          <dt>Cliente</dt><dd>{{ b.client.name }}</dd>
          <dt>Contacto</dt><dd>{{ b.client.phone }}<br>{{ b.client.email }}</dd>
          <dt>Beneficiario</dt><dd>{{ b.beneficiary }}</dd>
          <dt>Fecha</dt><dd class="cap"><b>{{ long(b.date) }}</b></dd>
          <dt>Horario</dt><dd>{{ t(b.start) }} – {{ t(b.end) }} ({{ b.durationMin }} min)</dd>
          <dt>Especialista</dt><dd>{{ b.specialist || '—' }}</dd>
          @if (b.reason) { <dt>Motivo</dt><dd>{{ b.reason }}</dd> }
          @if (b.modification) { <dt>Modificación pendiente</dt><dd data-testid="d-mod">{{ long(b.modification.date) }}, {{ t(b.modification.start) }} – {{ t(b.modification.end) }}</dd> }
        </dl>
        @if (error()) { <div class="alert error" role="alert" data-testid="error">{{ error() }}</div> }

        @if (b.status === 'PENDING') {
          <h3>Aprobar</h3>
          <div class="row">
            <select [(ngModel)]="specId" name="spec" data-testid="spec-select"><option [ngValue]="null">Elegir especialista…</option>
              @for (s of specs(); track s.id) { <option [ngValue]="s.id" [disabled]="s.inviable">{{ s.name }}{{ s.suggested ? ' (sugerido)' : '' }}{{ s.inviable ? ' — deja inviable otra solicitud' : '' }}</option> }</select>
            <button class="btn primary" (click)="approve(b)" data-testid="approve">Aprobar</button>
          </div>
          @if (!specs().length && suggestion()) {
            <div class="alert warn" data-testid="suggestion">Ningún especialista está libre en todo el rango. Conviene mover la cita {{ suggestion().code }} ({{ t(suggestion().start) }}–{{ t(suggestion().end) }}) de {{ suggestion().from.name }} a {{ suggestion().to.name }}; luego podrás aprobar con {{ suggestion().specialistForNew.name }}.
              <button class="btn" (click)="applySuggestion()" data-testid="apply-suggestion">Reasignar ahora</button></div>
          }
          @if (!specs().length && !suggestion()) { <p class="muted" data-testid="no-specs">No hay especialistas elegibles para este rango.</p> }
          <h3>Rechazar</h3>
          <div class="row">
            <select [(ngModel)]="rejectPreset" name="rp" data-testid="reject-preset">@for (r of reasons; track r) { <option [value]="r">{{ r }}</option> }</select>
            @if (rejectPreset === 'Otro motivo') { <input [(ngModel)]="reason" name="rr" placeholder="Escribe el motivo" data-testid="reject-reason"> }
            <button class="btn" (click)="reject(b)" data-testid="reject">Rechazar</button>
          </div>
        }

        @if (b.status === 'CONFIRMED') {
          <h3>Gestionar cita confirmada</h3>
          <div class="row">
            <select [(ngModel)]="specId" name="spec2" data-testid="reassign-select"><option [ngValue]="null">Reasignar a…</option>
              @for (s of allSpecs(); track s.id) { <option [ngValue]="s.id">{{ s.name }}</option> }</select>
            <button class="btn" (click)="reassign(b)" data-testid="reassign">Reasignar</button>
          </div>
          <div class="row">
            <button class="btn primary" (click)="attend(b, 'ATTENDED')" data-testid="attended">Marcar Atendida</button>
            <button class="btn" (click)="attend(b, 'NO_SHOW')" data-testid="noshow">Marcar No asistió</button>
          </div>
          <div class="row">
            <input [(ngModel)]="reason" name="cr" placeholder="Motivo de la cancelación" data-testid="cancel-reason">
            <label class="check"><input type="checkbox" [(ngModel)]="confirmCancel" name="cc" data-testid="cancel-check"> Confirmo la cancelación</label>
            <button class="btn danger" (click)="cancel(b)" data-testid="cancel-booking">Cancelar cita</button>
          </div>
        }

        @if (b.modification) {
          <h3>Modificación solicitada</h3>
          <div class="row">
            <select [(ngModel)]="specId" name="spec3" data-testid="mod-spec"><option [ngValue]="null">Elegir especialista…</option>
              @for (s of modSpecs(); track s.id) { <option [ngValue]="s.id" [disabled]="s.inviable">{{ s.name }}{{ s.inviable ? ' — deja inviable otra solicitud' : '' }}</option> }</select>
            <button class="btn primary" (click)="approveMod(b)" data-testid="mod-approve">Aprobar modificación</button>
          </div>
          <div class="row">
            <input [(ngModel)]="modReason" name="mr" placeholder="Motivo del rechazo" data-testid="mod-reason">
            <button class="btn" (click)="rejectMod(b)" data-testid="mod-reject">Rechazar modificación</button>
          </div>
        }

        <h3>Historial de cambios</h3>
        <ul class="history" data-testid="history">@for (h of b.history; track $index) {
          <li>{{ when(h.at) }} · {{ h.by }}: {{ h.from || '—' }} → {{ h.to || '—' }}{{ h.reason ? ' (' + h.reason + ')' : '' }}</li> }</ul>
      </div>
    }
  `,
})
export class AgendaPage implements OnInit {
  private api = inject(Api);
  tab = signal<'list' | 'day'>('list');
  list = signal<any[]>([]); agenda = signal<any>(null); day = signal(todayStr());
  sel = signal<any>(null); specs = signal<any[]>([]); modSpecs = signal<any[]>([]); allSpecs = signal<any[]>([]); suggestion = signal<any>(null);
  msg = signal(''); error = signal('');
  fStatus = ''; fDate = ''; fText = ''; fAttention = false;
  specId: number | null = null; reason = ''; rejectPreset = REJECT_REASONS[0]; reasons = REJECT_REASONS; confirmCancel = false; modReason = '';
  statuses = Object.keys(STATUS_ES);
  fmt = fmtDate; long = fmtLong; t = hhmm; st = (s: string) => STATUS_ES[s]; icon = (s: string) => STATUS_ICON[s]; when = fmtDateTime;
  names = (a: any[]) => a.map((x) => x.name).join(', ');

  @HostListener('document:keydown.escape') closeOnEsc() { if (this.sel()) this.sel.set(null); }
  async ngOnInit() { await this.loadList(); this.allSpecs.set((await this.api.get('/admin/specialists')).filter((s: any) => s.active)); }
  async loadList() {
    const p: any = {};
    if (this.fStatus) p.status = this.fStatus; if (this.fDate) p.date = this.fDate; if (this.fText) p.q = this.fText; if (this.fAttention) p.attention = '1';
    this.list.set(await this.api.get('/admin/bookings', p));
  }
  async loadDay() { this.agenda.set(await this.api.get('/admin/agenda', { date: this.day() })); }
  async open(b: any) { await this.openById(b.id); }
  async openById(id: number) {
    this.error.set(''); this.specId = null; this.reason = ''; this.confirmCancel = false; this.modReason = '';
    const b = await this.api.get(`/admin/bookings/${id}`);
    this.sel.set(b); this.specs.set([]); this.modSpecs.set([]); this.suggestion.set(null);
    if (b.status === 'PENDING') { const r = await this.api.get(`/admin/bookings/${id}/specialists`); this.specs.set(r.specialists); this.suggestion.set(r.reassignSuggestion); }
    if (b.modification) this.modSpecs.set((await this.api.get(`/admin/bookings/${id}/specialists`, { modification: '1' })).specialists);
  }
  private async act(id: number, action: string, body: any, okMsg: string) {
    this.error.set(''); this.msg.set('');
    try { await this.api.post(`/admin/bookings/${id}/${action}`, body); this.msg.set(okMsg); await this.refreshAfter(id); }
    catch (e: any) {
      this.error.set(errMsg(e));
      if (e?.error?.refresh) await this.refreshAfter(id);
      if (e?.error?.reassignSuggestion) this.suggestion.set(e.error.reassignSuggestion);
    }
  }
  private async refreshAfter(id: number) { await this.loadList(); if (this.tab() === 'day') await this.loadDay(); await this.openById(id); }
  approve(b: any) { return this.act(b.id, 'approve', { specialistId: this.specId }, 'Solicitud confirmada y cliente avisado.'); }
  reject(b: any) { return this.act(b.id, 'reject', { reason: this.rejectPreset === 'Otro motivo' ? this.reason : this.rejectPreset }, 'Solicitud rechazada y cliente avisado.'); }
  reassign(b: any) { return this.act(b.id, 'reassign', { specialistId: this.specId }, 'Especialista reasignado y cliente avisado.'); }
  attend(b: any, result: string) { return this.act(b.id, 'attendance', { result }, result === 'ATTENDED' ? 'Cita marcada como Atendida.' : 'Cita marcada como No asistió.'); }
  cancel(b: any) { return this.act(b.id, 'cancel', { reason: this.reason, confirm: this.confirmCancel }, 'Cita cancelada y cliente avisado.'); }
  approveMod(b: any) { return this.act(b.id, 'modification/approve', { specialistId: this.specId }, 'Modificación aprobada.'); }
  rejectMod(b: any) { return this.act(b.id, 'modification/reject', { reason: this.modReason }, 'Modificación rechazada.'); }
  async applySuggestion() {
    const s = this.suggestion(); if (!s) return;
    try { await this.api.post(`/admin/bookings/${s.bookingId}/reassign`, { specialistId: s.to.id }); this.msg.set(`Se movió la cita ${s.code} a ${s.to.name}. Ahora puedes aprobar con ${s.specialistForNew.name}.`); await this.openById(this.sel().id); }
    catch (e: any) { this.error.set(errMsg(e)); }
  }
}

// =====================================================================================
// Servicios (HU-004)
// =====================================================================================
@Component({
  selector: 'page-services-admin',
  standalone: true,
  imports: [FormsModule],
  template: `
    <h1>Servicios</h1>
    @if (msg()) { <div class="alert ok" role="status" data-testid="msg">{{ msg() }}</div> }
    @if (error()) { <div class="alert error" role="alert" data-testid="error">{{ error() }}</div> }
    <form class="card row" (ngSubmit)="create()" novalidate>
      <label>Nombre <input name="n" [(ngModel)]="n.name" data-testid="svc-name">@if (fe().name) { <small class="err">{{ fe().name }}</small> }</label>
      <label>Descripción <input name="d" [(ngModel)]="n.description"></label>
      <label>Duración mínima <select name="m" [(ngModel)]="n.minDuration" data-testid="svc-min">@for (m of mins; track m) { <option [ngValue]="m">{{ m }} min</option> }</select></label>
      <button class="btn primary" type="submit" data-testid="svc-create">Crear servicio</button>
    </form>
    <div data-testid="svc-table">
      @for (s of items(); track s.id) {
        <article class="card svc" [class.off]="!s.active" [attr.data-testid]="'svc-' + s.id">
          <div class="fields">
            <label>Nombre <input [(ngModel)]="s.name" [name]="'n' + s.id"></label>
            <label>Descripción <input [(ngModel)]="s.description" [name]="'d' + s.id"></label>
            <label>Duración mínima <select [(ngModel)]="s.minDuration" [name]="'m' + s.id">@for (m of mins; track m) { <option [ngValue]="m">{{ m }} min</option> }</select></label>
          </div>
          <footer class="foot">
            <label class="check"><input type="checkbox" [(ngModel)]="s.active" [name]="'a' + s.id"> {{ s.active ? 'Activo' : 'Inactivo' }}</label>
            <span class="spacer"></span>
            <button class="btn ghost" (click)="remove(s)">Eliminar</button>
            <button class="btn primary" (click)="save(s)">Guardar</button>
          </footer>
        </article>
      }
      @if (!items().length) { <p class="muted">Aún no hay servicios.</p> }
    </div>
  `,
})
export class ServicesAdminPage implements OnInit {
  private api = inject(Api);
  items = signal<any[]>([]); msg = signal(''); error = signal(''); fe = signal<Record<string, string>>({});
  mins = [30, 60, 90, 120]; n: any = { name: '', description: '', minDuration: 30 };
  async ngOnInit() { await this.load(); }
  async load() { this.items.set(await this.api.get('/admin/services')); }
  private async go(fn: () => Promise<any>, ok: string) {
    this.msg.set(''); this.error.set(''); this.fe.set({});
    try { const r = await fn(); this.msg.set(r?.deactivated ? 'El servicio tiene reservas asociadas: se desactivó en lugar de eliminarse.' : ok); await this.load(); }
    catch (e: any) { this.fe.set(e?.error?.fields ?? {}); this.error.set(e?.error?.fields ? Object.values<string>(e.error.fields).join(' ') : errMsg(e)); }
  }
  create() { return this.go(async () => { await this.api.post('/admin/services', this.n); this.n = { name: '', description: '', minDuration: 30 }; }, 'Servicio creado.'); }
  save(s: any) { return this.go(() => this.api.put(`/admin/services/${s.id}`, s), 'Servicio actualizado.'); }
  remove(s: any) { return this.go(() => this.api.del(`/admin/services/${s.id}`), 'Servicio eliminado.'); }
}

// =====================================================================================
// Horarios, fechas especiales y bloqueos (HU-006, HU-007)
// =====================================================================================
@Component({
  selector: 'page-hours',
  standalone: true,
  imports: [FormsModule, SpanEditor, GuardBox],
  template: `
    <h1>Horarios de atención</h1>
    <guard-box [g]="g" (ok)="g.confirm()" />
    <section class="card">
      <h2>Horario semanal</h2>
      @for (d of weekly(); track d.dow) {
        <div class="row day" [attr.data-testid]="'dow-' + d.dow">
          <label class="check dayname"><input type="checkbox" [(ngModel)]="d.open" [name]="'o' + d.dow" (ngModelChange)="d.open && !d.spans.length && d.spans.push([540, 1080])"> {{ names[d.dow] }}</label>
          @if (d.open) { <span-editor [spans]="d.spans" /> } @else { <span class="muted">Cerrado</span> }
        </div>
      }
      <button class="btn primary" (click)="saveWeekly()" data-testid="save-weekly">Guardar horario semanal</button>
    </section>

    <section class="card">
      <h2>Fechas especiales y feriados</h2>
      <div class="row">
        <label>Fecha <input type="date" name="sd" [(ngModel)]="sp.date" data-testid="sp-date"></label>
        <span-editor [spans]="sp.spans" />
        <button class="btn primary" (click)="saveSpecial()" data-testid="sp-save">Guardar horario especial</button>
      </div>
      <ul class="list items">@for (s of special(); track s.id) { <li><span><b>{{ long(s.date) }}</b> · {{ spansT(s.spans) }}</span> <button class="btn ghost" (click)="delSpecial(s)">Quitar</button></li> }</ul>
    </section>

    <section class="card">
      <h2>Bloqueos de fechas u horas</h2>
      <div class="row">
        <label>Desde <input type="date" name="bf" [(ngModel)]="bl.dateFrom" data-testid="bl-from"></label>
        <label>Hasta <input type="date" name="bt" [(ngModel)]="bl.dateTo" data-testid="bl-to"></label>
        <label class="check"><input type="checkbox" name="bp" [(ngModel)]="bl.partial" data-testid="bl-partial"> Solo un rango de horas</label>
        @if (bl.partial) {
          <label>De <select name="bs" [(ngModel)]="bl.startMin" data-testid="bl-start">@for (t of times; track t) { <option [ngValue]="t">{{ h(t) }}</option> }</select></label>
          <label>A <select name="be" [(ngModel)]="bl.endMin" data-testid="bl-end">@for (t of times; track t) { <option [ngValue]="t">{{ h(t) }}</option> }</select></label>
        }
        <label>Motivo (interno) <input name="br" [(ngModel)]="bl.reason"></label>
        <button class="btn primary" (click)="saveBlock()" data-testid="bl-save">Bloquear</button>
      </div>
      <ul class="list items">@for (b of blocks(); track b.id) { <li><span><b>{{ long(b.dateFrom) }}</b>{{ b.dateTo !== b.dateFrom ? ' a ' + long(b.dateTo) : '' }}{{ b.startMin != null ? ' · ' + h(b.startMin) + '–' + h(b.endMin) : ' · día completo' }}{{ b.reason ? ' · ' + b.reason : '' }}</span>
        <button class="btn ghost" (click)="delBlock(b)">Quitar</button></li> }</ul>
    </section>
  `,
})
export class HoursPage implements OnInit {
  private api = inject(Api); g = new Guard();
  weekly = signal<any[]>([]); special = signal<any[]>([]); blocks = signal<any[]>([]);
  sp: any = { date: '', spans: [[540, 780]] }; bl: any = { dateFrom: '', dateTo: '', partial: false, startMin: 840, endMin: 960, reason: '' };
  names = DOW_NAMES; times = TIMES; h = hhmm; fmt = fmtDate; long = fmtLong; spansT = spansText;
  async ngOnInit() { await this.load(); }
  async load() { const r = await this.api.get('/admin/hours'); this.weekly.set(r.weekly); this.special.set(r.special); this.blocks.set(r.blocks); }
  async saveWeekly() {
    const r = await this.g.run((f) => this.api.put('/admin/hours/weekly', { days: this.weekly(), confirm: f.confirm }));
    if (r) { this.g.ok.set('Horario semanal guardado.'); await this.load(); }
  }
  async saveSpecial() {
    const r = await this.g.run((f) => this.api.post('/admin/special-dates', { date: this.sp.date, spans: this.sp.spans, confirm: f.confirm, acknowledgeConflict: f.ack }));
    if (r) { this.g.ok.set('Horario especial guardado.'); await this.load(); }
  }
  async delSpecial(s: any) { await this.g.run(() => this.api.del(`/admin/special-dates/${s.id}`)); await this.load(); }
  async saveBlock() {
    const body = (f: any) => ({ dateFrom: this.bl.dateFrom, dateTo: this.bl.dateTo || this.bl.dateFrom, reason: this.bl.reason,
      ...(this.bl.partial ? { startMin: this.bl.startMin, endMin: this.bl.endMin } : {}), confirm: f.confirm, acknowledgeConflict: f.ack });
    const r = await this.g.run((f) => this.api.post('/admin/blocks', body(f)));
    if (r) { this.g.ok.set('Bloqueo guardado.'); await this.load(); }
  }
  async delBlock(b: any) { await this.g.run(() => this.api.del(`/admin/blocks/${b.id}`)); await this.load(); }
}

// =====================================================================================
// Especialistas, jornadas y ausencias (HU-005)
// =====================================================================================
@Component({
  selector: 'page-specialists',
  standalone: true,
  imports: [FormsModule, SpanEditor, GuardBox],
  template: `
    <h1>Especialistas</h1>
    <guard-box [g]="g" (ok)="g.confirm()" />
    <form class="card row" (ngSubmit)="create()">
      <label>Nombre <input name="n" [(ngModel)]="newName" data-testid="sp-name"></label>
      <button class="btn primary" type="submit" data-testid="sp-create">Crear especialista</button>
    </form>
    @for (s of items(); track s.id) {
      <article class="card spec" [attr.data-testid]="'spec-' + s.id">
        <header><b class="name">{{ s.name }}</b> <span class="chip" [class.warn]="!s.active">{{ s.active ? 'Activo' : 'Inactivo' }}</span>
          <span class="spacer"></span><button class="btn" (click)="toggle(s)" data-testid="toggle">{{ s.active ? 'Desactivar' : 'Activar' }}</button></header>
        <h4>Jornada semanal</h4>
        <label class="check"><input type="checkbox" [checked]="!s.schedule" (change)="useCenter(s, $any($event.target).checked)"> Igual al horario del centro</label>
        @if (s.schedule) {
          @for (d of [0,1,2,3,4,5,6]; track d) {
            <div class="row day"><b class="dayname">{{ names[d] }}</b>
              @if (!s.schedule[d]) { <span class="muted">No trabaja</span> <button class="btn ghost" (click)="s.schedule[d] = [[540, 1080]]">Agregar</button> }
              @else { <span-editor [spans]="s.schedule[d]" /> <button class="btn ghost" (click)="s.schedule[d] = null">Quitar día</button> }
            </div>
          }
        }
        <button class="btn" (click)="saveSchedule(s)">Guardar jornada</button>
        <h4>Ausencias</h4>
        <ul class="list items">@for (a of s.absences; track a.id) { <li><span><b>{{ long(a.date) }}</b>{{ a.startMin != null ? ' · ' + h(a.startMin) + '–' + h(a.endMin) : ' · día completo' }}{{ a.reason ? ' · ' + a.reason : '' }}</span>
          <button class="btn ghost" (click)="delAbs(a)">Quitar</button></li> }</ul>
        <div class="row">
          <input type="date" [(ngModel)]="abs.date" [name]="'ad' + s.id" aria-label="Fecha de ausencia">
          <label class="check"><input type="checkbox" [(ngModel)]="abs.partial" [name]="'ap' + s.id"> Solo horas</label>
          @if (abs.partial) {
            <select [(ngModel)]="abs.startMin" [name]="'as' + s.id" aria-label="Desde">@for (t of times; track t) { <option [ngValue]="t">{{ h(t) }}</option> }</select>
            <select [(ngModel)]="abs.endMin" [name]="'ae' + s.id" aria-label="Hasta">@for (t of times; track t) { <option [ngValue]="t">{{ h(t) }}</option> }</select>
          }
          <input [(ngModel)]="abs.reason" [name]="'ar' + s.id" placeholder="Motivo (permiso, vacaciones…)">
          <button class="btn" (click)="addAbs(s)" data-testid="abs-add">Registrar ausencia</button>
        </div>
      </article>
    }
  `,
})
export class SpecialistsPage implements OnInit {
  private api = inject(Api); g = new Guard();
  items = signal<any[]>([]); newName = ''; abs: any = { date: '', partial: false, startMin: 840, endMin: 1080, reason: '' };
  names = DOW_NAMES; times = TIMES; h = hhmm; fmt = fmtDate; long = fmtLong;
  async ngOnInit() { await this.load(); }
  async load() { this.items.set(await this.api.get('/admin/specialists')); }
  async create() { const r = await this.g.run((f) => this.api.post('/admin/specialists', { name: this.newName, confirm: f.confirm })); if (r) { this.newName = ''; this.g.ok.set('Especialista creado.'); await this.load(); } }
  async toggle(s: any) { const r = await this.g.run((f) => this.api.put(`/admin/specialists/${s.id}`, { active: !s.active, confirm: f.confirm })); if (r) { this.g.ok.set('Especialista actualizado.'); } await this.load(); }
  useCenter(s: any, v: boolean) { s.schedule = v ? null : Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, [[540, 1140]]])); }
  async saveSchedule(s: any) {
    const sched = s.schedule ? Object.fromEntries(Object.entries(s.schedule).filter(([, v]) => v)) : null;
    const r = await this.g.run((f) => this.api.put(`/admin/specialists/${s.id}`, { schedule: sched, confirm: f.confirm }));
    if (r) this.g.ok.set('Jornada guardada.'); await this.load();
  }
  async addAbs(s: any) {
    const body = (f: any) => ({ date: this.abs.date, reason: this.abs.reason, ...(this.abs.partial ? { startMin: this.abs.startMin, endMin: this.abs.endMin } : {}), confirm: f.confirm });
    const r = await this.g.run((f) => this.api.post(`/admin/specialists/${s.id}/absences`, body(f)));
    if (r) this.g.ok.set('Ausencia registrada.'); await this.load();
  }
  async delAbs(a: any) { await this.g.run(() => this.api.del(`/admin/absences/${a.id}`)); await this.load(); }
}

// =====================================================================================
// Administradores (HU-023): solo el Owner
// =====================================================================================
@Component({
  selector: 'page-admins',
  standalone: true,
  imports: [FormsModule],
  template: `
    <h1>Administradores</h1>
    @if (msg()) { <div class="alert ok" role="status" data-testid="msg">{{ msg() }}</div> }
    @if (error()) { <div class="alert error" role="alert" data-testid="error">{{ error() }}</div> }
    <form class="card row" (ngSubmit)="invite()">
      <label>Correo a invitar <input type="email" name="e" [(ngModel)]="email" data-testid="inv-email"></label>
      <button class="btn primary" type="submit" data-testid="inv-send">Enviar invitación</button>
      <small class="muted">El enlace es de un solo uso y vence en 48 horas.</small>
    </form>
    <div data-testid="admins-table">
      @for (a of admins(); track a.id) {
        <article class="card person">
          <div class="info"><b>{{ a.name }}</b><span class="muted">{{ a.email }}</span></div>
          <span class="chip">{{ a.role === 'OWNER' ? 'Owner' : 'Administrador' }}</span>
          <span class="chip" [class.warn]="a.status !== 'Activo'">{{ a.status }}</span>
          @if (a.role !== 'OWNER') { <button class="btn" (click)="setActive(a, a.status !== 'Activo')">{{ a.status === 'Activo' ? 'Desactivar' : 'Activar' }}</button> }
        </article>
      }
      @for (i of invitations(); track i.id) {
        <article class="card person">
          <div class="info"><b>Invitación pendiente</b><span class="muted">{{ i.email }}</span></div>
          <span class="chip">Administrador</span>
          <span class="chip warn">Invitado{{ i.expired ? ' (enlace vencido)' : '' }}</span>
          <button class="btn" (click)="resend(i)">Reenviar</button>
          <button class="btn ghost" (click)="revoke(i)">Revocar</button>
        </article>
      }
    </div>
  `,
})
export class AdminsPage implements OnInit {
  private api = inject(Api);
  admins = signal<any[]>([]); invitations = signal<any[]>([]); email = ''; msg = signal(''); error = signal('');
  async ngOnInit() { await this.load(); }
  async load() { const r = await this.api.get('/admin/admins'); this.admins.set(r.admins); this.invitations.set(r.invitations); }
  private async go(fn: () => Promise<any>, ok: string) {
    this.msg.set(''); this.error.set('');
    try { await fn(); this.msg.set(ok); await this.load(); } catch (e: any) { this.error.set(errMsg(e)); }
  }
  invite() { return this.go(async () => { await this.api.post('/admin/admins/invite', { email: this.email }); this.email = ''; }, 'Invitación enviada.'); }
  resend(i: any) { return this.go(() => this.api.post(`/admin/admins/invitations/${i.id}/resend`), 'Invitación reenviada (el enlace anterior dejó de funcionar).'); }
  revoke(i: any) { return this.go(() => this.api.post(`/admin/admins/invitations/${i.id}/revoke`), 'Invitación revocada.'); }
  setActive(a: any, active: boolean) { return this.go(() => this.api.post(`/admin/admins/${a.id}/active`, { active }), active ? 'Cuenta activada.' : 'Cuenta desactivada y sesión invalidada.'); }
}
