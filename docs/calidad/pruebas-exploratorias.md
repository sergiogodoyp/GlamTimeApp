# Fase 4: Pruebas exploratorias (SBTM)

**Proyecto:** GlamTime  
**Base:** módulos P1 y P2 de la Fase 3, más los edge cases de la Fase 1  
**Fecha:** 9 de diciembre de 2026  
**Actualización:** 15 de diciembre de 2026 (decisiones del PO P-16, P-23 y P-25 confirmadas, Internet Explorer fuera del alcance y casos TC-PERF-01 a TC-PERF-03)

**Datos de referencia:** martes 15/12/2026; horario 09:00–19:00; especialistas Ana, Rosa y Lucía; clientes Ana Pérez Ruiz (`ana.perez@dominio.com`) y Luis Mendoza (`luis.mendoza@dominio.com`); Owner Marta Salazar (`marta.salazar@glamtime.pe`). Los nombres de pantallas y botones son provisionales hasta ver la app.

## 1. Test Charters (SBTM)

| Charter | Duración | Módulo (Fase 3) | Fórmula |
|---|---|---|---|
| **01** | 60 min | M1 Disponibilidad y asignación (P1) | **Explorar** el calendario de horarios y la selección de rangos **con** la persona *Planificador de rangos largos* y agendas fragmentadas (Ana 09:00–13:00, Rosa 13:00–18:00, Lucía con cita 12:00–14:00) **para descubrir** rangos ofrecidos que ningún especialista puede cubrir o horarios válidos ocultos. |
| **02** | 60 min | M2 Bloqueo, tope y concurrencia (P1) | **Explorar** el bloqueo de 10 min y el tope de 2 h **con** la persona *Usuario impaciente con dos pestañas* y dos cuentas disputando el último cupo **para descubrir** dobles reservas, bloqueos huérfanos y topes mal contados. |
| **03** | 45 min | M3 Envío de solicitud (P1) | **Explorar** el resumen y el envío **con** la persona *Usuario con red inestable* **para descubrir** reservas duplicadas, envíos con bloqueo vencido y límites de 5 pendientes o 60 días mal aplicados. |
| **04** | 60 min | M4 Aprobación, rechazo y vencimiento (P1) | **Explorar** la bandeja de pendientes **con** la persona *Dos administradores operando a la vez* **para descubrir** aprobaciones fuera de plazo, especialistas asignados dos veces y pendientes que quedan inviables. |
| **05** | 60 min | M5 Modificación de citas (P1) | **Explorar** la modificación de citas confirmadas **con** citas que se solapan consigo mismas y cambios de último minuto **para descubrir** cupos duplicados, citas huérfanas y plazos inconsistentes. |
| **06** | 45 min | M8 Registro, acceso y sesiones (P2) | **Explorar** registro, login, recuperación, invitaciones y sesión de 60 s / 15 min **con** la persona *Usuario malicioso* **para descubrir** accesos indebidos, enlaces reutilizables y pérdida de datos al vencer la sesión. |

**Tiempo total:** 5 h 30 min en 6 sesiones. Si hay que recortar, el orden de prioridad es 01, 02, 04, 05, 03 y 06.

**Personas de prueba:**
- **Planificador de rangos largos:** reserva servicios de 90 a 120 min en horas de poca cobertura.
- **Usuario impaciente:** hace doble clic, abre dos pestañas y vuelve atrás.
- **Usuario con red inestable:** corta la conexión a mitad del envío y la recupera.
- **Dos administradores:** Marta y Rosa actúan sobre la misma solicitud casi al mismo segundo.
- **Usuario malicioso:** manipula IDs, roles y campos de texto.
- **Adulto mayor con zoom al 200 %:** se usa en los experimentos de plataforma.

## 2. Hipótesis de prueba (matriz SFDPOT)

