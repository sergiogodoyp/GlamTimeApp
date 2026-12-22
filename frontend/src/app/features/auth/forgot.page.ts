import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../../core';

@Component({
  selector: 'page-forgot',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="card narrow">
      <h1>Recuperar contraseña</h1>
      @if (msg()) { <div class="alert ok" role="status" data-testid="msg">{{ msg() }}</div> }
      <form (ngSubmit)="submit()">
        <label>Correo <input name="email" type="email" [(ngModel)]="email" required></label>
        <button class="btn primary" type="submit">Enviar enlace</button>
      </form>
      <p class="muted small">No disponible para cuentas de administración.</p>
      <a routerLink="/login">Volver</a>
    </section>`,
})
export class ForgotPage {
  private api = inject(Api); email = ''; msg = signal('');
  async submit() { this.msg.set((await this.api.post<{ message: string }>('/auth/forgot', { email: this.email })).message); }
}