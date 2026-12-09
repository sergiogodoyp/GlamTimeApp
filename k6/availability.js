// Consulta de disponibilidad de un día lleno: < 1 s (p95).
import http from 'k6/http';
import { check } from 'k6';
import { BASE, J, resetSeed, login, auth } from './common.js';
export const options = {
  scenarios: { disp: { executor: 'constant-vus', vus: 5, duration: '20s' } },
  thresholds: { 'http_req_duration{name:disp}': ['p(95)<1000'], http_req_failed: ['rate<0.05'] },
};
export function setup() {
  resetSeed();
  // día lleno: reservas confirmadas en todo el horario
  for (let m = 540; m < 1140; m += 30) for (const s of ['Ana', 'Rosa', 'Lucía'])
    http.post(`${BASE}/api/test/bookings`, JSON.stringify({ userEmail: 'luis.mendoza@dominio.com', service: 'Corte', date: '2026-12-16', start: m, end: m + 30, status: 'CONFIRMED', specialist: s, beneficiary: `Persona ${m}${s}` }), J);
}
export default function () {
  const t = login('ana.perez@dominio.com', 'Clave2026!');
  const r = http.get(`${BASE}/api/availability?serviceId=1&date=2026-12-16`, { ...auth(t), tags: { name: 'disp' } });
  check(r, { 'disponibilidad 200': (x) => x.status === 200 });
}
