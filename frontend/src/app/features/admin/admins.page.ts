import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, StaffList, Invitation, StaffMember, errMsg } from '../../core';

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
  admins = signal<StaffMember[]>([]); invitations = signal<Invitation[]>([]); email = ''; msg = signal(''); error = signal('');
  async ngOnInit() { await this.load(); }
  async load() { const r = await this.api.get<StaffList>('/admin/admins'); this.admins.set(r.admins); this.invitations.set(r.invitations); }
  private async go(fn: () => Promise<unknown>, ok: string) {
    this.msg.set(''); this.error.set('');
    try { await fn(); this.msg.set(ok); await this.load(); } catch (e) { this.error.set(errMsg(e)); }
  }
  invite() { return this.go(async () => { await this.api.post('/admin/admins/invite', { email: this.email }); this.email = ''; }, 'Invitación enviada.'); }
  resend(i: Invitation) { return this.go(() => this.api.post(`/admin/admins/invitations/${i.id}/resend`), 'Invitación reenviada (el enlace anterior dejó de funcionar).'); }
  revoke(i: Invitation) { return this.go(() => this.api.post(`/admin/admins/invitations/${i.id}/revoke`), 'Invitación revocada.'); }
  setActive(a: StaffMember, active: boolean) { return this.go(() => this.api.post(`/admin/admins/${a.id}/active`, { active }), active ? 'Cuenta activada.' : 'Cuenta desactivada y sesión invalidada.'); }
}
