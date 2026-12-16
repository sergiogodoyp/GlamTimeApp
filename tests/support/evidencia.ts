import { test as base, expect } from '@playwright/test';
import { allure } from 'allure-playwright';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Evidencia de request/response para Allure.
//  - Casos P1 (prioridad RBT de la Fase 3): siempre, pasen o fallen.
//  - Cualquier otro caso: solo si falla, para ver por qué falló.
// Las llamadas se registran en support/api.ts (Client.call) y se adjuntan al resultado como request-response.json.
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
    const fallo = testInfo.status !== testInfo.expectedStatus;
    if (buffer.length && (prioridad === 'P1' || fallo)) {
      await testInfo.attach('request-response.json', { body: JSON.stringify(buffer, null, 2), contentType: 'application/json' });
    }
  }, { auto: true }],
});
export { expect };
