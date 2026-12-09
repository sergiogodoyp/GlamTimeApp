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
npx playwright test --project=api                 # 220 pruebas de API/funcionales
npx playwright test --project=e2e-chromium --project=e2e-webkit --project=e2e-ios --project=e2e-android   # 24 E2E
cd ..\k6; k6 run booking-flow.js; k6 run availability.js; k6 run last-slot-race.js   # con el servidor de QA en :3100
```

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
