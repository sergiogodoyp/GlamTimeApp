# GlamTime

> Aplicación web de reservas para un centro de belleza: el cliente agenda su cita en línea y el equipo administra solicitudes, servicios, profesionales y horarios.

![Node.js](https://img.shields.io/badge/Node.js-20-339933?logo=nodedotjs&logoColor=white)
![Angular](https://img.shields.io/badge/Angular-19-DD0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Playwright](https://img.shields.io/badge/Tests-Playwright-2EAD33?logo=playwright&logoColor=white)
![k6](https://img.shields.io/badge/Performance-k6-7D64FF?logo=k6&logoColor=white)

Proyecto de ejemplo (versión 1.4) de *Quality Engineering* de punta a punta: requisitos, historias de usuario, estrategia basada en riesgos, pruebas automatizadas y reportes.

## Tabla de contenidos

- [Características](#características)
- [Tecnologías](#tecnologías)
- [Arquitectura](#arquitectura)
- [Inicio rápido](#inicio-rápido)
- [Configuración](#configuración)
- [Desarrollo local](#desarrollo-local)
- [Pruebas](#pruebas)
- [Reportes](#reportes)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Documentación](#documentación)
- [Decisiones técnicas](#decisiones-técnicas)
- [Solución de problemas](#solución-de-problemas)
- [Contribuir](#contribuir)
- [Seguridad](#seguridad)
- [Licencia](#licencia)

## Características

**Clientes**
- Registro con verificación de correo y restablecimiento de contraseña.
- Reserva de servicios con horarios disponibles en tramos (09:00 – 09:30) y bloqueo temporal del cupo con contador.
- Consulta del estado de sus reservas.

**Administración**
- Aprobación y gestión de solicitudes de reserva.
- Configuración de servicios, profesionales y horarios (incluido el horario partido).
- Roles Owner y Admin, con invitaciones por correo.

**Transversales**
- Diseño responsivo (de 320 a 1280 px y texto ampliado hasta 200 %).
- Notificaciones por correo con reintentos.
- Control de concurrencia para que dos personas no tomen el mismo cupo.

## Tecnologías

| Capa | Herramientas |
|---|---|
| Frontend | Angular 19 |
| Backend | Node.js 20, TypeScript, Express, Nodemailer |
| Base de datos | PostgreSQL 16 (driver `pg`) |
| Infraestructura | Docker, Docker Compose, Mailpit |
| Calidad | Playwright (API y E2E), Allure Report, k6 |

## Arquitectura

```mermaid
flowchart LR
    U[Navegador] -->|HTTP :3000| A["app: Express<br/>API /api + frontend Angular"]
    A --> D[("PostgreSQL 16")]
    A -->|SMTP| M["Mailpit (desarrollo)<br/>o proveedor SMTP real"]
    T[Playwright y k6] -->|HTTP :3100| Q["app-test: servidor de QA<br/>TEST_MODE=1"]
    Q --> DT[("base glamtime_test")]
```

| Servicio | Descripción | Dirección |
|---|---|---|
| `app` | API y frontend | http://localhost:3000 |
| `db` | PostgreSQL | `localhost:5433` |
| `mailpit` | Buzón de correo de pruebas | http://localhost:8026 |
| `app-test` | Servidor de QA (perfil `test`) | http://localhost:3100 |

## Inicio rápido

### Requisitos previos

- [Git](https://git-scm.com/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (incluye Docker Compose)

### Instalación

```powershell
git clone https://github.com/sergiogodoyp/GlamTimeApp.git
```

```powershell
cd GlamTimeApp
```

```powershell
docker compose up -d --build
```

Abre http://localhost:3000. La base se crea sola y se carga con datos de demostración.

### Cuentas de demostración

| Rol | Correo | Contraseña |
|---|---|---|
| Owner | `marta.salazar@glamtime.pe` | `Clave2026!` |
| Admin | `rosa.quispe@glamtime.pe` | `Rosa2026!` |
| Cliente | `ana.perez@dominio.com` | `Clave2026!` |

> Son solo para desarrollo. No cargues los datos demo en un entorno real (`SEED_DEMO=0`).

### Detener

```powershell
docker compose down
```

Los datos se conservan en el volumen `pgdata`. Con `docker compose down -v` se borran.

## Configuración

Para cambiar los valores por defecto, copia [`.env.example`](.env.example) como `.env` (solo si aún no tienes uno, para no sobrescribirlo) y complétalo. Docker Compose lo lee automáticamente.

```powershell
Copy-Item .env.example .env
```

| Variable | Descripción | Por defecto |
|---|---|---|
| `POSTGRES_PASSWORD` | Contraseña de PostgreSQL (cámbiala fuera de desarrollo) | `glamtime` |
| `SEED_DEMO` | `1` carga datos demo; `0` arranca vacío | `1` en Docker |
| `SMTP_HOST` | Servidor de correo | `mailpit` |
| `SMTP_PORT` | Puerto SMTP (465 para TLS) | `1025` |
| `SMTP_SECURE` | `1` para el puerto 465 | `0` |
| `SMTP_USER` / `SMTP_PASS` | Credenciales SMTP | vacío |
| `MAIL_FROM` | Remitente | `GlamTime <no-reply@glamtime.local>` |
| `MAIL_WORKER` | `0` si los correos los envía un proceso aparte (`npm run worker`) en vez de la API | `1` |
| `BASE_URL` | Dirección pública de la app (enlaces de los correos) | `http://localhost:3000` |
| `LOG_LEVEL` / `LOG_FORMAT` | Nivel de registro (`debug`, `info`, `warn`, `error`) y formato (`json` o texto; `json` si `NODE_ENV=production`) | `info` |

Todas las variables se leen y validan una sola vez en [`backend/src/config.ts`](backend/src/config.ts): si alguna es inválida, el servidor no arranca y dice cuál.

**Correo:** por defecto los mensajes llegan a Mailpit y no salen a internet. Para enviar correo real, define las variables `SMTP_*` de tu proveedor (`.env.example` trae el caso de Resend). Con Gmail usa `smtp.gmail.com:587` y una contraseña de aplicación.

> Si copias `.env.example` sin completar `SMTP_PASS`, los correos dejan de llegar a Mailpit porque se usa el proveedor configurado en ese archivo.

## Desarrollo local

Requiere [Node.js 20](https://nodejs.org/) además de Docker (solo para la base).

```powershell
docker compose up -d db
```

```powershell
cd backend; npm install
```

```powershell
cd ..\frontend; npm install; npx ng build
```

```powershell
cd ..\backend; $env:SEED_DEMO=1; npm run start:dev
```

La aplicación queda en http://localhost:3000. Sin Docker Compose, el archivo `.env` no se lee: define las variables en la terminal.

| Comando | Carpeta | Para qué sirve |
|---|---|---|
| `npm run dev` | `backend` | API con recarga automática |
| `npm run typecheck` | `backend` | Revisión de tipos |
| `npm run build` / `npm start` | `backend` | Compila a `dist/` y ejecuta el JavaScript compilado (así corre la imagen Docker) |
| `npm run start:dev` | `backend` | Ejecuta el TypeScript directamente con `tsx` |
| `npm run migrate` | `backend` | Aplica las migraciones pendientes de la base |
| `npm run worker` | `backend` | Envío de correos en un proceso aparte (con `MAIL_WORKER=0` en la API) |
| `npm run lint` / `npm run lint:fix` | `backend` y `frontend` | ESLint (errores y avisos de tipado pendiente) |
| `npm run format` / `npm run format:check` | `backend` y `frontend` | Prettier (reglas en `.prettierrc.json`) |
| `npx ng serve` | `frontend` | Frontend con recarga (proxy `/api` al puerto 3000) |


### Base de datos y migraciones

El esquema se versiona en [`backend/migrations`](backend/migrations) (`001_esquema_inicial.sql`, `002_…`). Al arrancar, la API aplica en orden las migraciones pendientes y deja el registro en la tabla `schema_migrations`; un bloqueo evita que dos réplicas migren a la vez. Para cambiar el esquema **crea una migración nueva** (siguiente número): editar una ya aplicada hace fallar el arranque porque su contenido ya no coincide con el registrado. También puedes aplicarlas a mano con `npm run migrate`.

### Correos

La API guarda cada correo en la tabla `outbox` y un trabajador lo envía en segundo plano: toma los pendientes sin duplicar envíos aunque haya varios procesos, reintenta hasta 3 veces con espera creciente (30 s, 60 s) y, si la API se reinicia, los pendientes se envían igual. Por defecto corre dentro de la API. Para separarlo: `MAIL_WORKER=0` en la API y `docker compose --profile worker up -d` (o `npm run worker`).

## Pruebas

### Pruebas unitarias

Rápidas (menos de 1 segundo), sin base de datos ni navegador. Cubren la lógica pura: validadores, fechas de Lima, motor de asignación de especialistas, contraseñas, configuración y utilidades del frontend.

```powershell
cd backend; npm run test:unit
```

```powershell
cd frontend; npm run test:unit
```

### Pruebas de API y E2E

El servidor de QA usa `TEST_MODE=1` (reloj inyectable, buzón de pruebas y datos semilla) sobre la base `glamtime_test`.

### Preparación

```powershell
docker compose --profile test up -d --build
```

```powershell
cd tests; npm install; npx playwright install chromium webkit
```

El proyecto `e2e-edge` necesita además Microsoft Edge instalado. Para las pruebas de rendimiento instala [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/); para el reporte Allure, la [herramienta `allure`](https://allurereport.org/docs/v2/install/) (requiere Java).

### Ejecución

Desde la carpeta `tests`:

| Comando | Qué ejecuta |
|---|---|
| `npm run test:all` | API y E2E en todos los navegadores |
| `npm run test:api` | Solo API y reglas funcionales |
| `npx bddgen && npx playwright test --project="e2e-*"` | Solo E2E y responsivo (`bddgen` genera las pruebas desde los `.feature`) |
| `npm run test:e2e` | E2E solo en Chrome |

Rendimiento, desde la carpeta `k6`:

| Comando | Escenario | Umbral |
|---|---|---|
| `npm test` | Los tres escenarios | |
| `npm run test:booking` | Reserva con 5 usuarios virtuales | p95 < 2 s |
| `npm run test:availability` | Disponibilidad de un día lleno | p95 < 1 s |
| `npm run test:race` | Carrera por el último cupo | un solo bloqueo |

### Pruebas E2E con Gherkin y Page Object Model

Las pruebas de interfaz se escriben como escenarios en español (Cucumber/Gherkin) y se ejecutan con Playwright mediante [playwright-bdd](https://vitalets.github.io/playwright-bdd/):

```
tests/e2e/
├── features/   *.feature  escenarios en Gherkin (Dado / Cuando / Entonces); legibles por negocio
├── steps/      definición de cada paso; solo orquestan, sin selectores
└── pages/      Page Objects: un archivo por pantalla con sus localizadores y acciones
```

- Un **Page Object** encapsula una pantalla (`LoginPage`, `ReservarPage`, `AgendaPage`…): si cambia un `data-testid`, se corrige en un solo lugar. Las aserciones viven en los pasos.
- `npm run bdd` (o cualquier `npm run test…`) genera las pruebas desde los `.feature` en `tests/.features-gen/` (ignorado por git). El nombre del escenario conserva el ID del caso (`TC-044…`), que Allure usa para la prioridad.
- Para un caso nuevo: escribe el escenario en un `.feature`, reutiliza o agrega los pasos en `steps/` y, si hace falta, un método en el Page Object.
- La evidencia de Allure (captura final, request/response) sigue igual.

### Cobertura

| Nivel | Alcance |
|---|---|
| API (`tests/specs/*.api.spec.ts`) | Reglas de negocio, mensajes M-01 a M-18, concurrencia y reloj |
| E2E (`tests/e2e/features/*.feature`) | Escenarios Gherkin: acceso, reserva completa, aprobación, horario partido y diseño responsivo |
| Navegadores | Chrome, Edge, Safari de escritorio (WebKit), iPhone 14 y Pixel 7 (emulados) |
| Manual | Dispositivos reales y sesiones exploratorias |

Internet Explorer 11 está fuera del alcance.

## Reportes

Se generan en cada ejecución y no se suben a Git. Cada corrida reemplaza los resultados anteriores de Playwright y Allure.

### Playwright

```powershell
cd tests; npm run report:all
```

| Ejecución | Ver reporte | Carpeta |
|---|---|---|
| `npm run test:all` | `npm run report:all` | `tests/reports/playwright-all/` |
| `npm run test:api` | `npm run report:api` | `tests/reports/playwright-api/` |
| `npx playwright test` | `npm run report` | `tests/playwright-report/` |

### Allure

Después de `npm run test:all` o `npm run test:api`:

```powershell
cd tests; npm run allure
```

Genera `tests/reports/allure-report/` y lo abre en el navegador. Para reabrirlo sin regenerar: `npm run allure:open`.

Cada prueba lleva su evidencia en el paso **After Hooks**: las de API adjuntan `request-response.json` (solicitudes y respuestas, con contraseñas y tokens enmascarados) y las E2E adjuntan `captura-final.png`, la pantalla al terminar el último paso.

### k6

Cada escenario deja un HTML con fecha y una copia `<escenario>-latest.html` en `k6/reports/`, con usuarios virtuales, solicitudes por segundo, duración (promedio, p90, p95), errores y umbrales.

```powershell
cd k6; npm run test:open
```

Mientras un escenario corre, el tablero en vivo está en http://localhost:5665.

## Estructura del proyecto

```text
GlamTimeApp/
├── backend/            API en Express y TypeScript
│   ├── migrations/     migraciones SQL versionadas (NNN_nombre.sql)
│   └── src/            config, logger, reglas, motor de disponibilidad, avisos
│       └── modules/    auth, client y admin, cada uno por capas: *.routes (HTTP) → *.service (reglas) → *.repository (SQL)
├── frontend/           aplicación Angular
│   └── src/app/        core/ (modelos tipados, API, sesión) y features/ (auth, client, admin: una pantalla por archivo, carga diferida)
├── tests/              pruebas Playwright (specs/ API, e2e/ interfaz con Gherkin y Page Objects, support/)
├── k6/                 pruebas de rendimiento
├── docs/               requerimientos, historias, calidad y plan
├── docker/             inicialización de la base de pruebas
├── Dockerfile          imagen de la API con el frontend compilado
└── docker-compose.yml  orquestación de los servicios
```

## Documentación

| Documento | Contenido |
|---|---|
| [Índice y versiones](docs/README.md) | Todas las versiones de requerimientos e historias |
| [Requerimientos](docs/requerimientos/requerimiento-v1.4.md) | Requerimientos funcionales y no funcionales |
| [Historias de usuario](docs/historias/historias-de-usuario-v1.4.md) | Historias y reglas de negocio |
| [Criterios y casos](docs/calidad/criterios-y-casos.md) | Criterios de aceptación y casos de prueba ([CSV](docs/calidad/casos-de-prueba.csv)) |
| [Estrategia RBT](docs/calidad/estrategia-rbt.md) | Priorización basada en riesgos |
| [Pruebas exploratorias](docs/calidad/pruebas-exploratorias.md) | Sesiones SBTM |
| [Plan de construcción](docs/plan/plan-construccion.md) | Plan de desarrollo |

## Decisiones técnicas

- **Concurrencia:** las operaciones críticas corren en transacción con `pg_advisory_xact_lock`, que serializa entre réplicas. Dentro de cada proceso las peticiones `/api` se atienden de a una.
- **Esquema:** se crea al arrancar (`CREATE TABLE IF NOT EXISTS`); no hay migraciones versionadas.
- **Zona horaria:** America/Lima fija (UTC-5).
- **Sesiones:** expiran por inactividad a los 60 s (cliente) y 15 min (administración).
- **Disponibilidad:** el cálculo tiene un presupuesto de 1 segundo; el intervalo que lo excede no se ofrece.
- **Correo:** los envíos pasan por la tabla `outbox`, con 3 reintentos.

## Solución de problemas

| Problema | Solución |
|---|---|
| Docker no responde | `docker desktop restart` y espera a que el motor esté listo |
| Las pruebas no reflejan tus cambios | El contenedor de QA usa una imagen anterior: vuelve a ejecutar `docker compose --profile test up -d --build` |
| No llegan los correos | Revisa Mailpit (http://localhost:8026) y las variables `SMTP_*` de tu `.env` |
| `localhost` rechaza el reporte Allure | Usa la dirección que muestra la terminal |
| Puerto ocupado | Cierra el proceso que usa 3000, 3100, 5433 u 8026 |

## Contribuir

1. Crea una rama desde `main`: `git checkout -b feature/mi-cambio`.
2. Haz commits pequeños y descriptivos.
3. Ejecuta `npm run typecheck` en `backend` y `npm run test:all` en `tests`.
4. Abre un *Pull Request* explicando el cambio y cómo se probó.

## Seguridad

- Nunca subas el archivo `.env` ni claves de API. Si una clave se expone, revócala y genera otra.
- No uses `TEST_MODE` en producción: habilita los endpoints `/api/test/*`.
- Cambia `POSTGRES_PASSWORD` y desactiva los datos demo fuera de desarrollo.

## Licencia

Este repositorio aún no define una licencia, por lo que se reservan todos los derechos del autor, [@sergiogodoyp](https://github.com/sergiogodoyp).
