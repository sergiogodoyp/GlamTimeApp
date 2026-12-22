import { When, Then, expect } from './fixtures';

When('abre la solicitud {string}', async ({ agendaPage }, codigo: string) => {
  await agendaPage.abrirReserva(codigo);
});

Then('ve el detalle de la solicitud', async ({ agendaPage }) => {
  await expect(agendaPage.detalle).toBeVisible();
});

When('asigna un especialista y la aprueba', async ({ agendaPage }) => {
  await agendaPage.asignarPrimerEspecialista();
  await agendaPage.aprobarSolicitud();
});

Then('la solicitud queda {string}', async ({ agendaPage }, estado: string) => {
  await expect(agendaPage.estadoDelDetalle).toContainText(new RegExp(estado));
});

When('cambia a la vista del día', async ({ agendaPage }) => {
  await agendaPage.verDia();
});

Then('ve la tabla del día con los cupos libres', async ({ agendaPage }) => {
  await expect(agendaPage.tablaDelDia).toBeVisible();
});

