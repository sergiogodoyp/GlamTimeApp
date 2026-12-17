# Fase 3: Estrategia de Risk-Based Testing (RBT)

## 1. Contexto y restricciones

- **Sistema / Release:** GlamTime, app de reservas del centro de belleza (HU y requerimiento v1.4; 219 casos de la Fase 2: 216 base más 3 de rendimiento con k6, TC-PERF-01 a TC-PERF-03).
- **Restricción operativa:** no indicaste una ventana de horas. El cálculo es el esfuerzo completo estimado: 84.8 h.
- **Modelo:** R = I × P (1 a 25). P1 = 16–25, P2 = 10–15, P3 = 5–9, P4 = 1–4.
- **Estimación por caso `[SUPUESTO]`:** P1 25 min, P2 15 min, P3 10 min, P4 5 min; P3 suma una sesión exploratoria de 30 min por módulo; P4 queda en smoke visual; 20 % de reserva para reprueba y regresión.
- Impacto y probabilidad son mi propuesta inicial y conviene validarlos con el PO y el líder técnico.
- **Actualización del 15/12/2026:** P-16, P-23 y P-25 quedaron confirmadas por el PO; Internet Explorer salió del alcance (RNF-02, P-21); se sumaron TC-PERF-01 a TC-PERF-03 (TC-PERF-02 en M1, TC-PERF-03 en M2 y TC-PERF-01 en M13). Las puntuaciones de impacto y probabilidad no se modificaron.

## 2. Matriz de priorización RBT

| Orden | Módulo | Impacto (I) | Probabilidad (P) | Riesgo (I × P) | Nivel / Prioridad | Casos | Horas | Estrategia QA | Justificación |
|---|---|---:|---:|---:|---|---:|---:|---|---|
| 1 | M1 Disponibilidad y asignación de especialistas (HU-009, HU-005) | 5 | 5 | 25 | Crítico (P1) | 26 | 10.8 | Exhaustiva: E2E, BVA, negativas, concurrencia, seguridad básica y automatización obligatoria | Un error ofrece horarios imposibles o oculta horarios válidos (RN-18, cálculo exacto, 1 s). Es la regla más compleja; P-16, P-23 y P-25 ya están confirmadas. Incluye TC-PERF-02 (disponibilidad de un día lleno en menos de 1 s). |
| 2 | M2 Bloqueo temporal, tope de 2 h, cruce y concurrencia (HU-010) | 5 | 4 | 20 | Crítico (P1) | 23 | 9.6 | Exhaustiva: E2E, BVA, negativas, concurrencia, seguridad básica y automatización obligatoria | Doble reserva del último cupo (con TC-PERF-03 en k6), tope mal contado, cruce por nombre (RN-20). |
| 3 | M3 Envío de solicitud (HU-011) | 5 | 4 | 20 | Crítico (P1) | 13 | 5.4 | Exhaustiva: E2E, BVA, negativas, concurrencia, seguridad básica y automatización obligatoria | Reserva duplicada, anticipación y límite de 5 pendientes (P-27) mal validados en el servidor. |
| 4 | M4 Aprobación, rechazo y vencimiento (HU-013, HU-014, HU-018) | 5 | 4 | 20 | Crítico (P1) | 17 | 7.1 | Exhaustiva: E2E, BVA, negativas, concurrencia, seguridad básica y automatización obligatoria | Aprobar fuera de plazo o dejar sin especialista otra pendiente (M-18, P-23); barrido de vencimientos. |
| 5 | M5 Modificación de citas (HU-024, HU-025) | 4 | 5 | 20 | Crítico (P1) | 21 | 8.8 | Exhaustiva: E2E, BVA, negativas, concurrencia, seguridad básica y automatización obligatoria | Funcionalidad nueva, con dos citas retenidas, solape con la propia cita (P-22) y plazos distintos. |
| 6 | M8 Registro, acceso, sesiones e invitaciones (HU-001, HU-002, HU-003, HU-022, HU-023) | 5 | 3 | 15 | Alto (P2) | 49 | 12.2 | Flujos principales y alternativos clave + validación de APIs | Seguridad de acceso, tokens de un solo uso, bloqueo por intentos, sesión de 60 s y 15 min. |
| 7 | M6 Agenda, reasignación, cancelación admin y asistencia (HU-012, HU-015, HU-016, HU-017) | 4 | 3 | 12 | Alto (P2) | 21 | 5.2 | Flujos principales y alternativos clave + validación de APIs | Estados finales incorrectos y modificaciones pendientes huérfanas (P-30). |
| 8 | M9 Configuración: servicios, horarios, bloqueos (HU-004, HU-006, HU-007) | 4 | 3 | 12 | Alto (P2) | 19 | 4.8 | Flujos principales y alternativos clave + validación de APIs | Una configuración errónea afecta toda la disponibilidad; efectos sobre citas existentes (Requiere atención). |
| 9 | M13 Transversales (RNF y DoD) (DoD) | 4 | 3 | 12 | Alto (P2) | 6 | 1.5 | Flujos principales y alternativos clave + validación de APIs | Rendimiento p95 < 2 s (TC-PERF-01 en k6), navegadores soportados (IE11 fuera de alcance) y accesibilidad (P-21). |
| 10 | M7 Cancelación del cliente y Mis reservas (HU-020, HU-019) | 3 | 3 | 9 | Medio (P3) | 7 | 1.7 | Happy path + sesión exploratoria de 30 min | Cancelar fuera de plazo; ver reservas ajenas (IDOR). |
| 11 | M10 Notificaciones y avisos (HU-021) | 3 | 3 | 9 | Medio (P3) | 3 | 1.0 | Happy path + sesión exploratoria de 30 min | Avisos no enviados o a destinatarios incorrectos; reintentos de correo. |
| 12 | M12 Perfil del cliente (HU-026) | 3 | 3 | 9 | Medio (P3) | 11 | 2.3 | Happy path + sesión exploratoria de 30 min | Correo duplicado y cambio de nombre que afecta el cruce (P-19). |
| 13 | M11 Catálogo de servicios (HU-008) | 2 | 2 | 4 | Bajo (P4) | 3 | 0.2 | Smoke visual | Mostrar servicios inactivos; impacto bajo y lógica simple. |

