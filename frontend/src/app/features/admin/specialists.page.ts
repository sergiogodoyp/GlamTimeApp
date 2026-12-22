import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, DOW_NAMES, Specialist, fmtDate, fmtLong, hhmm } from '../../core';
import { Guard, Flags } from './guard';
import { GuardBoxComponent } from './guard-box.component';
import { SpanEditorComponent, TIMES } from './span-editor.component';

// =====================================================================================
// Especialistas, jornadas y ausencias (HU-005)
// =====================================================================================
@Component({
  selector: 'page-specialists',
  standalone: true,
  imports: [FormsModule, SpanEditorComponent, GuardBoxComponent],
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
        <ul class="list items">@for (a of s.absences; track a.id) { <li><span><b>{{ long(a.date) }}</b>{{ a.startMin !== null && a.startMin !== undefined ? ' · ' + h(a.startMin) + '–' + h(a.endMin) : ' · día completo' }}{{ a.reason ? ' · ' + a.reason : '' }}</span>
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
  items = signal<Specialist[]>([]); newName = ''; abs = { date: '', partial: false, startMin: 840, endMin: 1080, reason: '' };
  names = DOW_NAMES; times = TIMES; h = hhmm; fmt = fmtDate; long = fmtLong;
  async ngOnInit() { await this.load(); }
  async load() { this.items.set(await this.api.get<Specialist[]>('/admin/specialists')); }
  async create() { const r = await this.g.run((f) => this.api.post('/admin/specialists', { name: this.newName, confirm: f.confirm })); if (r) { this.newName = ''; this.g.ok.set('Especialista creado.'); await this.load(); } }
  async toggle(s: Specialist) { const r = await this.g.run((f) => this.api.put(`/admin/specialists/${s.id}`, { active: !s.active, confirm: f.confirm })); if (r) { this.g.ok.set('Especialista actualizado.'); } await this.load(); }
  useCenter(s: Specialist, v: boolean) { s.schedule = v ? null : Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, [[540, 1140] as [number, number]]])); }
  async saveSchedule(s: Specialist) {
    const sched = s.schedule ? Object.fromEntries(Object.entries(s.schedule).filter(([, v]) => v)) : null;
    const r = await this.g.run((f) => this.api.put(`/admin/specialists/${s.id}`, { schedule: sched, confirm: f.confirm }));
    if (r) this.g.ok.set('Jornada guardada.'); await this.load();
  }
  async addAbs(s: Specialist) {
    const body = (f: Flags) => ({ date: this.abs.date, reason: this.abs.reason, ...(this.abs.partial ? { startMin: this.abs.startMin, endMin: this.abs.endMin } : {}), confirm: f.confirm });
    const r = await this.g.run((f) => this.api.post(`/admin/specialists/${s.id}/absences`, body(f)));
    if (r) this.g.ok.set('Ausencia registrada.'); await this.load();
  }
  async delAbs(a: { id: number }) { await this.g.run(() => this.api.del(`/admin/absences/${a.id}`)); await this.load(); }
}
