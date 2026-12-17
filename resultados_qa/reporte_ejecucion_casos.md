# Reporte de ejecución de casos de prueba — GlamTime v1.4

## 1. Resumen ejecutivo

- **Fecha de ejecución:** 17 de diciembre de 2026, 2:28 p. m. (hora de Lima)
- **Entorno:** servidor de QA `http://localhost:3100` (`TEST_MODE=1`, base `glamtime_test`), Docker; Playwright (API + E2E en Chrome, Edge, WebKit, iPhone 14 y Pixel 7) y k6.
- **Total de casos del catálogo:** 219
- **PASSED:** 219 · **FAILED:** 0 · **BLOCKED (sin ejecución automatizada):** 0 · **SKIPPED:** 0
- **Éxito sobre los casos ejecutados:** 100 % (219/219) · **Cobertura de ejecución:** 100 % (219/219)
- **Pruebas automatizadas ejecutadas:** 266 (264 pasan, 0 fallan, 2 omitidas) en 243.6 s.
- **Dictamen: GO**

  - Todos los casos P1 fueron ejecutados y aprobados.
  - Decisiones del Product Owner confirmadas el 15/12/2026: P-16 (gris con "No alcanza la duración mínima"), P-23 (se bloquea la elección con advertencia y sugerencia) y P-25 (límite de 1 segundo). Internet Explorer queda fuera del alcance.

### Por prioridad RBT

| Nivel | Casos | PASSED | FAILED | BLOCKED | SKIPPED | % éxito s/ejecutados |
|---|---:|---:|---:|---:|---:|---:|
| P1 | 100 | 100 | 0 | 0 | 0 | 100 % |
| P2 | 95 | 95 | 0 | 0 | 0 | 100 % |
| P3 | 21 | 21 | 0 | 0 | 0 | 100 % |
| P4 | 3 | 3 | 0 | 0 | 0 | 100 % |

### Rendimiento (k6)

| Escenario | Umbral | Resultado | Estado |
|---|---|---|---|
| Reserva con 5 usuarios | p95 < 2 s y errores < 5 % | p95 = 50 ms, 0 % de errores | ✅ |
| Disponibilidad de día lleno | p95 < 1 s y errores < 5 % | p95 = 122 ms, 0 % de errores | ✅ |
| Carrera por el último cupo | un solo bloqueo vigente | un solo bloqueo (cumple) | ✅ |

Reportes: `k6/reports/*-latest.html` (`node run.cjs`).

## 2. Detalle por caso de prueba (orden RBT: P1 → P4)

