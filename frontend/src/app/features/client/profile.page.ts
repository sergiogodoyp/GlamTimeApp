import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, Auth, Drafts, Profile, errExtra, errMsg, fieldErrors } from '../../core';

// =====================================================================================
// Perfil (HU-026)
// =====================================================================================
@Component({
  selector: 'page-profile',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="card narrow">
      <h1>Mi perfil</h1>
      @if (msg()) { <div class="alert ok" role="status" data-testid="msg">{{ msg() }}</div> }
      @if (pending()) { <div class="alert warn" data-testid="pending-email">Falta verificar {{ pending() }}. Mientras tanto sigues ingresando con tu correo actual.</div> }
      <form (ngSubmit)="save()" novalidate>
        <label>Nombre completo <input name="name" [(ngModel)]="f.name" (ngModelChange)="draft()">
          @if (fe().name) { <small class="err" data-testid="err-name">{{ fe().name }}</small> }</label>
        <label>Correo <input name="email" type="email" [(ngModel)]="f.email" (ngModelChange)="draft()">
          @if (fe().email) { <small class="err" data-testid="err-email">{{ fe().email }}</small> }</label>
        <label>Celular <input name="phone" [(ngModel)]="f.phone" (ngModelChange)="draft()">
          @if (fe().phone) { <small class="err" data-testid="err-phone">{{ fe().phone }}</small> }</label>
        @if (emailChanged()) {
          <label>Contraseña actual (necesaria para cambiar el correo) <input name="cp" type="password" [(ngModel)]="f.currentPassword" autocomplete="current-password">
            @if (fe().currentPassword) { <small class="err" data-testid="err-password">{{ fe().currentPassword }}</small> }</label>
        }
        @if (error()) { <div class="alert error" role="alert" data-testid="error">{{ error() }}</div> }
        <button class="btn primary" type="submit" data-testid="save">Guardar cambios</button>
      </form>
    </section>`,
})
export class ProfilePage implements OnInit {
  private api = inject(Api); private auth = inject(Auth);
  f = { name: '', email: '', phone: '', currentPassword: '' }; orig: Partial<Profile> = {};
  fe = signal<Record<string, string>>({}); msg = signal(''); error = signal(''); pending = signal<string | null>(null);
  emailChanged = () => this.f.email?.trim().toLowerCase() !== this.orig.email;
  async ngOnInit() {
    const p = await this.api.get<Profile>('/profile');
    this.orig = p; this.pending.set(p.pendingEmail);
    const d = Drafts.load<Partial<typeof this.f>>('profile'); // el formulario conserva sus datos al vencer la sesión
    this.f = { name: p.name, email: p.email, phone: p.phone, currentPassword: '', ...(d ?? {}) };
  }
  draft() { Drafts.save('profile', { name: this.f.name, email: this.f.email, phone: this.f.phone }); }
  async save() {
    this.fe.set({}); this.error.set(''); this.msg.set('');
    try {
      const r = await this.api.put<Profile>('/profile', this.f);
      Drafts.clear('profile');
      this.orig = r; this.pending.set(r.pendingEmail); this.f = { name: r.name, email: r.email, phone: r.phone, currentPassword: '' };
      this.msg.set(r.pendingEmail ? 'Datos guardados. Te enviamos un enlace para verificar tu nuevo correo.' : 'Datos guardados.');
      await this.auth.refreshUnread();
    } catch (e) { this.fe.set(fieldErrors(e)); if (!errExtra(e).fields) this.error.set(errMsg(e)); }
  }
}
