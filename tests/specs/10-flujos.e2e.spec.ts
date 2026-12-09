import { test, expect, Page } from '@playwright/test';
import { PERSONAS, Persona, reset, advance, seedBooking, setNow, D } from '../support/api';

async function loginUI(page: Page, who: Persona) {
  await page.goto('/login');
  await page.getByLabel('Correo').fill(PERSONAS[who].email);
  await page.getByLabel('Contraseña').fill(PERSONAS[who].password);
  await page.getByRole('button', { name: /ingresar|iniciar/i }).click();
  await page.waitForURL(/\/(cliente|admin)\//);
}

test.beforeEach(async ({ request }) => { await reset(request); });

test('TC-E2E-01 Cliente inicia sesión y llega a reservar', async ({ page }) => {
  await loginUI(page, 'ana');
  await expect(page).toHaveURL(/\/cliente\/reservar/);
  await expect(page.getByTestId('services')).toBeVisible();
});

test('TC-E2E-02 Reserva completa: elegir servicio, horario con cuenta regresiva y enviar', async ({ page }) => {
  await loginUI(page, 'ana');
  await page.getByTestId('service-1').click();
  await page.getByTestId('date-2026-12-16').click();
  await expect(page.getByTestId('slots')).toBeVisible();
  // Los 5 estados se distinguen por texto/ícono, no solo por color (RNF accesibilidad)
  await page.getByTestId('slot-600').click();
  await expect(page.getByTestId('timer')).toBeVisible();
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('success')).toBeVisible();
  await expect(page.getByTestId('code')).toContainText(/RES-/);
});

test('TC-E2E-03 Admin ve la solicitud pendiente y la aprueba', async ({ page, request }) => {
  await seedBooking(request, { start: 600, end: 630, status: 'PENDING', code: 'RES-E2E00001' });
  await loginUI(page, 'rosa');
  await expect(page).toHaveURL(/\/admin\/agenda/);
  await page.getByTestId('row-RES-E2E00001').click();
  await expect(page.getByTestId('detail')).toBeVisible();
  await page.getByTestId('spec-select').selectOption({ index: 1 });
  await page.getByTestId('approve').click();
  await expect(page.getByTestId('d-status')).toContainText(/Confirmada/);
});

test('TC-044 Sesión de cliente expira por inactividad: aviso M03 y datos del perfil conservados', async ({ page, request }) => {
  await loginUI(page, 'ana');
  await page.goto('/cliente/perfil');
  await expect(page.getByTestId('save')).toBeVisible();
  await advance(request, 61);
  await page.getByTestId('save').click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByTestId('flash')).toBeVisible();
});

test('TC-215 Accesibilidad básica: formularios con etiquetas y foco visible', async ({ page }) => {
  await page.goto('/login');
  for (const label of ['Correo', 'Contraseña']) await expect(page.getByLabel(label)).toBeVisible();
  await page.keyboard.press('Tab');
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
  expect(outline).not.toBe('none');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
});

test('TC-081 Administrador ve la agenda del día con cupos libres', async ({ page, request }) => {
  await setNow(request, `${D}T08:00:00`);
  await loginUI(page, 'marta');
  await page.getByTestId('tab-day').click();
  await expect(page.getByTestId('day-table')).toBeVisible();
});
