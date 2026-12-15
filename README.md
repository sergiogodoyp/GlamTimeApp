# GlamTime — app de reservas para centro de belleza (v1.4)

Backend Node 20 + TypeScript (Express, PostgreSQL), frontend Angular 19, pruebas Playwright (API + E2E) y k6. Todo se puede levantar con Docker.

## Ejecutar con Docker (recomendado)
```powershell
docker compose up -d --build        # PostgreSQL + API + frontend -> http://localhost:3000 (con datos demo)
docker compose down                 # detiene; los datos quedan en el volumen pgdata ("down -v" los borra)
```
Variables: `POSTGRES_PASSWORD` (por defecto `glamtime`; cámbiala fuera de desarrollo) y `SEED_DEMO=0` para arrancar sin datos.
**Correos** (verificación, restablecer contraseña, invitaciones, reservas): por defecto se envían a Mailpit, un buzón de pruebas en http://localhost:8026 (no salen a internet). Para correo real define en un archivo `.env` junto al compose: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` (1 para puerto 465), `SMTP_USER`, `SMTP_PASS` y `MAIL_FROM` (con Gmail usa una contraseña de aplicación y `smtp.gmail.com:587`). Sin `SMTP_HOST` el correo solo se guarda en la tabla `outbox`.
Servicios: `mailpit`, `db` (PostgreSQL 16, expuesto en `localhost:5433`), `app` (API + frontend, puerto 3000) y `app-test` (perfil `test`, servidor de QA en el puerto 3100).

## Ejecutar sin Docker (desarrollo)
```powershell
docker compose up -d db                           # solo PostgreSQL en localhost:5433
cd backend; npm install
cd ..\frontend; npm install; npx ng build         # genera frontend\dist\glamtime\browser
cd ..\backend; $env:SEED_DEMO=1; npm start        # http://localhost:3000 (DATABASE_URL por defecto: localhost:5433/glamtime)
```
Front con recarga: `cd frontend; npx ng serve` (proxy /api → :3000).
Datos demo: `marta.salazar@glamtime.pe` / `Clave2026!` (Owner), `rosa.quispe@glamtime.pe` / `Rosa2026!` (Admin), `ana.perez@dominio.com` / `Clave2026!` (cliente).

## Pruebas
El servidor de QA usa `TEST_MODE=1` (reloj inyectable, buzón de pruebas, datos semilla) y la base `glamtime_test`. Necesita PostgreSQL: `docker compose up -d db`; Playwright levanta el servidor por su cuenta, o usa el contenedor con `docker compose --profile test up -d --build` (Playwright lo reutiliza en el puerto 3100).
```powershell
cd tests; npm install; npx playwright install chromium webkit
npm run test:api                                   # 220 pruebas de API/funcionales + reporte HTML
npx playwright test --project=e2e-chromium --project=e2e-webkit --project=e2e-ios --project=e2e-android   # 24 E2E + responsivo
cd ..\k6; node run.cjs                             # 3 escenarios de k6 + reporte HTML de cada uno (servidor de QA en :3100)
```

### Cómo ver los reportes después de cada ejecución
Los reportes se generan solos en cada corrida y se guardan en carpetas que no se suben a Git (`tests/reports/`, `k6/reports/`).

**Playwright (API)**: `npm run test:api` deja el reporte en `tests/reports/playwright-api/html/`. Para abrirlo:
```powershell
cd tests; npm run report:api
```
Muestra cada prueba (pasó, falló, omitida), su duración, el filtro por estado o por texto y, si falla, el error con el detalle. El resultado en JSON queda en `tests/reports/playwright-api/results.json`. Las pruebas E2E tienen su propio reporte con `npm run report`.

**Allure (API)**: la misma ejecución de `npm run test:api` también deja los resultados para Allure en `tests/reports/allure-results/`. Para generar y abrir el reporte (requiere la herramienta `allure` instalada):
```powershell
cd tests; npm run allure
```
Para ver **API y E2E juntos** en un solo reporte (Chromium, iPhone 14 y Pixel 7; cada proyecto aparece como una suite):
```powershell
cd tests; npm run test:all; npm run allure
```
(El HTML de Playwright de esa corrida está en `tests/reports/playwright-all/html`: `npm run report:all`.)

Genera `tests/reports/allure-report/` y lo abre en el navegador con Overview, Categories, Suites, Graphs, Timeline, Behaviors y Packages. Cada ejecución reemplaza los resultados de la anterior; para volver a abrir el último reporte sin regenerarlo usa `npm run allure:open`.

**k6 (reporte nativo, "web dashboard")**: `node run.cjs` ejecuta los escenarios y deja un HTML por ejecución con fecha, además de `<escenario>-latest.html` con el último:
```
k6/reports/booking-flow-2026-12-15-14-30-00.html     (y booking-flow-latest.html)
k6/reports/availability-....html
k6/reports/last-slot-race-....html
```
Se abren con doble clic o con `node run.cjs all --open` (los abre al terminar). Cada HTML trae las gráficas de usuarios virtuales, solicitudes por segundo, duración (promedio, p90, p95), errores y la tabla de umbrales aprobados o fallidos, y se puede compartir como un solo archivo.
- Para un solo escenario: `node run.cjs booking-flow | availability | last-slot-race`.
- Mientras corre, el tablero en vivo está en http://localhost:5665.
- Si un umbral falla, el escenario figura como FALLO en el resumen final y el comando termina con error.
- Si un escenario dura muy pocos segundos, k6 puede omitir el reporte por falta de datos; el ejecutor usa intervalos de muestreo finos para evitarlo.

## Decisiones y supuestos
- **PostgreSQL 16** (driver `pg`). Las operaciones críticas corren en transacción con `pg_advisory_xact_lock` (serializa entre réplicas) y, dentro de cada proceso, las peticiones `/api` se atienden de a una (misma semántica que el motor síncrono original). Se puede escalar con varias réplicas, con menos concurrencia por réplica. El esquema se crea al arrancar (`CREATE TABLE IF NOT EXISTS`); no hay migraciones versionadas.
- Zona horaria America/Lima fija (UTC-5). Reloj del servidor inyectable solo con `TEST_MODE`.
- Sesiones: inactividad 60 s (cliente) / 15 min (admin); el front no hace sondeo en segundo plano para no contar como actividad.
- Correo: tabla `outbox` (tipo Mailpit) con 3 reintentos. IE11 fuera de alcance.
- Endpoints `/api/test/*` existen solo con `TEST_MODE=1`: no uses `TEST_MODE` en producción.

## Cobertura de casos de prueba
- **API** (`tests/specs/01–05*.api.spec.ts`): reglas RN, mensajes M-01…M-18, concurrencia y reloj; cubre la gran mayoría de TC-001…TC-216.
- **E2E** (`10-flujos.e2e.spec.ts`): login, reserva completa con contador, aprobación admin, TC-044, TC-081, TC-215.
- **k6**: reserva con 5 VUs (p95<2 s), disponibilidad de día lleno (<1 s), carrera por el último cupo (un solo bloqueo).
- **No automatizado (manual)**: TC-212 (dispositivos reales), TC-213/214, sesiones exploratorias.
