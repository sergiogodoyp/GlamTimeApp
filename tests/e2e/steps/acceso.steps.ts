import { Given, When, Then, expect } from './fixtures';

Then('ve la lista de servicios', async ({ reservarPage }) => {
  await expect(reservarPage.servicios).toBeVisible();
});

Given('que abre la pantalla de perfil', async ({ perfilPage }) => {
  await perfilPage.abrir();
  await expect(perfilPage.guardar).toBeVisible();
});

When('intenta guardar el perfil', async ({ perfilPage }) => {
  await perfilPage.guardar.click();
});

// ---- Accesibilidad ----
Given('que abre la pantalla de inicio de sesión', async ({ loginPage }) => {
  await loginPage.abrir();
});

Then('los campos {string} y {string} tienen etiqueta visible', async ({ loginPage }, a: string, b: string) => {
  await expect(loginPage.campoConEtiqueta(a)).toBeVisible();
  await expect(loginPage.campoConEtiqueta(b)).toBeVisible();
});

Then('al pulsar Tab el foco se ve con contorno', async ({ page, loginPage }) => {
  await page.keyboard.press('Tab');
  expect(await loginPage.estiloContornoDelFoco()).not.toBe('none');
});

Then('la página declara el idioma {string}', async ({ loginPage }, idioma: string) => {
  expect(await loginPage.idiomaDeLaPagina()).toBe(idioma);
});
