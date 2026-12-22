import { Component, OnInit, inject, signal } from '@angular/core';
import { Api, Auth, NotificationItem, NotificationList, fmtDateTime } from '../../core';

// =====================================================================================
// Avisos (HU-021)
// =====================================================================================
@Component({
  selector: 'page-notifications',
  standalone: true,
  template: `
    <header class="page-head">
      <h1>Avisos <span class="count" data-testid="unread-count">{{ unread() }}</span></h1>
      <button class="btn" (click)="all()" [disabled]="!unread()" data-testid="read-all">Marcar todos como leídos</button>
    </header>
    <ul class="notifs">
      @for (n of items(); track n.id) {
        <li class="notif" [class.new]="!n.read" [attr.data-testid]="'notif-' + n.id">
          <div class="head"><b>{{ n.title }}</b><time class="muted small">{{ when(n.at) }}</time></div>
          <pre>{{ n.body }}</pre>
          @if (!n.read) { <div class="foot"><button class="btn" (click)="read(n)">Marcar como leído</button></div> }
        </li>
      }
    </ul>
    @if (!items().length) { <p class="muted" data-testid="empty">No tienes avisos.</p> }
  `,
})
export class NotificationsPage implements OnInit {
  private api = inject(Api); private auth = inject(Auth);
  items = signal<NotificationItem[]>([]); unread = signal(0); when = fmtDateTime;
  async ngOnInit() { await this.load(); }
  async load() { const r = await this.api.get<NotificationList>('/notifications'); this.items.set(r.items); this.unread.set(r.unread); this.auth.unread.set(r.unread); }
  async read(n: NotificationItem) { const r = await this.api.post<{ unread: number }>(`/notifications/${n.id}/read`); n.read = true; this.unread.set(r.unread); this.auth.unread.set(r.unread); }
  async all() { await this.api.post('/notifications/read-all'); await this.load(); }
}
