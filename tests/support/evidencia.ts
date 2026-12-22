import { expect } from '@playwright/test';
import { test as base } from 'playwright-bdd'; // test de Playwright con los fixtures de BDD (los usan los escenarios Gherkin)
import { allure } from 'allure-playwright';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Evidencia para Allure.
//  - API: en TODAS las pruebas, el request y el response de cada llamada (request-response.json), pasen o fallen.
//    Las llamadas se registran en support/api.ts (Client.call); contraseñas, tokens y claves se enmascaran con ***.
//  - E2E: una captura de pantalla del estado final, al terminar el último paso (captura-final.png). Usa testE2E.
export interface Intercambio { n: number; metodo: string; url: string; request?: unknown; status: number; response?: unknown }

const prioridades: Record<string, string | null> = JSON.parse(readFileSync(join(__dirname, 'prioridad-tc.json'), 'utf-8'));
let buffer: Intercambio[] = [];
const SECRETO = /pass(word)?|clave|token|authorization|secret|api[-_]?key/i;
const mascara = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(mascara);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, SECRETO.test(k) ? '***' : mascara(x)]));
  return v;
};
export const registrar = (e: Omit<Intercambio, 'n'>) => { buffer.push({ n: buffer.length + 1, ...e, request: mascara(e.request), response: mascara(e.response) }); };

export const test = base.extend<{ evidencia: void }>({
  evidencia: [async ({}, use, testInfo) => {
    buffer = [];
    const id = /TC-\d+/.exec(testInfo.title)?.[0];
    const prioridad = id ? prioridades[id] : null;
    if (prioridad) await allure.label('prioridad', prioridad);
    await use();
    if (buffer.length && testInfo.status !== 'skipped') {
      await testInfo.attach('request-response.json', { body: JSON.stringify(buffer, null, 2), contentType: 'application/json' });
    }
  }, { auto: true }],
});

/** Prueba de interfaz: además de la evidencia de API, adjunta la captura de la pantalla al terminar el último paso. */
export const testE2E = test.extend<{ capturaFinal: void }>({
  capturaFinal: [async ({ page }, use, testInfo) => {
    await use();
    if (testInfo.status === 'skipped') return;
    try {
      const png = await page.screenshot({ animations: 'disabled' });
      await testInfo.attach('captura-final.png', { body: png, contentType: 'image/png' });
    } catch { /* la página ya estaba cerrada */ }
  }, { auto: true }],
});
export { expect };
