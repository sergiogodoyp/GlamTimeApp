import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, Auth, errMsg } from '../core';

const field = (e: any, k: string) => e?.error?.fields?.[k] as string | undefined;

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
export class LoginPage implements OnInit {
  auth = inject(Auth); private api = inject(Api); private router = inject(Router);
  email = ''; password = ''; error = signal(''); busy = signal(false);
  ngOnInit() { /* el aviso M-03 se limpia al iniciar sesión */ }
  async submit() {
    this.error.set(''); this.busy.set(true);
    try {
      const r: any = await this.api.post('/auth/login', { email: this.email, password: this.password });
      this.auth.flash.set('');
      this.auth.set(r.token, r.user);
      this.router.navigate([this.auth.home()]);
    } catch (e: any) { this.error.set(errMsg(e)); } finally { this.busy.set(false); }
  }
}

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
  f: any = { name: '', email: '', phone: '', password: '', acceptTerms: false };
  fe = signal<Record<string, string>>({}); error = signal(''); busy = signal(false); exists = signal(false);
  async submit() {
    this.fe.set({}); this.error.set(''); this.exists.set(false); this.busy.set(true);
    try {
      const r: any = await this.api.post('/auth/register', this.f);
      this.auth.set(r.token, r.user);
      this.router.navigate(['/cliente/reservar']);
    } catch (e: any) {
      this.fe.set(e?.error?.fields ?? {});
      if (e?.error?.code === 'EMAIL_TAKEN') this.exists.set(true);
      if (!e?.error?.fields) this.error.set(errMsg(e));
      else if (e.error.code === 'EMAIL_TAKEN') this.error.set(errMsg(e));
    } finally { this.busy.set(false); }
  }
}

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
  f: any = { establishmentName: '', name: '', email: '', phone: '', password: '', acceptTerms: false };
  fe = signal<Record<string, string>>({}); error = signal(''); registered = signal(false);
  async ngOnInit() { this.registered.set((await this.api.get('/establishment')).registered); }
  async submit() {
    this.fe.set({}); this.error.set('');
    try {
      const r: any = await this.api.post('/establishment', this.f);
      this.auth.set(r.token, r.user);
      this.router.navigate(['/admin/agenda']);
    } catch (e: any) { this.fe.set(e?.error?.fields ?? {}); this.error.set(e?.error?.fields ? '' : errMsg(e)); if (e?.error?.code === 'ESTABLISHMENT_EXISTS') this.registered.set(true); }
  }
}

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
  async submit() { this.msg.set((await this.api.post('/auth/forgot', { email: this.email })).message); }
}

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
    catch (e: any) { this.error.set(field(e, 'password') ?? errMsg(e)); }
  }
}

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
    catch (e: any) { this.error.set(errMsg(e)); this.canResend.set(!!e?.error?.canResend); this.state.set('error'); }
  }
  async resend() { try { await this.api.post('/auth/resend-verification'); this.error.set('Te enviamos un nuevo enlace.'); } catch { this.error.set('Inicia sesión para reenviar el enlace.'); } }
}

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
    catch (e: any) { this.error.set(errMsg(e)); this.state.set('error'); }
  }
}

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
  email = signal(''); error = signal(''); fe = signal<Record<string, string>>({}); f: any = { name: '', phone: '', password: '' };
  token = '';
  async ngOnInit() {
    this.token = this.route.snapshot.queryParamMap.get('token') ?? '';
    try { this.email.set((await this.api.get(`/auth/invite/${this.token}`)).email); } catch (e: any) { this.error.set(errMsg(e)); }
  }
  async submit() {
    this.fe.set({});
    try { const r: any = await this.api.post('/auth/accept-invite', { ...this.f, token: this.token }); this.auth.set(r.token, r.user); this.router.navigate(['/admin/agenda']); }
    catch (e: any) { this.fe.set(e?.error?.fields ?? {}); if (!e?.error?.fields) this.error.set(errMsg(e)); }
  }
}