| ID | Charter | Dimensión | Hipótesis de prueba | Experimento / ataque concreto | Señal de fallo (oráculo) |
|---|---|---|---|---|---|
| HYP-01 | 01 | F - Función | Creo que si selecciono 12:00 a 14:00 con Lucía ocupada, el sistema podría permitir el rango porque cada intervalo se ve libre. | Seleccionar 12:00, 12:30, 13:00 y 13:30 con Ana 09:00–13:00, Rosa 13:00–18:00 y Lucía con cita 12:00–14:00. | Se permite el rango, o no aparece "Ningún especialista puede atender este rango completo." |
| HYP-02 | 01 | D - Datos | Creo que si el especialista tiene la jornada terminando a las 13:00 y el servicio mínimo es 90, el cupo de 12:30 podría verse verde. | Servicio de 90 min en 12:30 con Ana 09:00–13:00 como única especialista. | El intervalo se ve verde en vez de gris con "No alcanza la duración mínima". |
| HYP-03 | 01 | T - Tiempo | Creo que si falta exactamente 60 min, la disponibilidad podría contar mal el límite por redondeo de segundos. | A las 10:00:00, 10:00:01 y 10:00:59 mirar el intervalo de 11:00. | Hay un estado distinto a "Disponible" a las 10:00:00 o "Disponible" a las 10:00:01. |
| HYP-04 | 01 | S - Estructura | Creo que si se vencen 1 s los cálculos, el sistema podría ocultar todo el calendario. | Con muchas citas confirmadas en el día, recargar y medir la respuesta. | Pantalla vacía o error en lugar de ocultar solo los intervalos afectados. |
| HYP-05 | 02 | T - Tiempo | Creo que si el bloqueo vence mientras Ana está en el resumen, el contador podría seguir mostrándose. | Seleccionar 15:00 y esperar 10:01 sin enviar. | El contador sigue visible, o el cupo queda libre sin aviso por correo. |
| HYP-06 | 02 | O - Operación | Creo que si Ana abre dos pestañas y selecciona horarios distintos, podrían quedar dos bloqueos. | Pestaña A: Corte 15:00; pestaña B: Tinte 16:00. | Ambos cupos aparecen bloqueados a la vez. |
| HYP-07 | 02 | F - Función | Creo que si Ana suma 90 min Confirmados y 30 min Pendientes, el tope podría ignorar las pendientes. | Ana con Corte confirmado de 90 min y otro Corte pendiente de 30; intentar 30 más. | Se permite superar los 120 min. |
| HYP-08 | 02 | D - Datos | Creo que si escribo "ana  PÉREZ ruiz" como tercero, el cruce no lo detectaría. | Reservar tercero "ana  PÉREZ ruiz" a las 10:30 con la cita de Ana Pérez Ruiz de 10:00–11:00. | No se rechaza por cruce. |
| HYP-09 | 02 | O - Operación | Creo que si dos clientes seleccionan el último cupo en el mismo segundo, ambos podrían obtenerlo. | Ana y Luis seleccionan 15:00 con script o dos dispositivos a la vez. | Ambos reciben bloqueo o ambos envían la solicitud. |
| HYP-10 | 03 | T - Tiempo | Creo que si envío justo cuando se cumple la anticipación, el servidor y la pantalla podrían decidir distinto. | Cliente con 11:00 bloqueado; enviar a las 10:00:00 y a las 10:00:01. | La pantalla permite y el servidor rechaza, o al revés. |
| HYP-11 | 03 | O - Operación | Creo que si corto la red al enviar y reintento, podría haber dos solicitudes. | Apagar la red al pulsar Enviar, reconectar y reintentar. | Aparecen dos reservas con códigos distintos. |
| HYP-12 | 03 | F - Función | Creo que si ya tengo 5 pendientes y envío dos a la vez, ambas podrían pasar. | Ana con 4 pendientes; enviar 2 solicitudes en paralelo. | Quedan 6 pendientes. |
| HYP-13 | 03 | D - Datos | Creo que si el nombre del tercero lleva código, podría ejecutarse en la agenda del administrador. | Beneficiario `<script>alert(1)</script>` y `O'Connor Peña`. | El script se ejecuta, o el apóstrofe rompe el envío. |
| HYP-14 | 04 | T - Tiempo | Creo que si apruebo a los 30:00 exactos y 29:59 el sistema podría decidir distinto. | Solicitud para 15:00; aprobar a las 14:30:00 y a las 14:30:01. | Se aprueba a las 14:30:01 o se rechaza a las 14:30:00. |
| HYP-15 | 04 | O - Operación | Creo que si Marta y Rosa aprueban solicitudes cruzadas con Ana, el especialista se podría asignar dos veces. | Dos pendientes 10:00–11:00 y 10:30–11:30; ambas aprueban con Ana en el mismo segundo. | Ambas quedan Confirmadas con Ana. |
| HYP-16 | 04 | F - Función | Creo que si apruebo A con Rosa, B podría quedar sin especialista y no avisar. | Ana 09:00–13:00, Rosa 09:00–18:00, A 12:00–13:00 y B 12:30–13:30; aprobar A con Rosa. | No aparece "Esta elección deja sin especialista a otra solicitud pendiente. Se sugiere: Ana.", o el sistema deja confirmar esa elección (P-23: debe bloquearse). |
| HYP-17 | 04 | S - Estructura | Creo que si el cliente cancela mientras el administrador revisa, la aprobación podría confirmar una cita cancelada. | Ana cancela la cita mientras Marta abre el detalle y luego aprueba. | La cita queda Confirmada. |
| HYP-18 | 05 | F - Función | Creo que si muevo 15:00–16:00 a 15:30–16:30, la cita podría contarse dos veces y bloquearse a sí misma. | Con 1 especialista, solicitar 15:30–16:30. | Se rechaza por falta de cupo. |
| HYP-19 | 05 | O - Operación | Creo que si cancelo la cita con modificación pendiente, un cupo podría quedar retenido. | Cita con modificación 15:00 → 17:00; cancelar y mirar 17:00. | El cupo de 17:00 sigue ocupado. |
| HYP-20 | 05 | T - Tiempo | Creo que si la modificación pedida es para dentro de 20 min, el plazo se podría validar con la hora original. | Cita 15:00 pedida a 11:20 a las 11:00. | Se acepta sin M-06. |
| HYP-21 | 05 | D - Datos | Creo que si cambio el servicio por la API, podría aceptarse aunque la pantalla no lo permita. | Enviar la modificación con otro servicio por petición directa. | La API responde 200 y cambia el servicio. |
| HYP-22 | 06 | S - Estructura | Creo que si borro el almacenamiento del navegador en medio de una sesión, podría mostrar errores del servidor. | Iniciar sesión, limpiar el almacenamiento local y navegar. | Error 500 o pantalla en blanco en vez de redirigir al login. |
| HYP-23 | 06 | F - Función | Creo que si pido el cambio de rol en el registro público, podría crear un administrador. | Enviar el registro con `role=ADMIN`. | La cuenta se crea con rol de administrador. |
| HYP-24 | 06 | T - Tiempo | Creo que si dejo la pantalla de horarios abierta sin interactuar, el refresco podría mantener viva la sesión indefinidamente o no. | Dejar la pantalla de horarios 5 min y luego operar. | Sesión cerrada con el refresco activo, o abierta tras 61 s sin llamadas. |
| HYP-25 | 06 | O - Operación | Creo que si reutilizo el enlace de recuperación después de usarlo, podría volver a funcionar. | Usar el enlace y abrirlo de nuevo. | El enlace cambia la contraseña por segunda vez. |
| HYP-26 | 06 | P - Plataforma | Creo que con zoom al 200 % o en Safari de iPhone el calendario podría ocultar botones o comunicar estados solo con color. | Zoom 200 % en Chrome, Edge, Safari de escritorio, Safari iOS y Chrome Android; revisar en escala de grises. Internet Explorer no se prueba (fuera del alcance). | Botón fuera de pantalla o estados sin texto ni ícono. |

