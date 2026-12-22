import { BasePage } from './base.page';

/** Pantallas sin sesión que solo se abren para revisarlas (registro, recuperación…). */
export class PantallasPublicasPage extends BasePage {
  protected readonly path = '/login';
  static readonly rutas = ['/login', '/registro', '/registro-establecimiento', '/recuperar'];
  async abrirRuta(ruta: string) { await this.page.goto(ruta); }
}