| ID | Título | Prioridad | Estado | Resultado esperado | Resultado obtenido | Evidencia |
|---|---|---|---|---|---|---|
| TC-072 | Crear un especialista | P1 | ✅ PASSED | Se crea Activa. | api: PASSED (85 ms) | `evidencias/TC-072/` |
| TC-073 | Heredar la jornada del centro por defecto | P1 | ✅ PASSED | Su jornada equivale a 09:00–19:00. | api: PASSED (122 ms) | `evidencias/TC-073/` |
| TC-074 | Registrar una ausencia parcial | P1 | ✅ PASSED | Rosa no aporta capacidad entre 14:00 y 18:00. | api: PASSED (129 ms) | `evidencias/TC-074/` |
| TC-075 | Contar solo especialistas activos, en jornada y sin ausencia | P1 | ✅ PASSED | Capacidad = 1 (solo Ana). | api: PASSED (104 ms) | `evidencias/TC-075/` |
| TC-076 | No contar capacidad fuera del horario del centro | P1 | ✅ PASSED | No se ofrece (capacidad 0). | api: PASSED (109 ms) | `evidencias/TC-076/` |
| TC-077 | Listar reservas afectadas antes de desactivar | P1 | ✅ PASSED | El sistema lista la cita afectada antes de confirmar. | api: PASSED (103 ms) | `evidencias/TC-077/` |
| TC-078 | No cancelar las reservas afectadas | P1 | ✅ PASSED | La cita queda con "Requiere atención", sigue Confirmada y se avisa por correo. | api: PASSED (127 ms) | `evidencias/TC-078/` |
| TC-082 | Deshabilitar fechas pasadas, cerradas y bloqueadas | P1 | ✅ PASSED | Las tres fechas no se pueden seleccionar. | api: PASSED (176 ms) | `evidencias/TC-082/` |
| TC-083 | Permitir la fecha a 60 días y rechazar la de 61 | P1 | ✅ PASSED | La primera se permite; la segunda se rechaza con M-15. | api: PASSED (113 ms) | `evidencias/TC-083/` |
| TC-084 | Mostrar intervalos de 30 min dentro de los tramos | P1 | ✅ PASSED | Hay intervalos de 09:00 a 13:00 y de 15:00 a 19:00; ninguno entre 13:00 y 15:00. | api: PASSED (106 ms); e2e-chromium: PASSED (871 ms); e2e-edge: PASSED (1058 ms); e2e-webkit: PASSED (2367 ms); e2e-ios: PASSED (1349 ms); e2e-android: PASSED (916 ms) | `evidencias/TC-084/` |
| TC-085 | Seleccionar el intervalo exacto a 60 min | P1 | ✅ PASSED | Se puede seleccionar (Disponible). | api: PASSED (127 ms) | `evidencias/TC-085/` |
| TC-086 | No seleccionar un intervalo a 30 min | P1 | ✅ PASSED | Se muestra No disponible (gris) y no se puede seleccionar. | api: PASSED (122 ms) | `evidencias/TC-086/` |
| TC-087 | Mostrar Disponible con 2 de 3 especialistas ocupados | P1 | ✅ PASSED | Verde "Disponible". | api: PASSED (110 ms) | `evidencias/TC-087/` |
| TC-088 | Mostrar Reservado con 3 de 3 especialistas ocupados | P1 | ✅ PASSED | Rojo "Reservado", no seleccionable. | api: PASSED (126 ms) | `evidencias/TC-088/` |
| TC-089 | Mostrar Bloqueado temporalmente con 2 reservas y 1 bloqueo | P1 | ✅ PASSED | Amarillo "Bloqueado temporalmente", no seleccionable. | api: PASSED (116 ms) | `evidencias/TC-089/` |
| TC-090 | Mostrar Disponible con 1 reserva y 1 bloqueo | P1 | ✅ PASSED | Verde "Disponible". | api: PASSED (122 ms) | `evidencias/TC-090/` |
| TC-091 | No permitir un rango que ningún especialista cubre entero | P1 | ✅ PASSED | Cada intervalo se ve Disponible, pero el rango completo no se puede seleccionar y se explica con M-10. | api: PASSED (142 ms) | `evidencias/TC-091/` |
| TC-092 | Mostrar gris un cupo libre que no completa la duración mínima | P1 | ✅ PASSED | Gris con el texto "No alcanza la duración mínima" (M-08). | api: PASSED (127 ms) | `evidencias/TC-092/` |
| TC-093 | Gris cuando el tope de 2 h impide completar la mínima | P1 | ✅ PASSED | Los intervalos se muestran grises para Ana. | api: PASSED (120 ms) | `evidencias/TC-093/` |
| TC-094 | Gris cuando el cruce del mismo beneficiario impide completar | P1 | ✅ PASSED | Para Ana Pérez Ruiz el intervalo es gris; para Luisa Ramos es verde. | api: PASSED (108 ms) | `evidencias/TC-094/` |
| TC-095 | Respetar el especialista de una cita confirmada | P1 | ✅ PASSED | No es seleccionable: solo Rosa cubre hasta las 13:30 y está ocupada; no se mueve la cita confirmada a Ana. | api: PASSED (131 ms) | `evidencias/TC-095/` |
| TC-096 | Contar una cita con "Requiere atención" en la disponibilidad | P1 | ✅ PASSED | Rojo "Reservado": la cita sigue ocupando cupo. | api: PASSED (116 ms) | `evidencias/TC-096/` |
| TC-097 | Refrescar la disponibilidad en 30 s o menos | P1 | ✅ PASSED | El color cambia a no disponible a más tardar a los 30 s. | api: PASSED (131 ms) | `evidencias/TC-097/` |
| TC-098 | No exponer datos de otros clientes | P1 | ✅ PASSED | La respuesta no incluye nombres, correos ni celulares. | api: PASSED (105 ms) | `evidencias/TC-098/` |
| TC-099 | No ofrecer un intervalo si el cálculo excede 1 s | P1 | ✅ PASSED | El intervalo no se ofrece y el resto de la vista responde en menos de 2 s. | api: PASSED (107 ms) | `evidencias/TC-099/` |
| TC-100 | Crear un bloqueo de 10 min con contador | P1 | ✅ PASSED | Se bloquea 1 cupo y se muestra el contador regresivo desde 10:00. | api: PASSED (126 ms) | `evidencias/TC-100/` |
| TC-101 | Aceptar 4 intervalos consecutivos y rechazar el 5.º | P1 | ✅ PASSED | Los 4 se aceptan; el 5.º se rechaza por superar 2 horas. | api: PASSED (112 ms) | `evidencias/TC-101/` |
| TC-102 | Rechazar un intervalo no contiguo | P1 | ✅ PASSED | No se agrega; se muestra M-11. | api: PASSED (102 ms) | `evidencias/TC-102/` |
| TC-103 | No agregar un intervalo que deja el rango sin especialista | P1 | ✅ PASSED | No se agrega y se muestra M-10. | api: PASSED (147 ms) | `evidencias/TC-103/` |
| TC-104 | No reiniciar el contador al agregar intervalos | P1 | ✅ PASSED | El contador sigue en 06:00, no vuelve a 10:00. | api: PASSED (200 ms) | `evidencias/TC-104/` |
| TC-105 | Tope de 2 h acumulado por cuenta: 90 + 60 supera | P1 | ✅ PASSED | Se rechaza con M-12. | api: PASSED (100 ms) | `evidencias/TC-105/` |
| TC-106 | Tope de 2 h acumulado por cuenta: 90 + 30 es exacto | P1 | ✅ PASSED | Se acepta. | api: PASSED (112 ms) | `evidencias/TC-106/` |
| TC-107 | La cita Atendida suma al tope | P1 | ✅ PASSED | Se rechaza con M-12. | api: PASSED (98 ms) | `evidencias/TC-107/` |
| TC-108 | La cita No asistió no suma al tope | P1 | ✅ PASSED | Se acepta. | api: PASSED (103 ms) | `evidencias/TC-108/` |
| TC-109 | Rechazar el cruce del mismo beneficiario y permitir beneficiarios distintos | P1 | ✅ PASSED | Para Ana Pérez Ruiz se rechaza con M-13 y el detalle de la cita; para Luisa Ramos se permite. | api: PASSED (113 ms) | `evidencias/TC-109/` |
| TC-110 | Mantener un solo bloqueo por cuenta | P1 | ✅ PASSED | Se libera el bloqueo de 15:00 y queda solo el de 16:00. | api: PASSED (154 ms) | `evidencias/TC-110/` |
| TC-111 | Mantener el bloqueo a los 9 min 59 s | P1 | ✅ PASSED | El bloqueo sigue vigente. | api: PASSED (401 ms) | `evidencias/TC-111/` |
| TC-112 | Liberar el bloqueo a los 10 min y avisar por correo | P1 | ✅ PASSED | El cupo se libera, no hay reserva, llega un correo y la selección sigue en pantalla sin indicador adicional. | api: PASSED (422 ms) | `evidencias/TC-112/` |
| TC-113 | Un bloqueo consume solo un cupo | P1 | ✅ PASSED | El otro cliente ve 15:00 Disponible. | api: PASSED (120 ms) | `evidencias/TC-113/` |
| TC-114 | Dos clientes disputan el último cupo | P1 | ✅ PASSED | Solo uno obtiene el bloqueo; el otro ve M-05 y la vista se refresca. | api: PASSED (141 ms) | `evidencias/TC-114/` |
| TC-115 | Liberar el bloqueo al cerrar sesión | P1 | ✅ PASSED | El cupo está libre. | api: PASSED (133 ms) | `evidencias/TC-115/` |
| TC-116 | Liberar el bloqueo al expirar la sesión | P1 | ✅ PASSED | El bloqueo se libera con la sesión. | api: PASSED (140 ms) | `evidencias/TC-116/` |
| TC-117 | Definir el beneficiario antes de elegir intervalos | P1 | ✅ PASSED | El cruce se valida con el beneficiario elegido. | api: PASSED (113 ms) | `evidencias/TC-117/` |
| TC-118 | Rechazar una selección menor que la duración mínima | P1 | ✅ PASSED | Se muestra M-09 con n=60. | api: PASSED (107 ms) | `evidencias/TC-118/` |
| TC-119 | El correo sin verificar no bloquea intervalos | P1 | ✅ PASSED | No se crea bloqueo; aviso con reenvío del correo. | api: PASSED (126 ms) | `evidencias/TC-119/` |
| TC-120 | Comparar nombres sin mayúsculas, tildes ni espacios sobrantes | P1 | ✅ PASSED | El primero se trata como la misma persona (cruce); Muñoz y Munoz son personas distintas (la ñ se distingue). | api: PASSED (161 ms) | `evidencias/TC-120/` |
| TC-121 | Rechazar código de script en el nombre del beneficiario | P1 | ✅ PASSED | Se rechaza por formato; nunca se ejecuta en la agenda del administrador. | api: PASSED (89 ms) | `evidencias/TC-121/` |
| TC-122 | Enviar una solicitud válida | P1 | ✅ PASSED | Se crea la reserva Pendiente de aprobación con código único no predecible y se avisa a los administradores. | api: PASSED (131 ms) | `evidencias/TC-122/` |
| TC-123 | Exigir el nombre si el beneficiario es otra persona | P1 | ✅ PASSED | No se envía; el nombre es obligatorio. | api: PASSED (89 ms) | `evidencias/TC-123/` |
| TC-124 | Equivaler el titular escrito como tercero a "Yo" | P1 | ✅ PASSED | Se trata como "Yo" y se rechaza por cruce (M-13). | api: PASSED (98 ms) | `evidencias/TC-124/` |
| TC-125 | Revalidar en el servidor un servicio desactivado | P1 | ✅ PASSED | No se crea la reserva y se indica el motivo. | api: PASSED (110 ms) | `evidencias/TC-125/` |
| TC-126 | Rechazar el envío con el correo sin verificar | P1 | ✅ PASSED | El servidor rechaza la solicitud. | api: PASSED (100 ms) | `evidencias/TC-126/` |
| TC-127 | Aceptar con el bloqueo vencido si el cupo sigue libre | P1 | ✅ PASSED | La reserva se crea y el cupo se toma de forma atómica. | api: PASSED (434 ms) | `evidencias/TC-127/` |
| TC-128 | Rechazar con el bloqueo vencido si otro tomó el cupo | P1 | ✅ PASSED | No se crea la reserva y se indica el motivo. | api: PASSED (529 ms) | `evidencias/TC-128/` |
| TC-129 | No duplicar con un doble toque | P1 | ✅ PASSED | Existe una sola reserva; el reintento devuelve la misma. | api: PASSED (166 ms) | `evidencias/TC-129/` |
| TC-130 | Aclarar en la pantalla de éxito que no está confirmada | P1 | ✅ PASSED | Dice que la cita aún no está confirmada y que se puede aprobar hasta 30 min antes. | api: PASSED (120 ms) | `evidencias/TC-130/` |
| TC-131 | Rechazar por anticipación vencida con el bloqueo vigente | P1 | ✅ PASSED | Se rechaza con M-06 y se libera el bloqueo. | api: PASSED (298 ms) | `evidencias/TC-131/` |
| TC-132 | Aceptar el envío exacto a 60 min del inicio | P1 | ✅ PASSED | Se acepta. | api: PASSED (153 ms) | `evidencias/TC-132/` |
| TC-133 | Aceptar la 5.ª solicitud pendiente | P1 | ✅ PASSED | Se acepta. | api: PASSED (159 ms) | `evidencias/TC-133/` |
| TC-134 | Rechazar la 6.ª solicitud pendiente | P1 | ✅ PASSED | Se rechaza con M-14. | api: PASSED (155 ms) | `evidencias/TC-134/` |
| TC-141 | Solo rechazar solicitudes pendientes | P1 | ✅ PASSED | La acción no está disponible o el servidor la rechaza. | api: PASSED (126 ms) | `evidencias/TC-141/` |
| TC-142 | Exigir el motivo del rechazo | P1 | ✅ PASSED | No se rechaza; el motivo es obligatorio. | api: PASSED (147 ms) | `evidencias/TC-142/` |
| TC-143 | Rechazar con motivo, liberar el cupo y avisar | P1 | ✅ PASSED | Estado Rechazada; el cupo se libera; Ana recibe el motivo. | api: PASSED (209 ms) | `evidencias/TC-143/` |
| TC-144 | Aprobar a los 30 min exactos del inicio | P1 | ✅ PASSED | Se aprueba. | api: PASSED (160 ms) | `evidencias/TC-144/` |
| TC-145 | No aprobar a los 29 min 59 s del inicio | P1 | ✅ PASSED | No se aprueba. | api: PASSED (150 ms) | `evidencias/TC-145/` |
| TC-146 | Exigir elegir especialista | P1 | ✅ PASSED | No se aprueba. | api: PASSED (120 ms) | `evidencias/TC-146/` |
| TC-147 | Ofrecer solo especialistas elegibles | P1 | ✅ PASSED | Solo se ofrece Lucía. | api: PASSED (156 ms) | `evidencias/TC-147/` |
| TC-148 | Sugerir qué cita reasignar con cupos fragmentados | P1 | ✅ PASSED | Indica mover la cita de 10:30 de Rosa a Ana; tras reasignar, se aprueba con Rosa. | api: PASSED (212 ms) | `evidencias/TC-148/` |
| TC-149 | Confirmar y avisar al cliente | P1 | ✅ PASSED | Estado Confirmada y aviso al cliente por correo y en la app. | api: PASSED (176 ms) | `evidencias/TC-149/` |
| TC-150 | Rechazar la aprobación si el cliente canceló | P1 | ✅ PASSED | La aprobación se rechaza y se refresca la información. | api: PASSED (157 ms) | `evidencias/TC-150/` |
| TC-151 | Impedir un especialista que deja inviable otra pendiente | P1 | ✅ PASSED | Se muestra M-18 sugiriendo a Ana; la elección de Rosa se bloquea. | api: PASSED (271 ms) | `evidencias/TC-151/` |
| TC-152 | Dos administradores asignan al mismo especialista a la vez | P1 | ✅ PASSED | Solo una aprobación se confirma; la otra se rechaza. | api: PASSED (192 ms) | `evidencias/TC-152/` |
| TC-168 | Rechazar por sistema cuando faltan menos de 30 min | P1 | ✅ PASSED | Estado Rechazada con "No fue revisada a tiempo". | api: PASSED (167 ms) | `evidencias/TC-168/` |
| TC-169 | Seguir pendiente con exactamente 30 min | P1 | ✅ PASSED | Sigue Pendiente de aprobación. | api: PASSED (148 ms) | `evidencias/TC-169/` |
| TC-170 | Avisar y liberar el cupo al vencer | P1 | ✅ PASSED | Ana recibe el aviso y el cupo se libera. | api: PASSED (171 ms) | `evidencias/TC-170/` |
| TC-171 | Destacar pendientes que inician en menos de 2 h | P1 | ✅ PASSED | Se destaca. | api: PASSED (193 ms) | `evidencias/TC-171/` |
| TC-172 | Barrido de vencimientos como máximo cada minuto | P1 | ✅ PASSED | La solicitud ya está Rechazada. | api: PASSED (186 ms) | `evidencias/TC-172/` |
| TC-177 | Modificar a 2 h exactas del inicio | P1 | ✅ PASSED | Se permite. | api: PASSED (175 ms) | `evidencias/TC-177/` |
| TC-178 | No modificar a menos de 2 h del inicio | P1 | ✅ PASSED | La opción no está y el servidor rechaza. | api: PASSED (154 ms) | `evidencias/TC-178/` |
| TC-179 | Solo cambiar fecha y horario | P1 | ✅ PASSED | No es editable; se debe cancelar y crear otra. | api: PASSED (150 ms) | `evidencias/TC-179/` |
| TC-180 | Validar anticipación al seleccionar y al enviar | P1 | ✅ PASSED | Se rechaza por anticipación (M-06). | api: PASSED (224 ms) | `evidencias/TC-180/` |
| TC-181 | Permitir solapar el nuevo horario con la propia cita | P1 | ✅ PASSED | Se acepta: el cruce solo ignora la propia cita. | api: PASSED (155 ms) | `evidencias/TC-181/` |
| TC-182 | Rechazar el cruce con otra cita del mismo beneficiario | P1 | ✅ PASSED | Se rechaza con M-13. | api: PASSED (156 ms) | `evidencias/TC-182/` |
| TC-183 | Conservar la original de una cita Confirmada | P1 | ✅ PASSED | La cita sigue en 15:00 con Ana, con "Modificación pendiente"; ambos cupos retenidos. | api: PASSED (189 ms) | `evidencias/TC-183/` |
| TC-184 | Aplicar de inmediato en una cita Pendiente | P1 | ✅ PASSED | La cita queda Pendiente con 16:00. | api: PASSED (172 ms) | `evidencias/TC-184/` |
| TC-185 | Solo una modificación pendiente y poder retirarla | P1 | ✅ PASSED | No permite una segunda; al retirar, la original sigue vigente. | api: PASSED (182 ms) | `evidencias/TC-185/` |
| TC-186 | Aplicar el bloqueo de 10 min y permitir varias modificaciones | P1 | ✅ PASSED | Se bloquea 10 min el nuevo horario; no hay máximo. | api: PASSED (254 ms) | `evidencias/TC-186/` |
| TC-187 | Cancelar una cita con modificación pendiente | P1 | ✅ PASSED | Se cancela la modificación y se liberan ambos cupos. | api: PASSED (176 ms) | `evidencias/TC-187/` |
| TC-188 | Contar una sola vez la cita en intervalos solapados | P1 | ✅ PASSED | Se acepta: el intervalo 15:30 cuenta la cita una vez. | api: PASSED (169 ms) | `evidencias/TC-188/` |
| TC-189 | Mantener la duración si la cita ya es menor que la nueva mínima | P1 | ✅ PASSED | Se acepta con 60 min. | api: PASSED (160 ms) | `evidencias/TC-189/` |
| TC-190 | Avisar a los administradores y registrar el historial | P1 | ✅ PASSED | Todos los administradores activos reciben aviso en app y correo; el historial guarda horarios. | api: PASSED (164 ms) | `evidencias/TC-190/` |
| TC-191 | Aprobar la modificación con especialista libre | P1 | ✅ PASSED | La cita pasa a 17:00 con Lucía, sigue Confirmada, el cupo original se libera y se avisa a Ana. | api: PASSED (222 ms) | `evidencias/TC-191/` |
| TC-192 | Aprobar ignorando solo la propia cita | P1 | ✅ PASSED | Se aprueba: Ana no se considera ocupada por la propia cita. | api: PASSED (212 ms) | `evidencias/TC-192/` |
| TC-193 | Rechazar la aprobación si apareció un bloqueo | P1 | ✅ PASSED | La aprobación se rechaza y se refresca; la original sigue vigente. | api: PASSED (175 ms) | `evidencias/TC-193/` |
| TC-194 | Rechazar con motivo | P1 | ✅ PASSED | La cita sigue Confirmada en su horario; se libera el nuevo cupo; Ana recibe el motivo. | api: PASSED (182 ms) | `evidencias/TC-194/` |
| TC-195 | Vencer el plazo de revisión | P1 | ✅ PASSED | Se rechaza con "No fue revisada a tiempo" y la original sigue Confirmada. | api: PASSED (177 ms) | `evidencias/TC-195/` |
| TC-196 | Rechazar la aprobación si el cliente retiró la modificación | P1 | ✅ PASSED | La aprobación se rechaza y se refresca. | api: PASSED (168 ms) | `evidencias/TC-196/` |
| TC-197 | Registrar en el historial quién, cuándo y horarios | P1 | ✅ PASSED | Guarda quién, cuándo, horario anterior y nuevo. | api: PASSED (183 ms) | `evidencias/TC-197/` |
| TC-PERF-02 | Consultar la disponibilidad de un día lleno en menos de 1 s | P1 | ✅ PASSED | p95 de la consulta de disponibilidad menor a 1 s; tasa de error menor a 5 %. | k6: PASSED (0 ms) | `evidencias/TC-PERF-02/` |
| TC-PERF-03 | Cinco usuarios disputan el último cupo: solo un bloqueo tiene éxito | P1 | ✅ PASSED | Exactamente un bloqueo vigente; las respuestas son 201 o 409 y no hay errores del servidor (verificaciones al 100 %). | k6: PASSED (0 ms) | `evidencias/TC-PERF-03/` |
| TC-004 | Registrar el establecimiento y crear el Owner | P2 | ✅ PASSED | Se crean el establecimiento y la cuenta Owner; se envía el correo de verificación; se registran fecha, hora y versión del texto aceptado. | api: PASSED (146 ms) | `evidencias/TC-004/` |
| TC-005 | Rechazar contraseña de 7 caracteres | P2 | ✅ PASSED | No se registra; el error se muestra junto al campo. | api: PASSED (125 ms) | `evidencias/TC-005/` |
| TC-006 | Aceptar contraseña de 8 caracteres | P2 | ✅ PASSED | El registro continúa sin error de contraseña. | api: PASSED (145 ms) | `evidencias/TC-006/` |
| TC-007 | Rechazar un correo que ya tiene cuenta de cliente | P2 | ✅ PASSED | No se crea nada; se muestra el error de correo ya registrado. | api: PASSED (152 ms) | `evidencias/TC-007/` |
| TC-008 | Exigir la aceptación de términos | P2 | ✅ PASSED | No se registra; se indica que la aceptación es obligatoria. | api: PASSED (141 ms) | `evidencias/TC-008/` |
| TC-009 | Cerrar el registro del establecimiento una vez creado | P2 | ✅ PASSED | El registro ya no está disponible; no permite crear otro establecimiento. | api: PASSED (161 ms) | `evidencias/TC-009/` |
| TC-010 | Invitar a un administrador por correo | P2 | ✅ PASSED | Rosa recibe un enlace de un solo uso y crea su contraseña; su estado pasa de Invitado a Activo. | api: PASSED (128 ms) | `evidencias/TC-010/` |
| TC-011 | Usar el enlace de invitación a las 47 h 59 min | P2 | ✅ PASSED | El enlace es válido y permite crear la contraseña. | api: PASSED (148 ms) | `evidencias/TC-011/` |
| TC-012 | Rechazar el enlace de invitación a las 48 h 01 min | P2 | ✅ PASSED | El enlace está vencido; no permite crear la contraseña. | api: PASSED (134 ms) | `evidencias/TC-012/` |
| TC-013 | No invitar un correo que ya tiene cuenta de cliente | P2 | ✅ PASSED | Se rechaza la invitación y se indica que el correo ya tiene cuenta. | api: PASSED (93 ms) | `evidencias/TC-013/` |
| TC-014 | Revocar una invitación pendiente | P2 | ✅ PASSED | El enlace deja de funcionar. | api: PASSED (112 ms) | `evidencias/TC-014/` |
| TC-015 | Desactivar un administrador con sesión activa | P2 | ✅ PASSED | La sesión de Rosa se invalida; no puede iniciar sesión. | api: PASSED (127 ms) | `evidencias/TC-015/` |
| TC-016 | Impedir que el Owner se desactive a sí mismo | P2 | ✅ PASSED | La acción no está disponible o se rechaza. | api: PASSED (97 ms) | `evidencias/TC-016/` |
| TC-017 | Denegar a un administrador invitado la gestión de administradores | P2 | ✅ PASSED | Acceso denegado (HTTP 403). | api: PASSED (111 ms) | `evidencias/TC-017/` |
| TC-018 | El Owner opera las citas | P2 | ✅ PASSED | La solicitud pasa a Confirmada con Lucía. | api: PASSED (137 ms) | `evidencias/TC-018/` |
| TC-019 | Registrar un cliente en un solo paso | P2 | ✅ PASSED | Cuenta creada con rol Cliente; sesión iniciada; correo de verificación enviado; consentimiento registrado. | api: PASSED (105 ms) | `evidencias/TC-019/` |
| TC-020 | Rechazar un correo con formato inválido | P2 | ✅ PASSED | Error junto al campo; no se crea la cuenta. | api: PASSED (303 ms) | `evidencias/TC-020/` |
| TC-021 | Rechazar celulares inválidos | P2 | ✅ PASSED | Cada uno se rechaza con error junto al campo. | api: PASSED (87 ms) | `evidencias/TC-021/` |
| TC-022 | Aceptar celular con prefijo +51 | P2 | ✅ PASSED | Se acepta. | api: PASSED (79 ms) | `evidencias/TC-022/` |
| TC-023 | Rechazar contraseña de 7 caracteres | P2 | ✅ PASSED | Se rechaza con error junto al campo. | api: PASSED (72 ms) | `evidencias/TC-023/` |
| TC-024 | Aceptar contraseñas de 8 y 64 caracteres | P2 | ✅ PASSED | Ambas se aceptan. | api: PASSED (88 ms) | `evidencias/TC-024/` |
| TC-025 | Rechazar contraseña de 65 caracteres | P2 | ✅ PASSED | Se rechaza con error junto al campo. | api: PASSED (74 ms) | `evidencias/TC-025/` |
| TC-026 | Aceptar apóstrofe y rechazar emoji en el nombre | P2 | ✅ PASSED | El primero se acepta; el segundo se rechaza. | api: PASSED (87 ms) | `evidencias/TC-026/` |
| TC-027 | No crear la cuenta con un correo ya registrado | P2 | ✅ PASSED | No se crea la cuenta; se informa que el correo ya está registrado y se ofrece iniciar sesión o recuperar la contraseña. | api: PASSED (79 ms) | `evidencias/TC-027/` |
| TC-028 | No crear la cuenta con el correo de un administrador | P2 | ✅ PASSED | No se crea la cuenta (`RN-19`). | api: PASSED (74 ms) | `evidencias/TC-028/` |
| TC-029 | Ignorar el rol manipulado en el registro público | P2 | ✅ PASSED | La cuenta se crea con rol Cliente. | api: PASSED (90 ms) | `evidencias/TC-029/` |
| TC-030 | Impedir seleccionar intervalos con el correo sin verificar | P2 | ✅ PASSED | Puede consultar; no puede seleccionar; ve un aviso con reenvío de verificación. | api: PASSED (113 ms) | `evidencias/TC-030/` |
| TC-031 | Verificar el correo a las 23 h 59 min | P2 | ✅ PASSED | El correo queda verificado. | api: PASSED (111 ms) | `evidencias/TC-031/` |
| TC-032 | Rechazar el enlace de verificación a las 24 h 01 min | P2 | ✅ PASSED | El enlace está vencido; se ofrece reenviarlo. | api: PASSED (107 ms) | `evidencias/TC-032/` |
| TC-033 | Exigir la aceptación de términos y datos personales | P2 | ✅ PASSED | No se registra. | api: PASSED (81 ms) | `evidencias/TC-033/` |
| TC-034 | Iniciar sesión como cliente y como administrador | P2 | ✅ PASSED | Cada una llega a la pantalla de inicio de su rol. | api: PASSED (88 ms) | `evidencias/TC-034/` |
| TC-035 | Mostrar el mismo mensaje con correo inexistente y contraseña errónea | P2 | ✅ PASSED | Ambos muestran "Correo o contraseña incorrectos." (M-01). | api: PASSED (89 ms) | `evidencias/TC-035/` |
| TC-036 | Permitir el 5.º intento tras 4 fallos | P2 | ✅ PASSED | El acceso se concede. | api: PASSED (114 ms) | `evidencias/TC-036/` |
| TC-037 | Bloquear 15 minutos tras 5 fallos | P2 | ✅ PASSED | Tras el 5.º fallo aparece M-02; a 14:59 sigue bloqueada; a 15:01 puede entrar. | api: PASSED (140 ms) | `evidencias/TC-037/` |
| TC-038 | Denegar a un cliente el acceso a funciones de administrador | P2 | ✅ PASSED | Acceso denegado (HTTP 403). | api: PASSED (91 ms) | `evidencias/TC-038/` |
| TC-039 | Invalidar el token al cerrar sesión | P2 | ✅ PASSED | La petición se rechaza (HTTP 401). | api: PASSED (94 ms) | `evidencias/TC-039/` |
| TC-040 | Mantener la sesión del cliente a los 59 s de inactividad | P2 | ✅ PASSED | La sesión sigue vigente. | api: PASSED (112 ms) | `evidencias/TC-040/` |
| TC-041 | Cerrar la sesión del cliente a los 61 s de inactividad | P2 | ✅ PASSED | La sesión se cierra, el token se invalida y aparece M-03. | api: PASSED (95 ms) | `evidencias/TC-041/` |
| TC-042 | El refresco de disponibilidad mantiene viva la sesión | P2 | ✅ PASSED | La sesión sigue vigente a los 5 min. | api: PASSED (268 ms) | `evidencias/TC-042/` |
| TC-043 | Cerrar la sesión del administrador a los 15 min | P2 | ✅ PASSED | A los 14 min sigue vigente; a los 16 min la sesión se cierra. | api: PASSED (141 ms) | `evidencias/TC-043/` |
| TC-044 | Conservar los datos del formulario al vencer la sesión | P2 | ✅ PASSED | El formulario conserva el dato escrito y se muestra un solo aviso (M-03). | e2e-chromium: PASSED (693 ms); e2e-edge: PASSED (747 ms); e2e-webkit: PASSED (1184 ms); e2e-ios: PASSED (1178 ms); e2e-android: PASSED (681 ms) | `evidencias/TC-044/` |
| TC-045 | Impedir el acceso a un administrador desactivado | P2 | ✅ PASSED | El acceso se rechaza. | api: PASSED (86 ms) | `evidencias/TC-045/` |
| TC-046 | Restablecer la contraseña con el enlace a los 29 min 59 s | P2 | ✅ PASSED | El cambio se acepta. | api: PASSED (109 ms) | `evidencias/TC-046/` |
| TC-047 | Rechazar el enlace a los 30 min 01 s | P2 | ✅ PASSED | El enlace está vencido. | api: PASSED (94 ms) | `evidencias/TC-047/` |
| TC-048 | No reutilizar el enlace de un solo uso | P2 | ✅ PASSED | Se rechaza. | api: PASSED (95 ms) | `evidencias/TC-048/` |
| TC-049 | Mostrar el mismo mensaje para un correo inexistente | P2 | ✅ PASSED | Se muestra el mismo mensaje M-04 que con un correo existente. | api: PASSED (83 ms) | `evidencias/TC-049/` |
| TC-050 | Cerrar las sesiones activas al cambiar la contraseña | P2 | ✅ PASSED | Ambas sesiones quedan cerradas. | api: PASSED (117 ms) | `evidencias/TC-050/` |
| TC-051 | Rechazar una nueva contraseña de 7 caracteres | P2 | ✅ PASSED | Se rechaza. | api: PASSED (86 ms) | `evidencias/TC-051/` |
| TC-052 | Negar la recuperación a un administrador | P2 | ✅ PASSED | No se envía enlace; la opción no aplica a administradores (`D-11`). | api: PASSED (87 ms) | `evidencias/TC-052/` |
| TC-053 | Crear el servicio Tinte con duración mínima de 60 min | P2 | ✅ PASSED | El servicio queda Activo con 60 min. | api: PASSED (85 ms) | `evidencias/TC-053/` |
| TC-054 | Aceptar duraciones mínimas de 30 y 120 min | P2 | ✅ PASSED | Ambos se aceptan. | api: PASSED (91 ms) | `evidencias/TC-054/` |
| TC-055 | Rechazar duraciones de 150 y 45 min | P2 | ✅ PASSED | Ambos se rechazan. | api: PASSED (88 ms) | `evidencias/TC-055/` |
| TC-056 | Rechazar un nombre de servicio repetido | P2 | ✅ PASSED | Se rechaza por nombre duplicado. | api: PASSED (86 ms) | `evidencias/TC-056/` |
| TC-057 | Desactivar en vez de eliminar un servicio con reservas | P2 | ✅ PASSED | No se elimina; se desactiva y la reserva existente no cambia. | api: PASSED (105 ms) | `evidencias/TC-057/` |
| TC-058 | No admitir reservas nuevas de un servicio inactivo | P2 | ✅ PASSED | No aparece y el servidor rechaza una reserva nueva. | api: PASSED (102 ms) | `evidencias/TC-058/` |
| TC-059 | Cambiar la duración mínima sin tocar reservas existentes | P2 | ✅ PASSED | La reserva existente conserva 60 min. | api: PASSED (102 ms) | `evidencias/TC-059/` |
| TC-060 | Configurar horario partido de lunes a sábado | P2 | ✅ PASSED | Se guarda; solo se ofrecen horarios dentro de los tramos. | api: PASSED (106 ms) | `evidencias/TC-060/` |
| TC-061 | Rechazar tramos superpuestos o invertidos | P2 | ✅ PASSED | Los tres casos se rechazan. | api: PASSED (92 ms) | `evidencias/TC-061/` |
| TC-062 | Aceptar cierre a las 24:00 y rechazar horas fuera de la rejilla | P2 | ✅ PASSED | 24:00 se acepta; 24:30 y 09:15 se rechazan. | api: PASSED (94 ms) | `evidencias/TC-062/` |
| TC-063 | Marcar "Requiere atención" al acortar el horario | P2 | ✅ PASSED | Se lista la cita afectada; queda con "Requiere atención", no se cancela y se avisa por correo al administrador y al cliente. | api: PASSED (145 ms) | `evidencias/TC-063/` |
| TC-064 | No ofrecer horarios en un día cerrado | P2 | ✅ PASSED | La fecha aparece deshabilitada. | api: PASSED (159 ms) | `evidencias/TC-064/` |
| TC-065 | Definir un horario especial que prevalece | P2 | ✅ PASSED | El 24/12/2026 solo se ofrece 09:00–13:00. | api: PASSED (106 ms) | `evidencias/TC-065/` |
| TC-066 | Bloquear un rango de fechas | P2 | ✅ PASSED | Ambas fechas aparecen deshabilitadas para el cliente. | api: PASSED (156 ms) | `evidencias/TC-066/` |
| TC-067 | Bloquear un rango de horas de un día | P2 | ✅ PASSED | Esas horas no se ofrecen. | api: PASSED (100 ms) | `evidencias/TC-067/` |
| TC-068 | Rechazar en el servidor una reserva en horas bloqueadas | P2 | ✅ PASSED | El servidor rechaza la reserva. | api: PASSED (101 ms) | `evidencias/TC-068/` |
| TC-069 | Advertir y regir el último cambio ante horario especial y bloqueo | P2 | ✅ PASSED | El sistema advierte el conflicto antes de guardar y rige el último cambio registrado. | api: PASSED (255 ms) | `evidencias/TC-069/` |
| TC-070 | Quitar un bloqueo y volver al horario semanal | P2 | ✅ PASSED | La fecha vuelve al horario semanal. | api: PASSED (160 ms) | `evidencias/TC-070/` |
| TC-071 | Marcar "Requiere atención" con reservas afectadas por un bloqueo | P2 | ✅ PASSED | La cita queda con "Requiere atención", no se cancela y se avisa por correo. | api: PASSED (119 ms) | `evidencias/TC-071/` |
| TC-135 | Ver la agenda por día con cupos libres | P2 | ✅ PASSED | Muestra intervalos de 30 min con reservas, especialista y cupos libres. | api: PASSED (134 ms) | `evidencias/TC-135/` |
| TC-136 | Filtrar por estado y buscar por código | P2 | ✅ PASSED | Solo se listan las pendientes; la búsqueda devuelve la cita. | api: PASSED (170 ms) | `evidencias/TC-136/` |
| TC-137 | Ordenar pendientes por cita más próxima con su límite | P2 | ✅ PASSED | Orden 09:30, 11:00, 15:00; cada una muestra su límite de revisión. | api: PASSED (152 ms) | `evidencias/TC-137/` |
| TC-138 | Ver el detalle completo de una cita | P2 | ✅ PASSED | Muestra código, cliente, celular, beneficiario, servicio, fecha, rango, estado, especialista, indicador e historial. | api: PASSED (151 ms) | `evidencias/TC-138/` |
| TC-139 | Una cita con "Requiere atención" admite todas las acciones | P2 | ✅ PASSED | Las acciones están disponibles y el indicador no las bloquea. | api: PASSED (187 ms) | `evidencias/TC-139/` |
| TC-140 | Destacar las citas con modificación pendiente | P2 | ✅ PASSED | Se destaca y muestra el horario vigente y el solicitado. | api: PASSED (150 ms) | `evidencias/TC-140/` |
| TC-153 | Reasignar a un especialista libre | P2 | ✅ PASSED | La fecha, hora y estado no cambian; el historial guarda anterior y nuevo. | api: PASSED (162 ms) | `evidencias/TC-153/` |
| TC-154 | No reasignar a un especialista ocupado | P2 | ✅ PASSED | No se ofrece o se rechaza. | api: PASSED (149 ms) | `evidencias/TC-154/` |
| TC-155 | Quitar "Requiere atención" al resolver el conflicto | P2 | ✅ PASSED | El indicador desaparece. | api: PASSED (195 ms) | `evidencias/TC-155/` |
| TC-156 | Avisar al cliente del nuevo especialista | P2 | ✅ PASSED | Correo y aviso en la app con el nuevo especialista. | api: PASSED (162 ms) | `evidencias/TC-156/` |
| TC-157 | Mantener la modificación al reasignar | P2 | ✅ PASSED | La modificación pendiente sigue vigente. | api: PASSED (188 ms) | `evidencias/TC-157/` |
| TC-158 | Cancelar una cita confirmada con motivo | P2 | ✅ PASSED | Estado Cancelada por el centro; cupo libre; Ana recibe aviso con el motivo. | api: PASSED (210 ms) | `evidencias/TC-158/` |
| TC-159 | Exigir motivo y confirmación | P2 | ✅ PASSED | No se cancela. | api: PASSED (162 ms) | `evidencias/TC-159/` |
| TC-160 | Cancelar también la modificación pendiente | P2 | ✅ PASSED | Se cancela la modificación, se liberan ambos cupos y se avisa a Ana. | api: PASSED (214 ms) | `evidencias/TC-160/` |
| TC-161 | Solo registrar asistencia en citas confirmadas | P2 | ✅ PASSED | No se permite. | api: PASSED (134 ms) | `evidencias/TC-161/` |
| TC-162 | No marcar antes de la hora de inicio | P2 | ✅ PASSED | No se permite. | api: PASSED (147 ms) | `evidencias/TC-162/` |
| TC-163 | Marcar a la hora de inicio | P2 | ✅ PASSED | Estado Atendida. | api: PASSED (149 ms) | `evidencias/TC-163/` |
| TC-164 | No cambiar un estado final | P2 | ✅ PASSED | No se permite. | api: PASSED (158 ms) | `evidencias/TC-164/` |
| TC-165 | Registrar quién y cuándo marcó | P2 | ✅ PASSED | El historial guarda a Marta, fecha y hora. | api: PASSED (154 ms) | `evidencias/TC-165/` |
| TC-166 | No cerrar automáticamente una cita pasada | P2 | ✅ PASSED | Sigue Confirmada y cuenta para el tope de 2 h. | api: PASSED (170 ms) | `evidencias/TC-166/` |
| TC-167 | Cancelar la modificación al registrar asistencia | P2 | ✅ PASSED | La modificación se cancela y se libera su cupo. | api: PASSED (203 ms) | `evidencias/TC-167/` |
| TC-212 | Flujo de reserva en navegadores soportados | P2 | ✅ PASSED | El flujo completo funciona igual en los cinco. | e2e-chromium: PASSED (1111 ms); e2e-edge: PASSED (1594 ms); e2e-webkit: PASSED (2860 ms); e2e-ios: PASSED (1790 ms); e2e-android: PASSED (1270 ms) | `evidencias/TC-212/` |
| TC-213 | Percentil 95 menor a 2 s con 5 usuarios | P2 | ✅ PASSED | El percentil 95 de las llamadas a APIs es menor a 2 s. | k6: PASSED (0 ms) | `evidencias/TC-213/` |
| TC-214 | Tasa de error menor a 5 % | P2 | ✅ PASSED | La tasa de error es menor a 5 %. | k6: PASSED (0 ms) | `evidencias/TC-214/` |
| TC-215 | Ningún estado se comunica solo con color | P2 | ✅ PASSED | Cada estado lleva texto o ícono. | e2e-chromium: PASSED (409 ms); e2e-edge: PASSED (429 ms); e2e-webkit: PASSED (725 ms); e2e-ios: PASSED (647 ms); e2e-android: PASSED (373 ms) | `evidencias/TC-215/` |
| TC-216 | Registrar cada cambio de estado | P2 | ✅ PASSED | Guarda quién, cuándo, estado anterior y nuevo, y motivo si aplica. | api: PASSED (194 ms) | `evidencias/TC-216/` |
| TC-PERF-01 | Flujo completo de reserva con 5 usuarios: p95 menor a 2 s y errores menores a 5 % | P2 | ✅ PASSED | p95 de las llamadas menor a 2 s; tasa de error menor a 5 %; más del 95 % de las verificaciones correctas. | k6: PASSED (0 ms) | `evidencias/TC-PERF-01/` |
| TC-001 | Avisar a todos los administradores activos por una nueva solicitud | P3 | ✅ PASSED | Marta y Rosa reciben aviso en la app y correo; Pedro no recibe nada. | api: PASSED (435 ms) | `evidencias/TC-001/` |
| TC-002 | Reintentar el correo 3 veces sin revertir el estado | P3 | ✅ PASSED | La reserva queda Pendiente de aprobación; se registran 3 reintentos y luego el error de envío; el estado no se revierte. | api: PASSED (147 ms) | `evidencias/TC-002/` |
| TC-003 | Mostrar y marcar avisos no leídos | P3 | ✅ PASSED | Antes: contador 3; después de marcar: contador 2. | api: PASSED (146 ms) | `evidencias/TC-003/` |
| TC-173 | Cancelar una cita confirmada | P3 | ✅ PASSED | Estado Cancelada; cupo liberado; los administradores reciben aviso en la app. | api: PASSED (229 ms) | `evidencias/TC-173/` |
| TC-174 | Permitir cancelar 1 s antes del inicio | P3 | ✅ PASSED | Se cancela. | api: PASSED (176 ms) | `evidencias/TC-174/` |
| TC-175 | No permitir cancelar desde la hora de inicio | P3 | ✅ PASSED | La opción no está y el servidor rechaza. | api: PASSED (170 ms) | `evidencias/TC-175/` |
| TC-176 | No reactivar una cita cancelada | P3 | ✅ PASSED | No existe; se debe crear una nueva solicitud. | api: PASSED (179 ms) | `evidencias/TC-176/` |
| TC-198 | Separar próximas e historial con sus datos | P3 | ✅ PASSED | Próximas e historial separados; cada cita muestra código, servicio, beneficiario, fecha, rango y estado (incluido No asistió). | api: PASSED (161 ms) | `evidencias/TC-198/` |
| TC-199 | Mostrar motivo, especialista, aviso y modificación en el detalle | P3 | ✅ PASSED | Muestra especialista, aviso "Requiere atención" y la modificación con su horario solicitado. | api: PASSED (175 ms) | `evidencias/TC-199/` |
| TC-200 | No ver reservas de otra cuenta | P3 | ✅ PASSED | Responde 403 o 404; no se muestran datos de Luis. | api: PASSED (144 ms) | `evidencias/TC-200/` |
| TC-201 | Editar nombre, correo y celular | P3 | ✅ PASSED | Se guardan nombre y celular; el correo queda pendiente de verificación. | api: PASSED (138 ms) | `evidencias/TC-201/` |
| TC-202 | Rechazar un celular inválido | P3 | ✅ PASSED | Error junto al campo. | api: PASSED (130 ms) | `evidencias/TC-202/` |
| TC-203 | Rechazar un correo de otra cuenta | P3 | ✅ PASSED | Se rechaza con M-16. | api: PASSED (122 ms) | `evidencias/TC-203/` |
| TC-204 | Rechazar un correo con invitación pendiente | P3 | ✅ PASSED | Se rechaza. | api: PASSED (140 ms) | `evidencias/TC-204/` |
| TC-205 | Rechazar al verificar si otra cuenta lo tomó | P3 | ✅ PASSED | La verificación se rechaza. | api: PASSED (155 ms) | `evidencias/TC-205/` |
| TC-206 | Pedir la contraseña actual para cambiar el correo | P3 | ✅ PASSED | Con la incorrecta aparece M-17; con la correcta se envía la verificación. | api: PASSED (162 ms) | `evidencias/TC-206/` |
| TC-207 | Mantener el correo anterior hasta verificar y no avisarle | P3 | ✅ PASSED | El correo anterior sigue funcionando y no recibe aviso del cambio. | api: PASSED (207 ms) | `evidencias/TC-207/` |
| TC-208 | Avisar en la app y registrar el historial | P3 | ✅ PASSED | Aviso en la app y registro con quién, cuándo y valores anterior y nuevo. | api: PASSED (149 ms) | `evidencias/TC-208/` |
| TC-209 | Actualizar las citas "Yo" al cambiar el nombre | P3 | ✅ PASSED | Las citas "Yo" muestran el nombre nuevo; la de Luisa no cambia; el cruce de "Yo" sigue rechazándose (M-13). | api: PASSED (187 ms) | `evidencias/TC-209/` |
| TC-210 | No editar el perfil de otra cuenta | P3 | ✅ PASSED | Responde 403. | api: PASSED (137 ms) | `evidencias/TC-210/` |
| TC-211 | Solo una cuenta verifica el mismo correo nuevo | P3 | ✅ PASSED | Solo una verifica; la otra se rechaza. | api: PASSED (168 ms) | `evidencias/TC-211/` |
| TC-079 | Mostrar solo servicios activos con sus datos | P4 | ✅ PASSED | Se ven Corte y Tinte con nombre, descripción y duración mínima; Manicure no aparece. | api: PASSED (88 ms) | `evidencias/TC-079/` |
| TC-080 | Mostrar el estado vacío sin servicios activos | P4 | ✅ PASSED | Se muestra el mensaje de estado vacío. | api: PASSED (102 ms) | `evidencias/TC-080/` |
| TC-081 | Pasar a elegir la fecha al seleccionar un servicio | P4 | ✅ PASSED | Se muestra la selección de fecha. | e2e-chromium: PASSED (598 ms); e2e-edge: PASSED (658 ms); e2e-webkit: PASSED (1040 ms); e2e-ios: PASSED (866 ms); e2e-android: PASSED (597 ms) | `evidencias/TC-081/` |

