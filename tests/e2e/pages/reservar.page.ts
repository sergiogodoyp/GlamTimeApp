import { BasePage } from './base.page';

/** Pantalla de reserva del cliente: servicio → fecha → horario → envío. */
export class ReservarPage extends BasePage {
  protected readonly path = '/cliente/reservar';

  get servicios() { return this.page.getByTestId('services'); }
  get horarios() { return this.page.getByTestId('slots'); }
  get cuentaRegresiva() { return this.page.getByTestId('timer'); }
  get enviarSolicitud() { return this.page.getByTestId('submit'); }
  get exito() { return this.page.getByTestId('success'); }
  get codigo() { return this.page.getByTestId('code'); }

  servicio(id: number) { return this.page.getByTestId(`service-${id}`); }
  fecha(iso: string) { return this.page.getByTestId(`date-${iso}`); }
  horario(inicioMin: number) { return this.page.getByTestId(`slot-${inicioMin}`); }

  async elegirServicio(id: number) { await this.servicio(id).click(); }
  async elegirFecha(iso: string) { await this.fecha(iso).click(); }
  async elegirHorario(inicioMin: number) { await this.horario(inicioMin).click(); }
  async enviar() { await this.enviarSolicitud.click(); }

  /** Inicios (en minutos) de todos los intervalos que la pantalla ofrece, de menor a mayor. */
  async iniciosOfrecidos(): Promise<number[]> {
    const inicios = await this.page
      .locator('[data-testid^="slot-"]')
      .evaluateAll((els) => els.map((e) => Number((e as HTMLElement).dataset.testid!.replace('slot-', ''))));
    return inicios.sort((a, b) => a - b);
  }
}
