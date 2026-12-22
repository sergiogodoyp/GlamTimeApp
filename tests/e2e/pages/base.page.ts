import { Page } from '@playwright/test';

/** Base de todos los Page Objects: guarda la página y ofrece lo común (navegar, salir de sesión). */
export abstract class BasePage {
  constructor(protected readonly page: Page) {}

  /** Ruta propia de la pantalla (si tiene una fija). */
  protected abstract readonly path: string;

  async abrir() {
    await this.page.goto(this.path);
  }

  get cerrarSesion() {
    return this.page.getByTestId('logout');
  }
  get aviso() {
    return this.page.getByTestId('flash');
  }
}
