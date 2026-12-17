# Plan de construcción de GlamTime (revisión 2: Angular, Playwright y k6)

**Base:** `docs/requerimientos/requerimiento-v1.4.md`, `docs/historias/historias-de-usuario-v1.4.md`, `docs/calidad/criterios-y-casos.md` (216 casos), `docs/calidad/estrategia-rbt.md` y `docs/calidad/pruebas-exploratorias.md`.  
**Fecha:** 9 de diciembre de 2026

**Cambios respecto a la primera versión:** el front pasa de React a **Angular**; las pruebas automatizadas funcionales y de API usan **Playwright**; el rendimiento usa **k6**. Esto obligó a replantear el tema de IE11 (sección 1) y a añadir una estrategia de automatización (sección 4).

## 1. Decisiones que faltan y un conflicto nuevo

El requerimiento v1.4 no define backend, equipo ni fechas. Lo técnico que no pediste explícitamente sigue siendo una **propuesta `[SUPUESTO]`**.

**Conflicto con RNF-02 (IE11):** ni Angular actual ni Playwright soportan IE11. Playwright automatiza Chromium (Chrome y Edge), Firefox y WebKit (motor de Safari). Por eso:
- Si IE11 es un requisito real, solo podría cubrirse con una versión antigua de Angular y con pruebas **manuales**, lo que contradice el stack que elegiste.
- Mi recomendación es que el PO confirme en P-21 que IE11 queda fuera, o que se acepte como prueba manual de humo sobre la versión que el requerimiento ya limita a Windows 10 LTSC. **Decisión del 15/12/2026: IE11 queda fuera del alcance** (RNF-02, P-21); el plan no lo incluye ni en la automatización ni en las pruebas manuales.

**Decisiones del PO que bloquean partes del plan:**

| Pendiente | Qué bloquea | Cuándo se necesita |
|---|---|---|
| P-21 (sistemas operativos e IE11) | Alcance de compatibilidad y versión de Angular | Antes del Sprint 0 |
| P-27, P-29 (límites y formatos) | Validaciones y mensajes | Antes del Sprint 1 |
| P-16 (texto gris sin duración mínima) y P-25 (límite de 1 s) | Pantalla y motor de disponibilidad | Antes del Sprint 3 |
| P-23 (bloquear o solo advertir al aprobar) | Aprobación (HU-013) | Antes del Sprint 4 |

## 2. Arquitectura

| Capa | Decisión | Motivo |
|---|---|---|
| Front | **Angular** (TypeScript), aplicación web responsive | Tu elección |
| Back | API REST, propuesta Node.js con TypeScript `[SUPUESTO]`; sirve también .NET | Playwright escribe pruebas de API en TypeScript contra cualquier backend |
| Base de datos | Relacional (PostgreSQL) con transacciones `[SUPUESTO]` | RN-18, bloqueos de cupo y tope de 2 h exigen consistencia |
| Tareas programadas | Proceso periódico cada minuto | HU-018, bloqueos de 10 min y modificaciones de HU-025 |
| Correo | Proveedor transaccional con 3 reintentos (RNF-06); en QA un buzón de pruebas local (por ejemplo Mailpit) `[SUPUESTO]` | HU-021 y verificación de avisos |
| Entornos | Desarrollo, QA y Staging con los datos de la Fase 2 | Casos con valores concretos |

**Piezas técnicas críticas, para construirlas primero:**
1. **Motor de disponibilidad (RN-18):** cálculo exacto de si hay una asignación factible de especialistas para el rango completo, con límite de 1 s. Módulo aislado con pruebas unitarias antes de la interfaz.
2. **Reserva atómica de cupos:** bloqueo, envío y aprobación en transacción (HYP-09, HYP-12, HYP-15).
3. **Reloj inyectable en el servidor:** todos los plazos (10 min, 30 min, 60 min, 2 h, 24 h, 48 h) se evalúan con la hora del servidor. En QA el reloj se puede fijar, avanzar y devolver a la normalidad mediante un recurso de pruebas protegido y deshabilitado en producción. Sin esto, los casos al segundo exacto no se pueden automatizar de forma estable.
4. **Datos semilla:** el entorno de QA se carga con los especialistas, servicios, clientes y horarios de la Fase 2, y se reinicia entre pruebas.
5. **Historial de cambios** desde el Sprint 1.

