import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errMsg, fieldErrors } from '../../core';

const field = (e: unknown, k: string): string | undefined => fieldErrors(e)[k];

@Component({
  selector: 'page-reset',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="card narrow">
      <h1>Nueva contraseña</h1>
      @if (done()) { <div class="alert ok" data-testid="done">Contraseña actualizada. <a routerLink="/login">Ingresar</a></div> }
      @else {
        @if (error()) { <div class="alert error" role="alert" data-testid="error">{{ error() }}</div> }
        <form (ngSubmit)="submit()">
          <label>Nueva contraseña (8 a 64) <input name="password" type="password" [(ngModel)]="password" autocomplete="new-password"></label>
          <button class="btn primary" type="submit">Guardar</button>
        </form>
      }
    </section>`,
})
export class ResetPage {
  private api = inject(Api); private route = inject(ActivatedRoute);
  password = ''; error = signal(''); done = signal(false);
  async submit() {
    this.error.set('');
    try { await this.api.post('/auth/reset', { token: this.route.snapshot.queryParamMap.get('token'), password: this.password }); this.done.set(true); }
    catch (e) { this.error.set(field(e, 'password') ?? errMsg(e)); }
  }
}