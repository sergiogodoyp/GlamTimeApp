import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { hhmm } from '../../core';

export const TIMES = Array.from({ length: 49 }, (_, i) => i * 30); // 00:00 .. 24:00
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
export class SpanEditorComponent { @Input({ required: true }) spans!: [number, number][]; times = TIMES; h = hhmm; }
