// 5 usuarios compiten por el mismo horario: solo un bloqueo debe tener éxito (RN-02 / concurrencia).
import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE, J, resetSeed, auth } from './common.js';
export const options = { scenarios: { carrera: { executor: 'per-vu-iterations', vus: 5, iterations: 1 } }, thresholds: { checks: ['rate==1.0'] } };
export function setup() {
  resetSeed();
  // 5 cuentas verificadas; 2 especialistas ocupados dejan un único cupo en el horario disputado
  const tokens = [];
  for (let i = 0; i < 5; i++) {
    const email = `carrera${i}@dominio.com`;
    http.post(BASE + '/api/auth/register', JSON.stringify({ name: 'Carrera Uno' + String.fromCharCode(65 + i), email, phone: '987654321', password: 'Clave2026!', acceptTerms: true }), J);
    const tk = http.get(BASE + '/api/test/tokens?email=' + encodeURIComponent(email) + '&kind=verify').json();
    http.post(BASE + '/api/auth/verify', JSON.stringify({ token: tk[0].token }), J);
    const r = http.post(`${BASE}/api/auth/login`, JSON.stringify({ email, password: 'Clave2026!' }), J);
    tokens.push(r.json('token'));
  }
  for (const s of ['Ana', 'Rosa'])
    http.post(`${BASE}/api/test/bookings`, JSON.stringify({ userEmail: 'luis.mendoza@dominio.com', service: 'Corte', date: '2026-12-16', start: 600, end: 630, status: 'CONFIRMED', specialist: s }), J);
  return { tokens };
}
export default function (d) {
  const r = http.post(`${BASE}/api/holds`, JSON.stringify({ serviceId: 1, date: '2026-12-16', intervals: [600] }), auth(d.tokens[__VU - 1]));
  check(r, { 'respuesta 201 o 409': (x) => x.status === 201 || x.status === 409 });
}
export function teardown(d) {
  const me = http.get(`${BASE}/api/test/db/holds`, J);
  const n = (me.json() || []).length;
  check(me, { 'solo un bloqueo vigente': () => n === 1 });
  // La carrera dura menos de un segundo: esta pausa deja que el reporte HTML de k6 reúna datos suficientes para graficar
  sleep(5);
}