**Motivo de las puntuaciones más sensibles:**
- **M1 (5 × 5):** impacto 5 porque ofrecer o negar horarios afecta el flujo core de ingresos; probabilidad 5 porque RN-18 es código nuevo, de alta complejidad algorítmica (P-16, P-23 y P-25 ya confirmadas por el PO el 15/12/2026).
- **M2, M3, M4 (5 × 4):** impacto 5 por doble reserva o aprobación fuera de plazo; probabilidad 4 por concurrencia y múltiples dependencias entre reglas.
- **M5 (4 × 5):** impacto 4 porque hay alternativa (cancelar y reservar de nuevo); probabilidad 5 por ser flujo completamente nuevo con dos citas retenidas.
- **M8 (5 × 3):** impacto 5 por seguridad de acceso y datos personales; probabilidad 3 por ser patrones conocidos.
- **M11 (2 × 2):** flujo secundario y lógica simple.

## 3. Distribución del esfuerzo y riesgo residual

| Nivel | Casos | Horas |
|---|---:|---:|
| P1 | 100 | 41.7 |
| P2 | 95 | 23.8 |
| P3 | 21 | 5.0 |
| P4 | 3 | 0.2 |
| Reserva 20 % | — | 14.1 |
| **Total** | **219** | **84.8** |

- **Cobertura P1 + P2:** 93 % del esfuerzo base. Supera el rango habitual de 65–80 % porque no hay ventana que recortar; con una restricción de horas, P3 y P4 se recortarían primero.
- **Riesgo residual asumido:** P4 (catálogo) solo con smoke visual; P3 con happy path y sesión exploratoria acotada; navegadores móviles por muestreo (IE11 fuera de alcance); carga solo con 5 usuarios y escenarios k6 cortos, sin evidencia a mayor escala; la prueba de 10 min de TC-213 y TC-214 sigue pendiente.
- **Riesgo residual por decisiones:** P-16, P-23 y P-25 fueron confirmadas por el PO el 15/12/2026 y ya no obligan a rehacer casos de M1 y M4. Siguen abiertos los demás supuestos de la sección 6.2 de la HU.

## 4. Criterios de salida (Go / No-Go)

- **GO:** 0 defectos críticos o bloqueantes abiertos en P1; 100 % de los casos P1 ejecutados y aprobados; umbrales de k6 cumplidos (TC-PERF-01 a TC-PERF-03: p95 de APIs < 2 s y errores < 5 % en el flujo de reserva, p95 < 1 s en disponibilidad y un solo bloqueo en la carrera por el último cupo); P-16, P-23 y P-25 confirmados por el PO (cumplido el 15/12/2026).
- **NO-GO:** cualquier fallo abierto en P1 (en especial doble reserva, acceso a datos de otra cuenta o aprobación fuera de plazo) o tasa de fallo > 10 % en P2.

## 5. Trazabilidad de hallazgos de la Fase 1

| Hallazgo | Módulo | Casos de la Fase 2 |
|---|---|---|
| Cupos fragmentados y cobertura de rango (RN-18) | M1, M4 | HU-009 CA-04; HU-013 CA-04, CA-07 |
| Carrera por el último cupo y bloqueo de 10 min | M2 | HU-010 CA-07, CA-09; TC-PERF-03 |
| Cálculo de disponibilidad > 1 s | M1 | HU-009 P-25; TC-PERF-02 |
| Solape con la propia cita en modificaciones | M5 | HU-024 CA-04, CA-12; HU-025 CA-02 |
| Límites de sesión y enlaces al segundo exacto | M8 | HU-002 CA-06, CA-08; HU-001 CA-07; HU-023 CA-01 |
| Cambio de correo duplicado | M12 | HU-026 CA-03 |

## 6. Mensaje ejecutivo para aprobación de stakeholders

> Para GlamTime se probará por riesgo 219 casos en ≈85 horas. Los módulos de disponibilidad, bloqueo, envío, aprobación y modificación de citas (P1) concentran el mayor riesgo y reciben ≈59 % del esfuerzo, con pruebas exhaustivas y automatización. Acceso, agenda, configuración y requisitos no funcionales (P2) se cubren en sus flujos principales. El catálogo queda en smoke visual y los módulos P3 en happy path con una sesión exploratoria. La salida a producción exige cero defectos críticos en P1 y los umbrales de rendimiento cumplidos. Las tres decisiones que estaban abiertas (P-16, P-23 y P-25) quedaron confirmadas por el PO el 15/12/2026 e Internet Explorer salió del alcance.
