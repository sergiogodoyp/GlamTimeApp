import { BasePage } from './base.page';

/** Agenda de administración: lista de solicitudes, detalle de una reserva y vista por día. */
export class AgendaPage extends BasePage {
  protected readonly path = '/admin/agenda';

  get detalle() { return this.page.getByTestId('detail'); }
  get cerrarDetalle() { return this.page.getByTestId('close-detail'); }
  get especialista() { return this.page.getByTestId('spec-select'); }
  get aprobar() { return this.page.getByTestId('approve'); }
  get estadoDelDetalle() { return this.page.getByTestId('d-status'); }
  get pestanaDia() { return this.page.getByTestId('tab-day'); }
  get tablaDelDia() { return this.page.getByTestId('day-table'); }

  fila(codigo: string) { return this.page.getByTestId(`row-${codigo}`); }
  get primeraFila() { return this.page.locator('[data-testid^="row-"]').first(); }

  async abrirReserva(codigo: string) { await this.fila(codigo).click(); }
  async abrirPrimeraReserva() { await this.primeraFila.click(); await this.detalle.waitFor(); }
  async asignarPrimerEspecialista() { await this.especialista.selectOption({ index: 1 }); }
  async aprobarSolicitud() { await this.aprobar.click(); }
  async verDia() { await this.pestanaDia.click(); }
}
