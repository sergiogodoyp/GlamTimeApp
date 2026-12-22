import { reset, advance, setNow, seedBooking, Persona } from '../../support/api';
import { Given, When, Then, expect } from './fixtures';

// ---- Preparación del sistema (API de pruebas) ----
Given('que el sistema está en su estado inicial', async ({ request }) => {
  await reset(request);
});

Given('que la fecha y hora actuales son {string}', async ({ request }, fechaHora: string) => {
  await setNow(request, fechaHora.replace(' ', 'T'));
});

Given('que existe una solicitud pendiente {string} de {int} a {int} minutos', async ({ request }, codigo: string, inicio: number, fin: number) => {
  await seedBooking(request, { start: inicio, end: fin, status: 'PENDING', code: codigo });
});

When('transcurren {int} segundos sin actividad', async ({ request }, segundos: number) => {
  await advance(request, segundos);
});

// ---- Sesión ----
Given('que {word} inició sesión', async ({ loginPage }, quien: string) => {
  await loginPage.ingresarComo(quien as Persona);
});

When('{word} inicia sesión con sus credenciales', async ({ loginPage }, quien: string) => {
  await loginPage.ingresarComo(quien as Persona);
});

When('cierra sesión', async ({ loginPage }) => {
  await loginPage.cerrarSesion.click();
});

Then('vuelve a la pantalla de inicio de sesión', async ({ page }) => {
  await expect(page).toHaveURL(/\/login/);
});

Then('ve un aviso de que la sesión expiró', async ({ loginPage }) => {
  await expect(loginPage.aviso).toBeVisible();
});

Then('llega a la pantalla de reservas', async ({ page }) => {
  await expect(page).toHaveURL(/\/cliente\/reservar/);
});

Then('llega a la agenda de administración', async ({ page }) => {
  await expect(page).toHaveURL(/\/admin\/agenda/);
});

Given('que existe una solicitud pendiente', async ({ request }) => {
  await seedBooking(request, { start: 600, end: 660, status: 'PENDING' });
});
