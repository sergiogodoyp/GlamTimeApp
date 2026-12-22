import { BasePage } from './base.page';

export class PerfilPage extends BasePage {
  protected readonly path = '/cliente/perfil';

  get guardar() { return this.page.getByTestId('save'); }
}
