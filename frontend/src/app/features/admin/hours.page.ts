import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, DOW_NAMES, Hours, Block, SpecialDate, WeeklyDay, fmtDate, fmtLong, hhmm, spansText } from '../../core';
import { Guard, Flags } from './guard';
import { GuardBoxComponent } from './guard-box.component';
import { SpanEditorComponent, TIMES } from './span-editor.component';

// =====================================================================================
// Horarios, fechas especiales y bloqueos (HU-006, HU-007)
// =====================================================================================
@Component({
  selector: 'page-hours',
  standalone: true,
  imports: [FormsModule, SpanEditorComponent, GuardBoxComponent],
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
      <ul class="list items">@for (b of blocks(); track b.id) { <li><span><b>{{ long(b.dateFrom) }}</b>{{ b.dateTo !== b.dateFrom ? ' a ' + long(b.dateTo) : '' }}{{ b.startMin !== null && b.startMin !== undefined ? ' · ' + h(b.startMin) + '–' + h(b.endMin) : ' · día completo' }}{{ b.reason ? ' · ' + b.reason : '' }}</span>
        <button class="btn ghost" (click)="delBlock(b)">Quitar</button></li> }</ul>
    </section>
  `,
})
export class HoursPage implements OnInit {
  private api = inject(Api); g = new Guard();
  weekly = signal<WeeklyDay[]>([]); special = signal<SpecialDate[]>([]); blocks = signal<Block[]>([]);
  sp: { date: string; spans: [number, number][] } = { date: '', spans: [[540, 780]] }; bl = { dateFrom: '', dateTo: '', partial: false, startMin: 840, endMin: 960, reason: '' };
  names = DOW_NAMES; times = TIMES; h = hhmm; fmt = fmtDate; long = fmtLong; spansT = spansText;
  async ngOnInit() { await this.load(); }
  async load() { const r = await this.api.get<Hours>('/admin/hours'); this.weekly.set(r.weekly); this.special.set(r.special); this.blocks.set(r.blocks); }
  async saveWeekly() {
    const r = await this.g.run((f) => this.api.put('/admin/hours/weekly', { days: this.weekly(), confirm: f.confirm }));
    if (r) { this.g.ok.set('Horario semanal guardado.'); await this.load(); }
  }
  async saveSpecial() {
    const r = await this.g.run((f) => this.api.post('/admin/special-dates', { date: this.sp.date, spans: this.sp.spans, confirm: f.confirm, acknowledgeConflict: f.ack }));
    if (r) { this.g.ok.set('Horario especial guardado.'); await this.load(); }
  }
  async delSpecial(s: SpecialDate) { await this.g.run(() => this.api.del(`/admin/special-dates/${s.id}`)); await this.load(); }
  async saveBlock() {
    const body = (f: Flags) => ({ dateFrom: this.bl.dateFrom, dateTo: this.bl.dateTo || this.bl.dateFrom, reason: this.bl.reason,
      ...(this.bl.partial ? { startMin: this.bl.startMin, endMin: this.bl.endMin } : {}), confirm: f.confirm, acknowledgeConflict: f.ack });
    const r = await this.g.run((f) => this.api.post('/admin/blocks', body(f)));
    if (r) { this.g.ok.set('Bloqueo guardado.'); await this.load(); }
  }
  async delBlock(b: Block) { await this.g.run(() => this.api.del(`/admin/blocks/${b.id}`)); await this.load(); }
}
