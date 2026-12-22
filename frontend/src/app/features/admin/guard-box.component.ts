import { Component, EventEmitter, Input, Output } from '@angular/core';
import { fmtLong, hhmm } from '../../core';
import { Guard } from './guard';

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
export class GuardBoxComponent {
  @Input({ required: true }) g!: Guard;
  @Output() ok = new EventEmitter<void>();
  long = fmtLong; t = hhmm;
}
