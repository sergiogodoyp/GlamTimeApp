import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Agenda, Api, Booking, ReassignSuggestion, Specialist, SpecialistChoice, SpecialistOptions, STATUS_ES, STATUS_ICON, errExtra, errMsg, fmtDate, fmtDateTime, fmtLong, hhmm,
} from '../../core';

const REJECT_REASONS = ['Falta de disponibilidad de especialistas', 'El centro no atenderá en ese horario', 'Otro motivo'];
const todayStr = () => new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);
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
        <article class="card booking" [class.urgent]="b.urgent" [class.pending]="b.status === 'PENDING'" [attr.data-testid]="'row-' + b.code" tabindex="0" (click)="open(b)" (keydown.enter)="open(b)">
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
  list = signal<Booking[]>([]); agenda = signal<Agenda | null>(null); day = signal(todayStr());
  sel = signal<Booking | null>(null); specs = signal<SpecialistChoice[]>([]); modSpecs = signal<SpecialistChoice[]>([]); allSpecs = signal<Specialist[]>([]); suggestion = signal<ReassignSuggestion | null>(null);
  msg = signal(''); error = signal('');
  fStatus = ''; fDate = ''; fText = ''; fAttention = false;
  specId: number | null = null; reason = ''; rejectPreset = REJECT_REASONS[0]; reasons = REJECT_REASONS; confirmCancel = false; modReason = '';
  statuses = Object.keys(STATUS_ES);
  fmt = fmtDate; long = fmtLong; t = hhmm; st = (s: string) => STATUS_ES[s]; icon = (s: string) => STATUS_ICON[s]; when = fmtDateTime;
  names = (a: { name: string }[]) => a.map((x) => x.name).join(', ');

  @HostListener('document:keydown.escape') closeOnEsc() { if (this.sel()) this.sel.set(null); }
  async ngOnInit() { await this.loadList(); this.allSpecs.set((await this.api.get<Specialist[]>('/admin/specialists')).filter((s) => s.active)); }
  async loadList() {
    const p: Record<string, string> = {};
    if (this.fStatus) p.status = this.fStatus; if (this.fDate) p.date = this.fDate; if (this.fText) p.q = this.fText; if (this.fAttention) p.attention = '1';
    this.list.set(await this.api.get<Booking[]>('/admin/bookings', p));
  }
  async loadDay() { this.agenda.set(await this.api.get<Agenda>('/admin/agenda', { date: this.day() })); }
  async open(b: Booking) { await this.openById(b.id); }
  async openById(id: number) {
    this.error.set(''); this.specId = null; this.reason = ''; this.confirmCancel = false; this.modReason = '';
    const b = await this.api.get<Booking>(`/admin/bookings/${id}`);
    this.sel.set(b); this.specs.set([]); this.modSpecs.set([]); this.suggestion.set(null);
    if (b.status === 'PENDING') { const r = await this.api.get<SpecialistOptions>(`/admin/bookings/${id}/specialists`); this.specs.set(r.specialists); this.suggestion.set(r.reassignSuggestion); }
    if (b.modification) this.modSpecs.set((await this.api.get<SpecialistOptions>(`/admin/bookings/${id}/specialists`, { modification: '1' })).specialists);
  }
  private async act(id: number, action: string, body: Record<string, unknown>, okMsg: string) {
    this.error.set(''); this.msg.set('');
    try { await this.api.post(`/admin/bookings/${id}/${action}`, body); this.msg.set(okMsg); await this.refreshAfter(id); }
    catch (e) {
      this.error.set(errMsg(e));
      const x = errExtra(e);
      if (x.refresh) await this.refreshAfter(id);
      if (x.reassignSuggestion) this.suggestion.set(x.reassignSuggestion);
    }
  }
  private async refreshAfter(id: number) { await this.loadList(); if (this.tab() === 'day') await this.loadDay(); await this.openById(id); }
  approve(b: Booking) { return this.act(b.id, 'approve', { specialistId: this.specId }, 'Solicitud confirmada y cliente avisado.'); }
  reject(b: Booking) { return this.act(b.id, 'reject', { reason: this.rejectPreset === 'Otro motivo' ? this.reason : this.rejectPreset }, 'Solicitud rechazada y cliente avisado.'); }
  reassign(b: Booking) { return this.act(b.id, 'reassign', { specialistId: this.specId }, 'Especialista reasignado y cliente avisado.'); }
  attend(b: Booking, result: string) { return this.act(b.id, 'attendance', { result }, result === 'ATTENDED' ? 'Cita marcada como Atendida.' : 'Cita marcada como No asistió.'); }
  cancel(b: Booking) { return this.act(b.id, 'cancel', { reason: this.reason, confirm: this.confirmCancel }, 'Cita cancelada y cliente avisado.'); }
  approveMod(b: Booking) { return this.act(b.id, 'modification/approve', { specialistId: this.specId }, 'Modificación aprobada.'); }
  rejectMod(b: Booking) { return this.act(b.id, 'modification/reject', { reason: this.modReason }, 'Modificación rechazada.'); }
  async applySuggestion() {
    const s = this.suggestion(); if (!s) return;
    try { await this.api.post(`/admin/bookings/${s.bookingId}/reassign`, { specialistId: s.to.id }); this.msg.set(`Se movió la cita ${s.code} a ${s.to.name}. Ahora puedes aprobar con ${s.specialistForNew.name}.`); await this.openById(s.bookingId); }
    catch (e) { this.error.set(errMsg(e)); }
  }
}