## 3. Hoja de sesión SBTM (plantilla)

- **ID de sesión:** `SBTM-001` | **Tester:** `[nombre]` | **Fecha:** `[AAAA-MM-DD]` | **Entorno:** `[QA / Staging, URL y versión]`
- **Charter ejecutado:** `[01 a 06]` | **Duración real:** `[min]`
- **Distribución TBS:** Testing `__ %` | Bug Investigation `__ %` | Setup `__ %`

### Notas cronológicas

| Hora | Nota | HYP asociada |
|---|---|---|
| | | |

### Hallazgos

| ID | Tipo (Bug / Duda / UX) | Severidad | Descripción | Pasos de reproducción | Evidencia |
|---|---|---|---|---|---|
| FIND-01 | | | | 1. … 2. … | `[captura / HAR / consola]` |

### Preguntas y riesgos abiertos para el equipo
- `[pregunta o riesgo]`

### Próximos pasos y nuevos charters sugeridos
- `[área sospechosa]`

## 4. Relación con las Fases 1 a 3

| Hipótesis | Edge case o hallazgo de la Fase 1 | Casos formales relacionados (Fase 2) |
|---|---|---|
| HYP-01 a HYP-04 | Cupos fragmentados, cálculo exacto en 1 s (P-25 y P-16 confirmados el 15/12/2026) | HU-009 CA-04, CA-06; TC-092, TC-099, TC-PERF-02 |
| HYP-05 a HYP-09 | Carrera por el último cupo, bloqueo de 10 min, cruce por nombre | HU-010 CA-04, CA-05, CA-07, CA-09; TC-PERF-03 |
| HYP-10 a HYP-13 | Doble envío, anticipación, límite de 5 pendientes | HU-011 CA-07, CA-09, CA-10 |
| HYP-14 a HYP-17 | Plazo de 30 min, aprobaciones simultáneas (P-23 confirmada el 15/12/2026) | HU-013 CA-01, CA-06, CA-07; TC-151 |
| HYP-18 a HYP-21 | Solape con la propia cita (P-22), cancelación con modificación (P-30) | HU-024 CA-04, CA-11, CA-12 |
| HYP-22 a HYP-26 | Sesión, enlaces de un solo uso, seguridad y plataforma | HU-001 CA-05; HU-002 CA-06; HU-003 CA-01; DoD; TC-212 |