## 3. Defectos encontrados

Ningún caso falló en esta ejecución (0 defectos).

## 4. Casos no ejecutados (BLOCKED)

0 casos no tienen prueba automatizada asociada; no se les asigna resultado. Requieren ejecución manual o guiada (por ejemplo dispositivos reales).

| ID | Título | Prioridad | Módulo |
|---|---|---|---|

## 5. Pruebas automatizadas adicionales (sin ID en el catálogo)

| Prueba | Proyecto | Estado | ms |
|---|---|---|---:|
| TC-014b reenviar invita con enlace nuevo y anula el anterior | api | PASSED | 135 |
| TC-018b aceptar la invitación crea la cuenta y la lista muestra Activo | api | PASSED | 112 |
| TC-078b la cita vuelve a la normalidad al reasignarla (indicador resuelto) | api | PASSED | 136 |
| TC-122b los códigos son únicos y no predecibles | api | PASSED | 130 |
| TC-DUR la duración se valida contra RN-18 también al enviar (revalidación) | api | PASSED | 155 |
| TC-176b un cliente no puede cancelar la cita de otro | api | PASSED | 147 |
| TC-195b vence 30 min antes del nuevo inicio si es lo primero | api | PASSED | 173 |
| TC-191b la advertencia de especialista inviable aplica también a modificaciones | api | PASSED | 173 |
| TC-211b los tres campos siguen siendo obligatorios | api | PASSED | 133 |
| DoD seguridad: contraseñas con hash y permisos validados en el backend | api | PASSED | 133 |
| DoD zona horaria: las fechas usan la hora del servidor (Lima) | api | PASSED | 197 |
| TC-E2E-01 Cliente inicia sesión y llega a reservar | e2e-chromium | PASSED | 685 |
| TC-E2E-01 Cliente inicia sesión y llega a reservar | e2e-edge | PASSED | 1827 |
| TC-E2E-01 Cliente inicia sesión y llega a reservar | e2e-webkit | PASSED | 1054 |
| TC-E2E-01 Cliente inicia sesión y llega a reservar | e2e-ios | PASSED | 870 |
| TC-E2E-01 Cliente inicia sesión y llega a reservar | e2e-android | PASSED | 671 |
| TC-E2E-02 Reserva completa: elegir servicio, horario con cuenta regresiva y enviar | e2e-chromium | PASSED | 1337 |
| TC-E2E-02 Reserva completa: elegir servicio, horario con cuenta regresiva y enviar | e2e-edge | PASSED | 1620 |
| TC-E2E-02 Reserva completa: elegir servicio, horario con cuenta regresiva y enviar | e2e-webkit | PASSED | 2003 |
| TC-E2E-02 Reserva completa: elegir servicio, horario con cuenta regresiva y enviar | e2e-ios | PASSED | 1783 |
| TC-E2E-02 Reserva completa: elegir servicio, horario con cuenta regresiva y enviar | e2e-android | PASSED | 1190 |
| TC-E2E-03 Admin ve la solicitud pendiente y la aprueba | e2e-chromium | PASSED | 1248 |
| TC-E2E-03 Admin ve la solicitud pendiente y la aprueba | e2e-edge | PASSED | 1477 |
| TC-E2E-03 Admin ve la solicitud pendiente y la aprueba | e2e-webkit | PASSED | 1613 |
| TC-E2E-03 Admin ve la solicitud pendiente y la aprueba | e2e-ios | PASSED | 1507 |
| TC-E2E-03 Admin ve la solicitud pendiente y la aprueba | e2e-android | PASSED | 1826 |
| RESP-01 Diseño responsivo: sin desbordes horizontales en celular, tablet y escritorio | e2e-chromium | PASSED | 44148 |
| RESP-01 Diseño responsivo: sin desbordes horizontales en celular, tablet y escritorio | e2e-edge | PASSED | 49003 |
| RESP-01 Diseño responsivo: sin desbordes horizontales en celular, tablet y escritorio | e2e-webkit | PASSED | 61580 |
| RESP-01 Diseño responsivo: sin desbordes horizontales en celular, tablet y escritorio | e2e-ios | SKIPPED | 280 |
| RESP-01 Diseño responsivo: sin desbordes horizontales en celular, tablet y escritorio | e2e-android | SKIPPED | 148 |

## 6. Notas de integridad

- Los estados salen del reporte real de Playwright (`tests/reports/playwright-all/results.json`); ningún caso se marcó PASSED sin una prueba ejecutada.
- Un caso cubierto por varios proyectos (API y E2E) es PASSED solo si ninguna ejecución falló.
- Las evidencias por caso incluyen datos de la ejecución y los endpoints verificados leídos del código de la prueba; no se guardan credenciales ni tokens (se enmascaran `Bearer` y contraseñas).
- El catálogo CSV v1.4 trae 219 filas (la Fase 3 estima 216 casos base; hay variantes como TC-211b y casos TC-PERF).
- Los casos de rendimiento (TC-213, TC-214, TC-PERF-01/02/03) se toman de la ejecución real de k6 de esta sesión (reportes en k6/reports); su tiempo se informa en los umbrales, no por caso.
- El detalle gráfico está en el reporte Allure: `cd tests; npm run allure`.
