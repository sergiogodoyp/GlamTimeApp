import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, Service, errExtra, errMsg, fieldErrors } from '../../core';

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
  items = signal<Service[]>([]); msg = signal(''); error = signal(''); fe = signal<Record<string, string>>({});
  mins = [30, 60, 90, 120]; n = { name: '', description: '', minDuration: 30 };
  async ngOnInit() { await this.load(); }
  async load() { this.items.set(await this.api.get<Service[]>('/admin/services')); }
  private async go(fn: () => Promise<unknown>, ok: string) {
    this.msg.set(''); this.error.set(''); this.fe.set({});
    try { const r = await fn(); this.msg.set((r as { deactivated?: boolean } | undefined)?.deactivated ? 'El servicio tiene reservas asociadas: se desactivó en lugar de eliminarse.' : ok); await this.load(); }
    catch (e) { this.fe.set(fieldErrors(e)); this.error.set(errExtra(e).fields ? Object.values(fieldErrors(e)).join(' ') : errMsg(e)); }
  }
  create() { return this.go(async () => { await this.api.post('/admin/services', this.n); this.n = { name: '', description: '', minDuration: 30 }; }, 'Servicio creado.'); }
  save(s: Service) { return this.go(() => this.api.put(`/admin/services/${s.id}`, s), 'Servicio actualizado.'); }
  remove(s: Service) { return this.go(() => this.api.del(`/admin/services/${s.id}`), 'Servicio eliminado.'); }
}