Los hallazgos que salgan de estas sesiones se registran como `FIND-xx`. Los que sean bugs confirmados pasan a casos formales nuevos para la regresión de la Fase 5.

## 5. Qué cubre ya la automatización y dónde enfocar las sesiones

Las sesiones exploratorias no repiten lo que las pruebas automatizadas ya comprueban; se concentran en lo que una prueba escrita no ve bien.

| Ya automatizado | Fuente | Dónde se centra la sesión exploratoria |
|---|---|---|
| Reglas de disponibilidad, bloqueo, envío, aprobación y modificación por API | Playwright + Allure (`tests/`) | Combinaciones no previstas, dos pestañas y dos personas actuando casi a la vez (charters 01 a 05) |
| Flujo de reserva en Chrome, Edge, Safari de escritorio, iPhone 14 y Pixel 7 (TC-212) y diseño responsivo (RESP-01) | Playwright + Allure | Dispositivos reales, zoom al 200 %, teclado y lectura de estados sin color (HYP-26) |
| Rendimiento con 5 usuarios y carrera por el último cupo (TC-PERF-01 a TC-PERF-03) | k6 con reporte HTML nativo (`k6/reports/`) | Comportamiento visible para la persona cuando el sistema responde lento o rechaza (HYP-04, HYP-09) |

Los hallazgos de las sesiones se adjuntan al reporte de la Fase 5 con su `FIND-xx`; Internet Explorer 11 queda fuera del alcance (decisión del 15/12/2026).
