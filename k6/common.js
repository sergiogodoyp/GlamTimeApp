import http from 'k6/http';
import { check } from 'k6';
export const BASE = __ENV.BASE_URL || 'http://localhost:3100';
export const J = { headers: { 'Content-Type': 'application/json' } };
export function resetSeed(now = '2026-12-15T08:00:00') {
  const r = http.post(`${BASE}/api/test/reset`, JSON.stringify({ seed: 'base', now }), J);
  check(r, { 'reset ok': (x) => x.status === 200 });
}
export function login(email, password) {
  const r = http.post(`${BASE}/api/auth/login`, JSON.stringify({ email, password }), J);
  check(r, { 'login 200': (x) => x.status === 200 });
  return r.json('token');
}
export const auth = (t, extra = {}) => ({ headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}`, ...extra } });
// Crea n clientes verificados (una cuenta por VU: un login nuevo invalida la sesión anterior de la misma cuenta).
export function makeClients(n, prefix = 'vu') {
  const out = [];
  for (let i = 0; i < n; i++) {
    const email = `${prefix}${i}@dominio.com`;
    http.post(`${BASE}/api/auth/register`, JSON.stringify({ name: 'Usuario Prueba ' + String.fromCharCode(65 + i), email, phone: '987654321', password: 'Clave2026!', acceptTerms: true }), J);
    const tk = http.get(`${BASE}/api/test/tokens?email=${encodeURIComponent(email)}&kind=verify`).json();
    http.post(`${BASE}/api/auth/verify`, JSON.stringify({ token: tk[0].token }), J);
    out.push(email);
  }
  return out;
}
