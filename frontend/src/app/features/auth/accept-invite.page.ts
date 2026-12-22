import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Api, Auth, AuthResponse, errExtra, errMsg, fieldErrors } from '../../core';

@Component({
  selector: 'page-invite',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="card narrow">
      <h1>Invitación de administrador</h1>
      @if (error()) { <div class="alert error" role="alert" data-testid="error">{{ error() }}</div> }
      @if (email()) {
        <p>Crea tu contraseña para <b>{{ email() }}</b>.</p>
        <form (ngSubmit)="submit()" novalidate>
          <label>Nombre completo <input name="name" [(ngModel)]="f.name">@if (fe().name) { <small class="err">{{ fe().name }}</small> }</label>
          <label>Celular (opcional) <input name="phone" [(ngModel)]="f.phone"></label>
          <label>Contraseña (8 a 64) <input name="password" type="password" [(ngModel)]="f.password">@if (fe().password) { <small class="err">{{ fe().password }}</small> }</label>
          <button class="btn primary" type="submit">Crear mi cuenta</button>
        </form>
      }
    </section>`,
})
export class AcceptInvitePage implements OnInit {
  private api = inject(Api); private route = inject(ActivatedRoute); private auth = inject(Auth); private router = inject(Router);
  email = signal(''); error = signal(''); fe = signal<Record<string, string>>({}); f = { name: '', phone: '', password: '' };
  token = '';
  async ngOnInit() {
    this.token = this.route.snapshot.queryParamMap.get('token') ?? '';
    try { this.email.set((await this.api.get<{ email: string }>(`/auth/invite/${this.token}`)).email); } catch (e) { this.error.set(errMsg(e)); }
  }
  async submit() {
    this.fe.set({});
    try { const r = await this.api.post<AuthResponse>('/auth/accept-invite', { ...this.f, token: this.token }); this.auth.set(r.token, r.user); this.router.navigate(['/admin/agenda']); }
    catch (e) { this.fe.set(fieldErrors(e)); if (!errExtra(e).fields) this.error.set(errMsg(e)); }
  }
}
