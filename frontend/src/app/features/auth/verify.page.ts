import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, Auth, errExtra, errMsg } from '../../core';

@Component({
  selector: 'page-verify',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="card narrow">
      <h1>Verificación de correo</h1>
      @if (state() === 'loading') { <p>Verificando…</p> }
      @if (state() === 'ok') { <div class="alert ok" data-testid="verified">¡Correo verificado! Ya puedes reservar. <a routerLink="/">Continuar</a></div> }
      @if (state() === 'error') { <div class="alert error" role="alert" data-testid="error">{{ error() }}
        @if (canResend()) { <button class="btn" (click)="resend()">Reenviar correo de verificación</button> }</div> }
    </section>`,
})
export class VerifyPage implements OnInit {
  private api = inject(Api); private route = inject(ActivatedRoute); private auth = inject(Auth);
  state = signal<'loading' | 'ok' | 'error'>('loading'); error = signal(''); canResend = signal(false);
  async ngOnInit() {
    try { await this.api.post('/auth/verify', { token: this.route.snapshot.queryParamMap.get('token') }); this.state.set('ok'); await this.auth.refreshUnread(); }
    catch (e) { this.error.set(errMsg(e)); this.canResend.set(!!errExtra(e).canResend); this.state.set('error'); }
  }
  async resend() { try { await this.api.post('/auth/resend-verification'); this.error.set('Te enviamos un nuevo enlace.'); } catch { this.error.set('Inicia sesión para reenviar el enlace.'); } }
}