import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api, Auth, AuthResponse, errCode, errExtra, errMsg, fieldErrors } from '../../core';

@Component({
  selector: 'page-register-est',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="card narrow">
      <h1>Registrar establecimiento</h1>
      @if (registered()) { <div class="alert warn" data-testid="closed">El registro ya no está disponible: el establecimiento ya fue registrado.</div> }
      @else {
        <form (ngSubmit)="submit()" novalidate>
          <label>Nombre del establecimiento <input name="est" [(ngModel)]="f.establishmentName">
            @if (fe().establishmentName) { <small class="err">{{ fe().establishmentName }}</small> }</label>
          <label>Tu nombre completo <input name="name" [(ngModel)]="f.name">@if (fe().name) { <small class="err">{{ fe().name }}</small> }</label>
          <label>Correo <input name="email" type="email" [(ngModel)]="f.email">@if (fe().email) { <small class="err">{{ fe().email }}</small> }</label>
          <label>Celular <input name="phone" [(ngModel)]="f.phone">@if (fe().phone) { <small class="err">{{ fe().phone }}</small> }</label>
          <label>Contraseña <input name="password" type="password" [(ngModel)]="f.password">@if (fe().password) { <small class="err">{{ fe().password }}</small> }</label>
          <label class="check"><input name="terms" type="checkbox" [(ngModel)]="f.acceptTerms"> Acepto los términos y la política de datos personales</label>
          @if (fe().acceptTerms) { <small class="err">{{ fe().acceptTerms }}</small> }
          @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
          <button class="btn primary" type="submit">Crear establecimiento y cuenta Owner</button>
        </form>
      }
    </section>`,
})
export class RegisterEstablishmentPage implements OnInit {
  private api = inject(Api); private auth = inject(Auth); private router = inject(Router);
  f = { establishmentName: '', name: '', email: '', phone: '', password: '', acceptTerms: false };
  fe = signal<Record<string, string>>({}); error = signal(''); registered = signal(false);
  async ngOnInit() { this.registered.set((await this.api.get<{ registered: boolean }>('/establishment')).registered); }
  async submit() {
    this.fe.set({}); this.error.set('');
    try {
      const r = await this.api.post<AuthResponse>('/establishment', this.f);
      this.auth.set(r.token, r.user);
      this.router.navigate(['/admin/agenda']);
    } catch (e) { this.fe.set(fieldErrors(e)); this.error.set(errExtra(e).fields ? '' : errMsg(e)); if (errCode(e) === 'ESTABLISHMENT_EXISTS') this.registered.set(true); }
  }
}