## 3. Hoja de ruta por sprint

Orden de la v1.4, verificado sin dependencias hacia adelante. Cada sprint se cierra cuando los casos de la Fase 2 de sus historias están automatizados o ejecutados según la sección 4.

| Sprint | Historias | Entregable | Riesgo (Fase 3) | Casos Fase 2 | Exploratoria (Fase 4) |
|---|---|---|---|---|---|
| **0. Cimientos** | — | Repositorios, CI, entornos, esquema base, auditoría, reloj inyectable, datos semilla, proyecto Playwright y proyecto k6 vacíos | — | — | — |
| **1. Acceso y avisos** | HU-021, 002, 022, 001, 003, 023 | Registro, login, sesiones de 60 s y 15 min, invitaciones, avisos | M8 (P2), M10 (P3) | 52 | Charter 06 |
| **2. Configuración** | HU-004, 006, 007, 005 | Servicios, horarios, bloqueos, especialistas y capacidad | M9 (P2) | 26 | — |
| **3. Reserva del cliente** | HU-008, 009, 010, 011 | Catálogo, disponibilidad con RN-18, bloqueo de 10 min, envío | M1, M2, M3 (P1), M11 (P4) | 56 | Charters 01, 02, 03 |
| **4. Gestión del administrador** | HU-012, 014, 013, 015, 016, 017, 018 | Agenda, rechazo, aprobación, reasignación, cancelación, asistencia, vencimientos | M4 (P1), M6 (P2) | 38 | Charter 04 |
| **5. Seguimiento y modificación** | HU-020, 024, 025, 019, 026 | Cancelación del cliente, modificación, mis reservas, perfil | M5 (P1), M7, M12 (P3) | 39 | Charter 05 |
| **6. Endurecimiento** | — | Carga con k6, compatibilidad, accesibilidad, regresión completa | M13 (P2) | 5 | Repaso de hallazgos abiertos |

Los casos suman 52 + 26 + 56 + 38 + 39 + 5 = 216. El motor de disponibilidad concentra el mayor riesgo (M1, 25 puntos), así que se construye como prototipo técnico dentro del Sprint 2, antes de la interfaz del Sprint 3.

## 4. Estrategia de automatización

### 4.1 Playwright (funcional y API)

Un solo proyecto en TypeScript con tres tipos de prueba:

| Tipo | Uso | Ejemplos de la Fase 2 |
|---|---|---|
| **API** (cliente de peticiones de Playwright) | Reglas de negocio, validaciones, permisos, plazos y concurrencia; son rápidas y estables | Formatos del Anexo B, tope de 2 h, cruce por nombre, 5 pendientes, 403 de roles, 60 días, aprobación a 30:00 y 30:01, doble envío, último cupo disputado |
| **E2E de interfaz** | Flujos completos y estados visuales | Registro y login, calendario con los 5 estados, selección de rangos, contador de 10 min, aprobación y modificación, mensajes M-01 a M-18 |
| **Concurrencia** | Peticiones paralelas con `Promise.all` sobre el mismo cupo | HYP-09, HYP-12, HYP-15 |

**Regla para clasificar cada caso:** lo que se puede verificar sin pantalla (validaciones, plazos, permisos, topes, cruces, carreras) va a API; la interfaz solo cubre flujos de punta a punta y la apariencia de estados y mensajes. Esto sigue la pirámide de pruebas y deja el E2E acotado. En el Sprint 0 se añade al CSV de la Fase 2 una columna `Automatización` (API, E2E, k6 o Manual) para asignar cada uno de los 216 casos.

**Soporte técnico:**
- **Proyectos de navegador:** Chromium (Chrome y Edge), WebKit (Safari de escritorio) y emulación de Safari iOS y Chrome Android. La emulación no reemplaza un dispositivo real: RNF-02 en móviles necesita además una pasada manual.
- **Tiempo:** el reloj del servidor se controla con el recurso de pruebas de la sección 2, y el del navegador con el reloj simulado de Playwright, para los casos de 59 s y 61 s, 60 s, 9:59 y 10:01.
- **Correo:** el buzón de pruebas se consulta desde la prueba para validar avisos, enlaces de 24 h, 48 h y 30 min, y reintentos.
- **Accesibilidad:** verificación con Playwright y una librería de accesibilidad para el criterio de que ningún estado se comunica solo con color; la revisión en escala de grises sigue siendo manual.
- **Aislamiento:** cada prueba define sus datos y reinicia la semilla, como exige la regla de independencia de la Fase 2.

