import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errMsg } from '../../core';

@Component({
  selector: 'page-verify-email',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="card narrow">
      <h1>Verificación del nuevo correo</h1>
      @if (state() === 'ok') { <div class="alert ok" data-testid="verified">Tu nuevo correo quedó verificado. <a routerLink="/login">Ingresar</a></div> }
      @if (state() === 'error') { <div class="alert error" role="alert" data-testid="error">{{ error() }}</div> }
    </section>`,
})
export class VerifyEmailChangePage implements OnInit {
  private api = inject(Api); private route = inject(ActivatedRoute);
  state = signal<'loading' | 'ok' | 'error'>('loading'); error = signal('');
  async ngOnInit() {
    try { await this.api.post('/auth/verify-email-change', { token: this.route.snapshot.queryParamMap.get('token') }); this.state.set('ok'); }
    catch (e) { this.error.set(errMsg(e)); this.state.set('error'); }
  }
}