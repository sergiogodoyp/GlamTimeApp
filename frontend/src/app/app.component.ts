import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { Api, Auth } from './core';
import { filter } from 'rxjs';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="chrome">
    <header class="topbar">
      <a class="brand" routerLink="/" aria-label="GlamTime, inicio">✂ GlamTime</a>
      @if (auth.user(); as u) {
        <div class="user">
          <a routerLink="/notificaciones" routerLinkActive="on" class="bell" data-testid="bell" [attr.aria-label]="'Avisos, ' + auth.unread() + ' sin leer'">
            🔔 <span class="badge" data-testid="unread">{{ auth.unread() }}</span>
          </a>
          <span class="who" [title]="u.name">{{ u.name }}</span>
          <button class="btn ghost" (click)="logout()" data-testid="logout">Salir</button>
        </div>
      } @else {
        <nav class="nav" aria-label="Acceso"><a routerLink="/login">Ingresar</a><a routerLink="/registro">Crear cuenta</a></nav>
      }
    </header>
    @if (auth.user()) {
      <nav class="subnav" aria-label="Principal">
        @if (auth.isAdmin) {
          <a routerLink="/admin/agenda" routerLinkActive="on">Agenda</a>
          <a routerLink="/admin/servicios" routerLinkActive="on">Servicios</a>
          <a routerLink="/admin/horarios" routerLinkActive="on">Horarios</a>
          <a routerLink="/admin/especialistas" routerLinkActive="on">Especialistas</a>
          @if (auth.isOwner) { <a routerLink="/admin/administradores" routerLinkActive="on">Administradores</a> }
        } @else {
          <a routerLink="/cliente/reservar" routerLinkActive="on">Reservar</a>
          <a routerLink="/cliente/mis-reservas" routerLinkActive="on">Mis reservas</a>
          <a routerLink="/cliente/perfil" routerLinkActive="on">Mi perfil</a>
        }
      </nav>
    }
    </div>
    <main class="page"><router-outlet /></main>
  `,
})
export class AppComponent {
  auth = inject(Auth);
  private api = inject(Api);
  private router = inject(Router);
  constructor() {
    this.auth.init();
    // El contador de avisos se actualiza al navegar (no hay sondeo: solo cuentan como actividad las llamadas del flujo).
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => { if (this.auth.user()) this.auth.refreshUnread(); });
  }
  async logout() {
    try { await this.api.post('/auth/logout'); } catch { /* */ }
    this.auth.clear();
    this.router.navigate(['/login']);
  }
}
