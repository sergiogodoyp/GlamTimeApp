import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, Auth, AuthResponse, errMsg } from '../../core';

@Component({
  selector: 'page-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="card narrow">
      <h1>Ingresar</h1>
      @if (auth.flash(); as f) { <div class="alert warn" role="alert" data-testid="flash">{{ f }}</div> }
      @if (error()) { <div class="alert error" role="alert" data-testid="error">{{ error() }}</div> }
      <form (ngSubmit)="submit()">
        <label>Correo <input name="email" type="email" [(ngModel)]="email" autocomplete="username" required></label>
        <label>Contraseña <input name="password" type="password" [(ngModel)]="password" autocomplete="current-password" required></label>
        <button class="btn primary" type="submit" [disabled]="busy()">Ingresar</button>
      </form>
      <p class="muted"><a routerLink="/recuperar">Olvidé mi contraseña</a> · <a routerLink="/registro">Crear cuenta de cliente</a></p>
      <p class="muted small">¿Eres dueña de un centro nuevo? <a routerLink="/registro-establecimiento">Registra tu establecimiento</a></p>
    </section>`,
})
export class LoginPage {
  auth = inject(Auth); private api = inject(Api); private router = inject(Router);
  email = ''; password = ''; error = signal(''); busy = signal(false);
  async submit() {
    this.error.set(''); this.busy.set(true);
    try {
      const r = await this.api.post<AuthResponse>('/auth/login', { email: this.email, password: this.password });
      this.auth.flash.set('');
      this.auth.set(r.token, r.user);
      this.router.navigate([this.auth.home()]);
    } catch (e) { this.error.set(errMsg(e)); } finally { this.busy.set(false); }
  }
}