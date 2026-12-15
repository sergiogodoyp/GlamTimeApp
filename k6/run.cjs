#!/usr/bin/env node
// Ejecuta los escenarios de k6 con el reporte nativo (web dashboard) y deja un HTML por ejecución.
//
//   node run.cjs                 -> los 3 escenarios
//   node run.cjs availability    -> uno solo (booking-flow | availability | last-slot-race)
//   node run.cjs all --open      -> y abre los reportes al terminar
//   (mientras corre, el tablero en vivo está en http://localhost:5665)
//
// Cada ejecución crea  reports/<escenario>-<fecha>.html  y actualiza  reports/<escenario>-latest.html
// El HTML trae las gráficas de VUs, solicitudes por segundo, duración (p90/p95), errores y los umbrales.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ESCENARIOS = ['booking-flow', 'availability', 'last-slot-race'];
// Muestreo del tablero: los escenarios cortos necesitan intervalos más finos para tener datos que graficar
const PERIODO = { 'booking-flow': '500ms', availability: '1s', 'last-slot-race': '100ms' };
const args = process.argv.slice(2);
const abrir = args.includes('--open');
const pedido = args.find((a) => !a.startsWith('--')) ?? 'all';
const lista = pedido === 'all' ? ESCENARIOS : [pedido];
for (const e of lista) if (!ESCENARIOS.includes(e)) { console.error(`Escenario desconocido: ${e}. Opciones: ${ESCENARIOS.join(', ')}, all`); process.exit(2); }

const dir = path.join(__dirname, 'reports');
fs.mkdirSync(dir, { recursive: true });
const sello = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
const resultados = [];

for (const e of lista) {
  const salida = path.join(dir, `${e}-${sello}.html`);
  console.log(`\n=== k6 · ${e} ===`);
  const r = spawnSync('k6', ['run', path.join(__dirname, `${e}.js`)], {
    stdio: 'inherit',
    env: {
      ...process.env,
      K6_WEB_DASHBOARD: 'true',
      K6_WEB_DASHBOARD_EXPORT: salida,
      K6_WEB_DASHBOARD_PERIOD: PERIODO[e],
    },
  });
  let ok = r.status === 0;
  if (fs.existsSync(salida)) fs.copyFileSync(salida, path.join(dir, `${e}-latest.html`));
  else ok = false;
  resultados.push({ e, ok, salida });
}

console.log('\n=== Reportes de k6 ===');
for (const { e, ok, salida } of resultados) console.log(`${ok ? 'OK    ' : 'FALLO '} ${e}\n       ${fs.existsSync(salida) ? salida : '(sin reporte)'}`);
if (abrir) {
  for (const { salida } of resultados) {
    if (!fs.existsSync(salida)) continue;
    if (process.platform === 'win32') spawnSync('cmd', ['/c', 'start', '', salida]);
    else spawnSync(process.platform === 'darwin' ? 'open' : 'xdg-open', [salida]);
  }
}
process.exit(resultados.every((x) => x.ok) ? 0 : 1);
