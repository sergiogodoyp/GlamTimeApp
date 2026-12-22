import { Persona, PERSONAS } from '../../support/api';
import { BasePage } from './base.page';

export class LoginPage extends BasePage {
  protected readonly path = '/login';

  get correo() { return this.page.getByLabel('Correo'); }
  get contrasena() { return this.page.getByLabel('Contraseña'); }
  get botonIngresar() { return this.page.getByRole('button', { name: /ingresar|iniciar/i }); }

  /** Inicia sesión con una persona de la semilla y espera a salir de /login (cliente o administración). */
  async ingresarComo(quien: Persona) {
    await this.abrir();
    await this.correo.fill(PERSONAS[quien].email);
    await this.contrasena.fill(PERSONAS[quien].password);
    await this.botonIngresar.click();
    await this.page.waitForURL(/\/(cliente|admin)\//);
  }

  campoConEtiqueta(etiqueta: string) { return this.page.getByLabel(etiqueta); }

  /** Foco actual del teclado: estilo del contorno (accesibilidad). */
  async estiloContornoDelFoco() {
    return this.page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
  }
  async idiomaDeLaPagina() {
    return this.page.locator('html').getAttribute('lang');
  }
}
