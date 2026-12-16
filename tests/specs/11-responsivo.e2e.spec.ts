// Recorre todas las pantallas (cliente y administrador) en varios tamaños y mide el desborde horizontal.
// AUDIT_SIZES="375x812,768x1024" AUDIT_TEXT=200 npx playwright test 11-responsivo
import { test, expect, Page } from '@playwright/test';
import { PERSONAS, Persona, reset, seedBooking } from '../support/api';

const SIZES = (process.env.AUDIT_SIZES ?? "320x640,375x812,412x915,600x900,768x1024,1024x768,1280x800").split(",").map((x) => x.split("x").map(Number));
const TEXT = process.env.AUDIT_TEXT ?? ""; // p. ej. AUDIT_TEXT=200 prueba con el texto al 200 %
async function login(page: Page, who: Persona) {
  await page.goto('/login');
  await page.getByLabel('Correo').fill(PERSONAS[who].email);
  await page.getByLabel('Contraseña').fill(PERSONAS[who].password);
  await page.getByRole('button', { name: /ingresar/i }).click();
  await page.waitForURL(/\/(cliente|admin)\//);
}
async function measure(page: Page) {
  return page.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const bad: string[] = [];
    const scrollers = (el: Element | null) => { while (el) { const s = getComputedStyle(el); if (/(auto|scroll)/.test(s.overflowX) && el !== document.documentElement && el !== document.body) return true; el = el.parentElement; } return false; };
    document.querySelectorAll('body *').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if ((r.right > W + 1 || r.left < -1) && !scrollers(el.parentElement) && getComputedStyle(el).position !== 'fixed') {
        const t = el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').join('.') : '');
        bad.push(`${t}[${Math.round(r.left)}..${Math.round(r.right)}]`);
      }
    });
    return { W, docW: document.documentElement.scrollWidth, bad: [...new Set(bad)].slice(0, 6) };
  });
}
test('RESP-01 Diseño responsivo: sin desbordes horizontales en celular, tablet y escritorio', async ({ page, request, isMobile }) => {
  test.skip(isMobile, 'La prueba ya recorre tamaños de celular y tablet');
  test.setTimeout(400_000);
  if (TEXT) await page.addInitScript((t) => { const st = document.createElement("style"); st.textContent = "html{font-size:" + t + "% !important}"; document.addEventListener("DOMContentLoaded", () => document.head.appendChild(st)); }, TEXT);
  const out: string[] = [];
  const check = async (label: string, w: number, h: number) => {
    const m = await measure(page); label = (TEXT ? "texto" + TEXT + "% " : "") + label;
    if (m.docW > m.W + 1 || m.bad.length) out.push(`${w}x${h} ${label}: docW=${m.docW} W=${m.W} ${m.bad.join(' | ')}`);
  };
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await reset(request);
    await seedBooking(request, { start: 600, end: 660, status: 'PENDING' } as any).catch(() => null);
    for (const p of ['/login', '/registro', '/registro-establecimiento', '/recuperar']) { await page.goto(p); await page.waitForTimeout(150); await check(p, w, h); }
    await login(page, 'ana');
    await page.getByTestId('service-1').click();
    await page.getByTestId('date-2026-12-16').click();
    await page.getByTestId('slot-600').click();
    await page.waitForTimeout(300); await check('reservar(resumen)', w, h);
    for (const p of ['/cliente/mis-reservas', '/cliente/perfil', '/notificaciones']) { await page.goto(p); await page.waitForTimeout(300); await check(p, w, h); }
    await page.getByTestId('logout').click();
    await login(page, 'marta');
    for (const p of ['/admin/agenda', '/admin/servicios', '/admin/horarios', '/admin/especialistas', '/admin/administradores', '/notificaciones']) { await page.goto(p); await page.waitForTimeout(300); await check(p, w, h); }
    await page.goto('/admin/agenda');
    await page.locator('[data-testid^="row-"]').first().click();
    await page.getByTestId('detail').waitFor(); await page.waitForTimeout(300); await check('agenda(detalle)', w, h);
    await page.getByTestId('close-detail').click();
    await page.getByTestId('tab-day').click(); await page.waitForTimeout(300); await check('agenda(día)', w, h);
    await page.getByTestId('logout').click();
  }
  expect(out, out.join('\n')).toEqual([]);
});
