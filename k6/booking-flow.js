// 5 VUs, flujo completo: login -> servicios -> disponibilidad -> bloqueo -> solicitud -> mis reservas.
// Umbral del plan: p95 < 2 s y errores < 5 %. Cada VU usa su propia cuenta.
import http from 'k6/http';
import { check, sleep } from 'k6';
http.setResponseCallback(http.expectedStatuses({ min: 200, max: 299 }, 409)); // 409 = regla de negocio (cupo/límite de pendientes)
import { BASE, J, resetSeed, login, auth, makeClients } from './common.js';
export const options = {
  scenarios: { flujo: { executor: 'per-vu-iterations', vus: 5, iterations: 4, maxDuration: '60s' } },
  thresholds: { http_req_duration: ['p(95)<2000'], http_req_failed: ['rate<0.05'], checks: ['rate>0.95'] },
};
export function setup() { resetSeed(); return { users: makeClients(5) }; }
export default function (d) {
  const t = login(d.users[__VU - 1], 'Clave2026!');
  const p = auth(t);
  check(http.get(`${BASE}/api/services`, p), { servicios: (r) => r.status === 200 });
  const day = `2026-12-${16 + (__ITER % 5)}`;
  check(http.get(`${BASE}/api/availability?serviceId=1&date=${day}`, p), { disponibilidad: (r) => r.status === 200 });
  const start = 540 + 30 * ((__VU * 4 + __ITER) % 18);
  const h = http.post(`${BASE}/api/holds`, JSON.stringify({ serviceId: 1, date: day, intervals: [start] }), p);
  check(h, { bloqueo: (r) => r.status === 201 || r.status === 409 });
  if (h.status === 201) {
    const b = http.post(`${BASE}/api/bookings`, JSON.stringify({ serviceId: 1, date: day, start, end: start + 30, beneficiary: { self: true } }), auth(t, { 'Idempotency-Key': `k-${__VU}-${__ITER}` }));
    check(b, { solicitud: (r) => r.status === 201 || r.status === 409 });
    if (b.status !== 201 && __ITER === 0) console.log('POST /bookings', b.status, b.body.slice(0, 160));
  }
  check(http.get(`${BASE}/api/bookings`, p), { 'mis reservas': (r) => r.status === 200 });
  sleep(0.5);
}