### 4.2 k6 (rendimiento)

| Escenario | Qué mide | Criterio | Origen |
|---|---|---|---|
| Reserva completa con 5 usuarios virtuales | Concurrencia y tiempo de respuesta | p95 < 2 s (`http_req_duration`) y errores < 5 % (`http_req_failed`) como umbrales que hacen fallar la corrida | RNF-01, RNF-03, RNF-05 |
| Disponibilidad con día lleno de citas | Cálculo de RN-18 | Respuesta bajo 1 s, o el intervalo no se ofrece | P-25, HYP-04 |
| Último cupo con 5 usuarios a la vez | Que un solo cliente lo obtenga | Un solo bloqueo exitoso | HYP-09 |

Duración de 10 minutos y ventanas de medición según P-21 `[SUPUESTO]`. Se ejecuta en el Sprint 6 sobre Staging, y una versión corta en CI desde el Sprint 3 para detectar regresiones del motor de disponibilidad.

### 4.3 Qué sigue siendo manual
- Sesiones exploratorias de la Fase 4 (charters 01 a 06).
- Revisión en dispositivos reales de Safari iOS y Chrome Android.
- Revisión en escala de grises y zoom al 200 %.
- IE11, si el PO lo mantiene (sección 1).

### 4.4 Integración continua
- **En cada cambio:** pruebas unitarias y de API de las historias P1.
- **Cada noche:** suite E2E completa y escenario corto de k6.
- **Al cerrar cada sprint:** ejecución de todos los casos del sprint, de P1 a P4, y la sesión exploratoria correspondiente.
- **Hallazgo confirmado:** se convierte en un caso formal nuevo y se añade a la regresión.

## 5. Priorización del esfuerzo de pruebas

Se mantiene la Fase 3: P1 (98 casos, ≈41 h) y P2 (94 casos, ≈23,5 h) concentran el 92 % del esfuerzo; P3 (21 casos) y P4 (3 casos) quedan en happy path y smoke. Las horas de la Fase 3 corresponden a ejecución manual; con la automatización, el esfuerzo se desplaza a **escribir las pruebas durante cada sprint**, y la ejecución manual queda para las exploratorias y los dispositivos reales. No tengo base para estimar el costo de automatizar sin conocer al equipo, así que no invento una cifra.

## 6. Criterios de salida

Los de la Fase 3:
- **Go:** 0 defectos críticos o bloqueantes abiertos en P1; 100 % de los casos P1 ejecutados y aprobados; p95 < 2 s y errores < 5 % en k6; P-16, P-23 y P-25 confirmados.
- **No-Go:** cualquier fallo abierto en P1 (doble reserva, acceso a datos de otra cuenta, aprobación fuera de plazo) o tasa de fallo mayor al 10 % en P2.

## 7. Riesgos del proyecto

| Riesgo | Mitigación |
|---|---|
| IE11 es requisito pero Angular y Playwright no lo soportan | Resolver P-21 antes del Sprint 0 |
| Pruebas de tiempo inestables por depender del reloj real | Reloj inyectable en el servidor desde el Sprint 0 |
| Muchas pruebas E2E lentas y frágiles | Regla de la sección 4.1: lo que se puede probar por API no va por interfaz |
| Motor de disponibilidad supera 1 s | Prototipo y escenario de k6 desde el Sprint 2 |
| Condiciones de carrera en cupos | Transacciones y pruebas paralelas con Playwright y k6 |
| Emulación de móviles oculta defectos reales | Pasada manual en dispositivos reales en el Sprint 6 |
| Decisiones abiertas cambian reglas ya construidas | Resolver P-16, P-23 y P-25 antes de los sprints que dependen de ellas |

## 8. Qué necesito para afinar el plan

1. Equipo disponible y duración de cada sprint, para convertirlo en calendario.
2. Si IE11 queda fuera (P-21).
3. Tecnología del backend si tu organización ya la fija.
4. Si quieres que genere ya el esqueleto del proyecto Playwright y de los scripts de k6 con los casos P1 de la Fase 2.
