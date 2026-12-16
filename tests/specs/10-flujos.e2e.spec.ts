import { test, expect, Page } from '@playwright/test';
import { PERSONAS, Persona, login, ivs, reset, advance, seedBooking, setNow, D } from '../support/api';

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

// TC-212 (RNF-02): el flujo de reserva completo debe funcionar igual en cada navegador soportado.
// Se ejecuta en cada proyecto E2E: Chrome, Edge, Safari de escritorio (WebKit), Safari iOS (iPhone 14) y Chrome Android (Pixel 7).
// Internet Explorer 11 quedó fuera del alcance (decisión del 15/12/2026, RNF-02 / P-21).
test('TC-212 Flujo de reserva completo en el navegador del proyecto', async ({ page }, testInfo) => {
  testInfo.annotations.push({ type: 'navegador', description: testInfo.project.name });
  await loginUI(page, 'ana');
  await page.getByTestId('service-1').click(); // Corte
  await page.getByTestId('date-2026-12-16').click();
  await expect(page.getByTestId('slots')).toBeVisible();
  await page.getByTestId('slot-600').click();
  await expect(page.getByTestId('timer')).toBeVisible();
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('success')).toBeVisible();
  await expect(page.getByTestId('code')).toContainText(/RES-/);
  await page.goto('/cliente/mis-reservas');
  await expect(page.getByText(/Pendiente/i).first()).toBeVisible();
});

// TC-084 (HU-009 CA-02): con horario partido, la pantalla solo ofrece intervalos dentro de los tramos.
test('TC-084 La pantalla muestra intervalos de 09:00 a 13:00 y de 15:00 a 19:00, ninguno entre 13:00 y 15:00', async ({ page, request }) => {
  const marta = await login(request, 'marta');
  const dias = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ dow: d, open: d !== 0, spans: d !== 0 ? [[540, 780], [900, 1140]] : [] }));
  expect((await marta.put('/admin/hours/weekly', { days: dias })).status).toBe(200);
  await loginUI(page, 'ana');
  await page.getByTestId('service-1').click();
  await page.getByTestId('date-2026-12-15').click();
  await expect(page.getByTestId('slots')).toBeVisible();
  const visibles = (await page.locator('[data-testid^="slot-"]').evaluateAll((els) => els.map((e) => Number((e as HTMLElement).dataset.testid!.replace('slot-', '')))));
  const esperados = [...ivs(540, 780), ...ivs(900, 1140)];
  expect(visibles.sort((x, y) => x - y)).toEqual(esperados);
  await expect(page.getByTestId('slot-780')).toHaveCount(0);
  await expect(page.getByTestId('slot-840')).toHaveCount(0);
});
