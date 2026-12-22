import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, Auth, AuthResponse, errCode, errExtra, errMsg, fieldErrors } from '../../core';

@Component({
  selector: 'page-register',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="card narrow">
      <h1>Crear cuenta</h1>
      <form (ngSubmit)="submit()" novalidate>
        <label>Nombre completo <input name="name" [(ngModel)]="f.name" autocomplete="name">
          @if (fe().name) { <small class="err" data-testid="err-name">{{ fe().name }}</small> }</label>
        <label>Correo <input name="email" type="email" [(ngModel)]="f.email" autocomplete="email">
          @if (fe().email) { <small class="err" data-testid="err-email">{{ fe().email }}</small> }</label>
        <label>Celular <input name="phone" [(ngModel)]="f.phone" inputmode="tel" placeholder="987654321">
          @if (fe().phone) { <small class="err" data-testid="err-phone">{{ fe().phone }}</small> }</label>
        <label>Contraseña (8 a 64 caracteres) <input name="password" type="password" [(ngModel)]="f.password" autocomplete="new-password">
          @if (fe().password) { <small class="err" data-testid="err-password">{{ fe().password }}</small> }</label>
        <label class="check"><input name="terms" type="checkbox" [(ngModel)]="f.acceptTerms"> Acepto los términos y la política de protección de datos personales (Ley N.º 29733)</label>
        @if (fe().acceptTerms) { <small class="err" data-testid="err-terms">{{ fe().acceptTerms }}</small> }
        @if (error()) { <div class="alert error" role="alert" data-testid="error">{{ error() }}
          @if (exists()) { <a routerLink="/login">Iniciar sesión</a> · <a routerLink="/recuperar">Recuperar contraseña</a> }</div> }
        <button class="btn primary" type="submit" [disabled]="busy()">Crear cuenta</button>
      </form>
    </section>`,
})
export class RegisterPage {
  private api = inject(Api); private auth = inject(Auth); private router = inject(Router);
  f = { name: '', email: '', phone: '', password: '', acceptTerms: false };
  fe = signal<Record<string, string>>({}); error = signal(''); busy = signal(false); exists = signal(false);
  async submit() {
    this.fe.set({}); this.error.set(''); this.exists.set(false); this.busy.set(true);
    try {
      const r = await this.api.post<AuthResponse>('/auth/register', this.f);
      this.auth.set(r.token, r.user);
      this.router.navigate(['/cliente/reservar']);
    } catch (e) {
      this.fe.set(fieldErrors(e));
      if (errCode(e) === 'EMAIL_TAKEN') this.exists.set(true);
      if (!errExtra(e).fields) this.error.set(errMsg(e));
    } finally { this.busy.set(false); }
  }
}