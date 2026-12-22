import { BasePage } from './base.page';

export class MisReservasPage extends BasePage {
  protected readonly path = '/cliente/mis-reservas';

  /** Primera reserva de la lista cuyo estado dice «Pendiente». */
  get primeraPendiente() { return this.page.getByText(/Pendiente/i).first(); }
}
