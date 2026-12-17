# Fase 2: criterios de aceptación y casos de prueba funcionales

**Proyecto:** GlamTime  
**Base:** `docs/historias/historias-de-usuario-v1.4.md` y `docs/requerimientos/requerimiento-v1.4.md`  
**Fecha:** 9 de diciembre de 2026  
**Actualización:** 15 de diciembre de 2026 (decisiones del PO, Internet Explorer fuera del alcance y casos de rendimiento TC-PERF-01 a TC-PERF-03)

## 1. Resumen y supuestos

- **Alcance:** las 26 historias (HU-001 a HU-026) más 5 casos transversales (DoD y requerimientos no funcionales) y 3 casos de rendimiento con k6 (TC-PERF-01 a TC-PERF-03). **219 casos de prueba**: 99 positivos, 73 negativos y 47 de valores límite.
- **Fecha de referencia de los casos:** martes 15/12/2026. Horario del centro de lunes a sábado de 09:00 a 19:00 y domingo cerrado `[SUPUESTO]`.
- **Datos de prueba:** Owner Marta Salazar Díaz (`marta.salazar@glamtime.pe`); administrador invitado Rosa Quispe (`rosa.quispe@glamtime.pe`); clientes Ana Pérez Ruiz (`ana.perez@dominio.com`, 987654321) y Luis Mendoza (`luis.mendoza@dominio.com`); especialistas Ana, Rosa y Lucía; servicios Corte (mínimo 30), Tinte y Manicure (mínimo 60) y Peinado (mínimo 90). Las contraseñas son valores de prueba.
- **Decisiones confirmadas por el PO el 15/12/2026** (ya no son supuestos):
  - Cálculo de disponibilidad con tiempo máximo de 1 s; si se excede, el intervalo no se ofrece (P-25).
  - Gris con "No alcanza la duración mínima" cuando hay cupos pero no se completa la mínima (P-16).
  - Aprobar con especialista: la elección se bloquea, con advertencia y sugerencia (P-23).
  - Internet Explorer queda fuera del alcance; los navegadores soportados son Chrome, Edge, Safari de escritorio, Safari iOS y Chrome Android (RNF-02, P-21).
- **Supuestos aplicados** (vienen de la sección de pendientes de la v1.4; ninguno es decisión cerrada):
  - Formatos y textos exactos de mensajes del Anexo B (P-29).
  - Límites de 5 solicitudes pendientes y 60 días (P-27).
  - Capacidad una sola vez en intervalos solapados de una modificación (P-22).
  - Cancelar o registrar asistencia cancela la modificación pendiente (P-30).
  - Los casos que dependen de un supuesto lo indican en sus datos o en su resultado.
- **No cubierto:** la protección del registro del establecimiento, los derechos ARCO y la recuperación de contraseña de administradores (fuera del primer entregable), y los mensajes que ocultan si un correo existe (P-26).

## 2. Criterios de aceptación (BDD / Gherkin)

```gherkin
# language: es
Característica: Registro y acceso
  Contexto: Fecha de referencia martes 15/12/2026; horario del centro lunes a sábado 09:00–19:00

  Escenario: HU-022 CA-03 – Registrar el establecimiento y crear el Owner
    Dado que no existe ningún establecimiento registrado
    Cuando Marta Salazar Díaz registra "Salón GlamTime" con el correo "marta.salazar@glamtime.pe" y acepta los términos
    Entonces se crean el establecimiento y la cuenta Owner
    Y se envía el correo de verificación
    Y se registran fecha, hora y versión del texto aceptado

  Esquema del escenario: HU-001 CA-02 – Validación de contraseña
    Dado el formulario de registro de cliente abierto
    Cuando se envía la contraseña "<contraseña>"
    Entonces el resultado es "<resultado>"

    Ejemplos:
      | contraseña             | resultado                        |
      | Clave12                | Error junto al campo (7 chars)   |
      | Clave123               | Aceptada (8 chars)               |
      | 64 chars alfanuméricos | Aceptada (64 chars)              |
      | 65 chars alfanuméricos | Error junto al campo (65 chars)  |

  Escenario: HU-001 CA-03 – Correo ya registrado
    Dado que existe la cuenta "ana.perez@dominio.com"
    Cuando alguien se registra con ese correo
    Entonces no se crea la cuenta
    Y se ofrece iniciar sesión o recuperar la contraseña

  Escenario: HU-001 CA-06 – Correo sin verificar
    Dado un cliente con el correo sin verificar
    Cuando intenta seleccionar el intervalo de las 11:00
    Entonces no se crea ningún bloqueo
    Y ve un aviso con la opción de reenviar el correo de verificación

  Esquema del escenario: HU-002 CA-06 / CA-08 – Inactividad de sesión
    Dado un usuario con rol "<rol>" sin actividad
    Cuando transcurren <tiempo>
    Entonces la sesión "<resultado>"

    Ejemplos:
      | rol           | tiempo | resultado            |
      | Cliente       | 59 s   | sigue vigente        |
      | Cliente       | 61 s   | se cierra con M-03   |
      | Administrador | 14 min | sigue vigente        |
      | Administrador | 16 min | se cierra            |

  Escenario: HU-002 CA-09 – El formulario conserva los datos
    Dado Ana escribió un celular nuevo en su perfil
    Cuando su sesión vence por inactividad y vuelve a iniciar sesión
    Entonces el formulario conserva el dato escrito
    Y se muestra un solo aviso M-03

  Escenario: HU-003 CA-05 – Sin recuperación para administradores
    Dado el Owner "marta.salazar@glamtime.pe"
    Cuando solicita la recuperación de contraseña
    Entonces no se envía ningún enlace

  Escenario: HU-023 CA-01 – Invitación vence a las 48 h
    Dado una invitación enviada el 15/12/2026 a las 09:00
    Cuando se abre el enlace el 17/12/2026 a las 09:01
    Entonces el enlace está vencido

Característica: Configuración del centro
  Esquema del escenario: HU-004 CA-01 – Valores de duración mínima
    Dado un administrador creando el servicio "Prueba"
    Cuando ingresa una duración mínima de <minutos> minutos
    Entonces el sistema responde "<resultado>"

    Ejemplos:
      | minutos | resultado   |
      | 30      | Se acepta   |
      | 120     | Se acepta   |
      | 45      | Se rechaza  |
      | 150     | Se rechaza  |

  Escenario: HU-006 CA-05 – Cambio de horario con reservas afectadas
    Dado una cita confirmada el 15/12/2026 de 18:00 a 19:00
    Cuando el administrador cambia el cierre del martes a las 18:00
    Entonces se lista la cita afectada antes de confirmar
    Y la cita queda con "Requiere atención" sin cancelarse
    Y se avisa por correo al administrador y al cliente

  Escenario: HU-007 CA-06 – Horario especial y bloqueo el mismo día
    Dado el 24/12/2026 con horario especial de 09:00 a 13:00
    Cuando el administrador bloquea esa misma fecha
    Entonces el sistema advierte del conflicto antes de guardar
    Y rige el último cambio registrado

  Escenario: HU-005 CA-04 – Capacidad por especialista
    Dado Ana activa, Rosa con ausencia a las 11:00 y Lucía inactiva
    Cuando se calcula la capacidad del intervalo de las 11:00
    Entonces la capacidad es 1

Característica: Consulta y reserva del cliente
  Esquema del escenario: HU-009 CA-05 – Disponibilidad según ocupación
    Dado un centro con 3 especialistas disponibles
    Y <reservas> reservas activas y <bloqueos> bloqueos vigentes de 10:00 a 11:00
    Cuando un cliente sin reservas en ese rango consulta el horario
    Entonces el intervalo se muestra como "<estado>"

    Ejemplos:
      | reservas | bloqueos | estado                  |
      | 2        | 0        | Disponible              |
      | 3        | 0        | Reservado               |
      | 2        | 1        | Bloqueado temporalmente |
      | 1        | 1        | Disponible              |

  Escenario: HU-009 CA-04 – Cupos por intervalo, pero ningún especialista cubre todo el rango
    Dado Ana de 09:00 a 13:00, Rosa de 13:00 a 18:00 y Lucía de 09:00 a 18:00
    Y Lucía tiene una cita confirmada de 12:00 a 14:00
    Y el servicio tiene una duración mínima de 30 minutos
    Cuando un cliente intenta seleccionar de 12:00 a 14:00
    Entonces cada intervalo se muestra "Disponible"
    Pero el rango completo no se puede seleccionar
    Y se muestra "Ningún especialista puede atender este rango completo."

  Escenario: HU-009 CA-04 – Cupo libre que no completa la duración mínima
    Dado Ana trabaja de 09:00 a 13:00 y tiene una cita confirmada de 12:00 a 12:30
    Y el servicio tiene una duración mínima de 60 minutos
    Cuando un cliente consulta el intervalo de 12:30 a 13:00
    Entonces el intervalo se muestra "No disponible" con el texto "No alcanza la duración mínima"

  Escenario: HU-009 CA-04 – Se respeta el especialista de la cita confirmada
    Dado Ana de 09:00 a 13:00 y Rosa de 09:00 a 18:00
    Y una cita confirmada de Rosa de 12:00 a 13:00
    Cuando un cliente intenta seleccionar de 12:30 a 13:30 para un servicio de mínimo 60
    Entonces el rango no es seleccionable
    Y la cita confirmada de Rosa no se mueve a Ana

  Esquema del escenario: HU-009 CA-03 – Anticipación de 60 minutos
    Dado que son las 10:00
    Cuando el cliente consulta el intervalo de <inicio>
    Entonces el intervalo es "<estado>"

    Ejemplos:
      | inicio | estado                |
      | 10:30  | No disponible (gris)  |
      | 11:00  | Disponible            |

  Escenario: HU-010 CA-09 – Último cupo disputado
    Dado que queda 1 cupo libre a las 15:00
    Cuando Ana y Luis lo seleccionan al mismo tiempo
    Entonces solo uno obtiene el bloqueo
    Y el otro ve "El horario acaba de ocuparse"

  Esquema del escenario: HU-010 CA-04 – Tope de 2 horas por cuenta
    Dado que Ana tiene <previo> minutos de Corte en estado "<estado previo>" el mismo día
    Cuando selecciona <nuevo> minutos más
    Entonces el sistema responde "<resultado>"

    Ejemplos:
      | previo | estado previo | nuevo | resultado                                        |
      | 90     | Confirmada    | 30    | Se acepta (120 min)                              |
      | 90     | Confirmada    | 60    | Superas el máximo de 2 horas por servicio y día. |
      | 120    | Atendida      | 30    | Superas el máximo de 2 horas por servicio y día. |
      | 120    | No asistió    | 120   | Se acepta (No asistió no suma)                   |

  Escenario: HU-010 CA-07 – Expiración del bloqueo
    Dado que Ana bloqueó las 15:00
    Cuando transcurren 10 minutos sin enviar la solicitud
    Entonces el cupo vuelve a estar disponible
    Y no se registra ninguna reserva
    Y Ana recibe un correo de aviso
    Y su selección sigue en pantalla sin indicador adicional

  Escenario: HU-011 CA-09 – Anticipación vencida con el bloqueo vigente
    Dado que son las 10:00 y Ana seleccionó el intervalo de las 11:00
    Y el bloqueo vence a las 10:10
    Cuando Ana envía la solicitud a las 10:05
    Entonces el sistema rechaza con "El horario ya no cumple la anticipación mínima de 60 minutos"
    Y libera el bloqueo

  Esquema del escenario: HU-011 CA-10 – Máximo de solicitudes pendientes
    Dado que Ana tiene <pendientes> solicitudes pendientes
    Cuando envía una solicitud más
    Entonces el resultado es "<resultado>"

    Ejemplos:
      | pendientes | resultado                                         |
      | 4          | Se acepta (5.ª)                                   |
      | 5          | Alcanzaste el máximo de 5 solicitudes pendientes. |

Característica: Gestión de citas del administrador
  Escenario: HU-013 CA-04 – Cupos fragmentados
    Dado 2 especialistas, Ana y Rosa
    Y Ana tiene una cita confirmada de 10:00 a 10:30
    Y Rosa tiene una cita confirmada de 10:30 a 11:00
    Y existe una solicitud pendiente de 10:00 a 11:00
    Cuando el administrador intenta aprobarla
    Entonces el sistema indica que conviene mover la cita de 10:30 de Rosa a Ana
    Y tras reasignar con HU-015 puede aprobar la solicitud con Rosa

  Escenario: HU-013 CA-07 – Elección que deja inviable otra pendiente
    Dado Ana de 09:00 a 13:00 y Rosa de 09:00 a 18:00
    Y la solicitud A de 12:00 a 13:00 y la solicitud B de 12:30 a 13:30, ambas pendientes
    Cuando el administrador intenta aprobar A con Rosa
    Entonces se muestra "Esta elección deja sin especialista a otra solicitud pendiente. Se sugiere: Ana."
    Y la elección de Rosa se bloquea

  Esquema del escenario: HU-013 CA-01 / HU-018 CA-01 – Límite de 30 minutos
    Dado una solicitud pendiente para las 15:00
    Cuando se evalúa a las <hora>
    Entonces el resultado es "<resultado>"

    Ejemplos:
      | hora     | resultado                                            |
      | 14:30:00 | Se puede aprobar; sigue Pendiente                    |
      | 14:30:01 | No se puede aprobar; el sistema la rechaza           |

  Escenario: HU-017 CA-02 – Registro de asistencia a la hora de inicio
    Dado una cita confirmada de las 15:00
    Cuando el administrador la marca Atendida a las 14:59:59
    Entonces no se permite
    Y a las 15:00:00 sí se permite

  Escenario: HU-016 CA-04 – Cancelar con modificación pendiente
    Dado una cita confirmada con una modificación pendiente
    Cuando el administrador cancela la cita
    Entonces se cancela también la modificación y se liberan ambos cupos

Característica: Seguimiento, modificación y perfil
  Escenario: HU-024 CA-05 – Modificación de cita Confirmada que no se aprueba
    Dado una cita Confirmada el 15/12/2026 de 15:00 a 16:00 con la especialista Ana
    Y el cliente solicita pasarla al 15/12/2026 de 17:00 a 18:00 a las 11:00
    Cuando el administrador rechaza la modificación con el motivo "Sin disponibilidad a esa hora"
    Entonces la cita sigue Confirmada el 15/12/2026 de 15:00 a 16:00 con Ana
    Y el cupo de las 17:00 se libera
    Y el cliente recibe la notificación con el motivo

  Escenario: HU-024 CA-04 – Solapar con la propia cita
    Dado una cita confirmada de 15:00 a 16:00 de Ana Pérez Ruiz
    Cuando solicita pasarla a 15:30 a 16:30
    Entonces se acepta porque el cruce solo ignora la propia cita
    Y en el intervalo de 15:30 la cita cuenta una sola vez para la capacidad

  Esquema del escenario: HU-024 CA-01 – Plazo de 2 horas
    Dado una cita confirmada a las 15:00
    Cuando el cliente solicita la modificación a las <hora>
    Entonces el resultado es "<resultado>"

    Ejemplos:
      | hora     | resultado  |
      | 13:00:00 | Se permite |
      | 13:00:01 | Se rechaza |

  Escenario: HU-025 CA-04 – Plazo de revisión de la modificación
    Dado una cita original a las 17:00 y una modificación a las 19:00
    Cuando son las 18:30:01 y la modificación sigue pendiente
    Entonces el sistema la rechaza con "No fue revisada a tiempo"
    Y la cita original sigue Confirmada

  Escenario: HU-026 CA-04 – Cambio de correo con contraseña actual
    Dado Ana con sesión iniciada
    Cuando cambia su correo a "ana.nueva@dominio.com" ingresando una contraseña actual incorrecta
    Entonces se muestra "La contraseña actual no es correcta."
    Y con la contraseña correcta se envía la verificación al correo nuevo
    Y el correo anterior sigue vigente sin recibir ningún aviso

  Escenario: HU-026 CA-06 – Cambio de nombre y citas "Yo"
    Dado Ana con citas "Yo" y una cita para Luisa Ramos
    Cuando cambia su nombre a "Ana Pérez Ruiz de López"
    Entonces las citas "Yo" muestran el nombre nuevo
    Y la cita de Luisa Ramos no cambia
    Y el cruce de "Yo" con otra cita sigue rechazándose

  Escenario: HU-019 CA-04 – Solo las reservas de la propia cuenta
    Dado la cita RES-0099 de Luis
    Cuando Ana consulta RES-0099
    Entonces recibe acceso denegado

Característica: Rendimiento y concurrencia (prueba de carga con k6)
  Contexto: Servidor de QA con datos semilla; 5 usuarios virtuales con cuentas verificadas

  Escenario: RNF-01 y RNF-03 – Flujo completo de reserva con 5 usuarios
    Dado 5 usuarios que inician sesión, consultan servicios y disponibilidad, bloquean un horario, envían la solicitud y abren Mis reservas
    Cuando cada usuario repite el flujo 4 veces
    Entonces el percentil 95 de las llamadas es menor a 2 s
    Y la tasa de error es menor a 5 %

  Escenario: HU-009 P-25 – Disponibilidad de un día lleno
    Dado el 16/12/2026 con reservas confirmadas en todo el horario de los 3 especialistas
    Cuando 5 usuarios consultan la disponibilidad durante 20 s
    Entonces el percentil 95 de la consulta es menor a 1 s
    Y la tasa de error es menor a 5 %

  Escenario: HU-010 CA-09 – Cinco usuarios disputan el último cupo
    Dado 5 clientes verificados y un único cupo libre a las 10:00 del 16/12/2026
    Cuando los 5 intentan bloquearlo al mismo tiempo
    Entonces solo queda un bloqueo vigente
    Y todas las respuestas son 201 o 409, sin errores del servidor
```

## 3. Matriz de casos de prueba funcionales

| ID | Trazabilidad | Título | Tipo | Técnica | Precondiciones | Pasos | Datos de entrada | Resultado esperado |
|---|---|---|---|---|---|---|---|---|
| TC-001 | HU-021 / CA-04 | Avisar a todos los administradores activos por una nueva solicitud | Positivo | Flujo E2E | Owner Marta y administrador invitado Rosa activos; administrador Pedro desactivado | 1. El cliente envía una solicitud. 2. Revisar avisos de Marta, Rosa y Pedro. | Marta: marta.salazar@glamtime.pe; Rosa: rosa.quispe@glamtime.pe; Pedro: pedro.vega@glamtime.pe (desactivado) | Marta y Rosa reciben aviso en la app y correo; Pedro no recibe nada. |
| TC-002 | HU-021 / CA-05 | Reintentar el correo 3 veces sin revertir el estado | Negativo | Flujo E2E | Servidor de correo caído; solicitud lista para enviar | 1. Enviar la solicitud. 2. Observar los envíos. | Solicitud de Corte, 15/12/2026 11:00–11:30 | La reserva queda Pendiente de aprobación; se registran 3 reintentos y luego el error de envío; el estado no se revierte. |
| TC-003 | HU-021 / CA-03 | Mostrar y marcar avisos no leídos | Positivo | EP | El cliente Ana tiene 3 avisos sin leer | 1. Abrir la app. 2. Marcar 1 aviso como leído. | 3 avisos no leídos | Antes: contador 3; después de marcar: contador 2. |
| TC-004 | HU-022 / CA-01, CA-03, CA-04 | Registrar el establecimiento y crear el Owner | Positivo | Flujo E2E | No hay establecimiento registrado | 1. Completar el formulario. 2. Aceptar términos. 3. Enviar. | Establecimiento: Salón GlamTime; nombre: Marta Salazar Díaz; correo: marta.salazar@glamtime.pe; celular: 987654321; contraseña: Clave2026! | Se crean el establecimiento y la cuenta Owner; se envía el correo de verificación; se registran fecha, hora y versión del texto aceptado. |
| TC-005 | HU-022 / CA-02 | Rechazar contraseña de 7 caracteres | Límite | BVA | Formulario de registro abierto | 1. Completar con contraseña corta. 2. Enviar. | Contraseña: Clave12 (7 caracteres) | No se registra; el error se muestra junto al campo. |
| TC-006 | HU-022 / CA-02 | Aceptar contraseña de 8 caracteres | Límite | BVA | Formulario de registro abierto | 1. Completar con contraseña de 8. 2. Enviar. | Contraseña: Clave123 (8 caracteres) | El registro continúa sin error de contraseña. |
| TC-007 | HU-022 / CA-05 | Rechazar un correo que ya tiene cuenta de cliente | Negativo | EP | Existe el cliente ana.perez@dominio.com | 1. Completar el formulario con ese correo. 2. Enviar. | Correo: ana.perez@dominio.com | No se crea nada; se muestra el error de correo ya registrado. |
| TC-008 | HU-022 / CA-04 | Exigir la aceptación de términos | Negativo | EP | Formulario completo sin aceptar términos | 1. Enviar sin marcar la aceptación. | Términos: sin marcar | No se registra; se indica que la aceptación es obligatoria. |
| TC-009 | HU-022 / CA-06 | Cerrar el registro del establecimiento una vez creado | Negativo | EP | Ya existe el establecimiento Salón GlamTime | 1. Abrir la ruta de registro de establecimiento. | Ruta: /registro-establecimiento | El registro ya no está disponible; no permite crear otro establecimiento. |
| TC-010 | HU-023 / CA-01 | Invitar a un administrador por correo | Positivo | Flujo E2E | Sesión del Owner Marta | 1. Invitar al correo. 2. Abrir el enlace recibido. 3. Crear contraseña. | Correo: rosa.quispe@glamtime.pe; contraseña: Rosa2026! | Rosa recibe un enlace de un solo uso y crea su contraseña; su estado pasa de Invitado a Activo. |
| TC-011 | HU-023 / CA-01 | Usar el enlace de invitación a las 47 h 59 min | Límite | BVA | Invitación enviada el 15/12/2026 09:00 | 1. Abrir el enlace el 17/12/2026 08:59. | Enlace a 47:59 h | El enlace es válido y permite crear la contraseña. |
| TC-012 | HU-023 / CA-01 | Rechazar el enlace de invitación a las 48 h 01 min | Límite | BVA | Invitación enviada el 15/12/2026 09:00 | 1. Abrir el enlace el 17/12/2026 09:01. | Enlace a 48:01 h | El enlace está vencido; no permite crear la contraseña. |
| TC-013 | HU-023 / CA-01 | No invitar un correo que ya tiene cuenta de cliente | Negativo | EP | Existe el cliente luis.mendoza@dominio.com | 1. Invitar a ese correo. | Correo: luis.mendoza@dominio.com | Se rechaza la invitación y se indica que el correo ya tiene cuenta. |
| TC-014 | HU-023 / CA-02 | Revocar una invitación pendiente | Positivo | EP | Invitación pendiente a rosa.quispe@glamtime.pe | 1. Revocar. 2. Abrir el enlace. | Enlace de la invitación revocada | El enlace deja de funcionar. |
| TC-015 | HU-023 / CA-03 | Desactivar un administrador con sesión activa | Positivo | Flujo E2E | Rosa tiene sesión activa | 1. Marta desactiva a Rosa. 2. Rosa intenta una acción. 3. Rosa intenta iniciar sesión. | Cuenta: rosa.quispe@glamtime.pe | La sesión de Rosa se invalida; no puede iniciar sesión. |
| TC-016 | HU-023 / CA-04 | Impedir que el Owner se desactive a sí mismo | Negativo | EP | Sesión del Owner Marta | 1. Intentar desactivar la propia cuenta. | Cuenta: marta.salazar@glamtime.pe | La acción no está disponible o se rechaza. |
| TC-017 | HU-023 / CA-05 | Denegar a un administrador invitado la gestión de administradores | Negativo | EP | Sesión de Rosa (invitada) | 1. Llamar a la gestión de administradores. | Endpoint de invitaciones | Acceso denegado (HTTP 403). |
| TC-018 | HU-023 / CA-08 | El Owner opera las citas | Positivo | EP | Solicitud pendiente de Ana; sesión de Marta (Owner) | 1. Aprobar la solicitud eligiendo especialista. | Especialista: Lucía | La solicitud pasa a Confirmada con Lucía. |
| TC-019 | HU-001 / CA-01, CA-04, CA-08 | Registrar un cliente en un solo paso | Positivo | Flujo E2E | El correo no existe | 1. Completar el formulario. 2. Aceptar términos. 3. Enviar. | Nombre: Ana Pérez Ruiz; correo: ana.perez@dominio.com; celular: 987654321; contraseña: Clave2026! | Cuenta creada con rol Cliente; sesión iniciada; correo de verificación enviado; consentimiento registrado. |
| TC-020 | HU-001 / CA-02 | Rechazar un correo con formato inválido | Negativo | EP | Formulario abierto | 1. Ingresar el correo. 2. Enviar. | Correo: ana.perez@ | Error junto al campo; no se crea la cuenta. |
| TC-021 | HU-001 / CA-02 | Rechazar celulares inválidos | Negativo | EP | Formulario abierto | 1. Probar cada celular. | Celulares: 12345; 887654321; 98765432 | Cada uno se rechaza con error junto al campo. |
| TC-022 | HU-001 / CA-02 | Aceptar celular con prefijo +51 | Positivo | EP | Formulario abierto | 1. Ingresar el celular. 2. Enviar. | Celular: +51 987654321 | Se acepta. |
| TC-023 | HU-001 / CA-02 | Rechazar contraseña de 7 caracteres | Límite | BVA | Formulario abierto | 1. Ingresar la contraseña. 2. Enviar. | Contraseña: Clave12 | Se rechaza con error junto al campo. |
| TC-024 | HU-001 / CA-02 | Aceptar contraseñas de 8 y 64 caracteres | Límite | BVA | Formulario abierto | 1. Registrar con 8 caracteres. 2. Repetir con 64 en otro correo. | Contraseñas: Clave123 (8) y 64 caracteres alfanuméricos | Ambas se aceptan. |
| TC-025 | HU-001 / CA-02 | Rechazar contraseña de 65 caracteres | Límite | BVA | Formulario abierto | 1. Ingresar 65 caracteres. 2. Enviar. | Contraseña de 65 caracteres | Se rechaza con error junto al campo. |
| TC-026 | HU-001 / CA-02 | Aceptar apóstrofe y rechazar emoji en el nombre | Positivo | EP | Formulario abierto | 1. Registrar con O'Connor Peña. 2. Repetir con un nombre con emoji. | Nombres: O'Connor Peña; Ana 😀 | El primero se acepta; el segundo se rechaza. |
| TC-027 | HU-001 / CA-03 | No crear la cuenta con un correo ya registrado | Negativo | EP | Existe ana.perez@dominio.com | 1. Registrar con ese correo. | Correo: ana.perez@dominio.com | No se crea la cuenta; se informa que el correo ya está registrado y se ofrece iniciar sesión o recuperar la contraseña. |
| TC-028 | HU-001 / CA-03 | No crear la cuenta con el correo de un administrador | Negativo | EP | Existe el Owner marta.salazar@glamtime.pe | 1. Registrar con ese correo. | Correo: marta.salazar@glamtime.pe | No se crea la cuenta (`RN-19`). |
| TC-029 | HU-001 / CA-05 | Ignorar el rol manipulado en el registro público | Negativo | EP | Formulario abierto | 1. Interceptar la petición y agregar el rol de administrador. 2. Enviar. | Payload con role=ADMIN | La cuenta se crea con rol Cliente. |
| TC-030 | HU-001 / CA-06 | Impedir seleccionar intervalos con el correo sin verificar | Negativo | EP | Cliente recién registrado, correo sin verificar | 1. Consultar servicios y horarios. 2. Intentar seleccionar un intervalo. | Intervalo: 15/12/2026 11:00 | Puede consultar; no puede seleccionar; ve un aviso con reenvío de verificación. |
| TC-031 | HU-001 / CA-07 | Verificar el correo a las 23 h 59 min | Límite | BVA | Enlace enviado el 15/12/2026 09:00 | 1. Abrir el enlace el 16/12/2026 08:59. | Enlace a 23:59 h | El correo queda verificado. |
| TC-032 | HU-001 / CA-07 | Rechazar el enlace de verificación a las 24 h 01 min | Límite | BVA | Enlace enviado el 15/12/2026 09:00 | 1. Abrir el enlace el 16/12/2026 09:01. | Enlace a 24:01 h | El enlace está vencido; se ofrece reenviarlo. |
| TC-033 | HU-001 / CA-08 | Exigir la aceptación de términos y datos personales | Negativo | EP | Formulario completo | 1. Enviar sin aceptar. | Aceptación: sin marcar | No se registra. |
| TC-034 | HU-002 / CA-01 | Iniciar sesión como cliente y como administrador | Positivo | EP | Cuentas ana.perez@dominio.com y marta.salazar@glamtime.pe | 1. Iniciar sesión con cada una. | Contraseña de ambas: Clave2026! | Cada una llega a la pantalla de inicio de su rol. |
| TC-035 | HU-002 / CA-02 | Mostrar el mismo mensaje con correo inexistente y contraseña errónea | Negativo | EP | Cuenta de Ana | 1. Probar ana.perez@dominio.com con Clave0000!. 2. Probar sin.cuenta@dominio.com. | Dos intentos fallidos | Ambos muestran "Correo o contraseña incorrectos." (M-01). |
| TC-036 | HU-002 / CA-03 | Permitir el 5.º intento tras 4 fallos | Límite | BVA | Cuenta de Ana sin intentos previos | 1. Fallar 4 veces. 2. Ingresar la contraseña correcta. | 4 fallos y luego Clave2026! | El acceso se concede. |
| TC-037 | HU-002 / CA-03 | Bloquear 15 minutos tras 5 fallos | Límite | BVA | Cuenta de Ana sin intentos previos | 1. Fallar 5 veces. 2. Intentar con la correcta a los 14:59. 3. Intentar a los 15:01. | 5 fallos; reintentos a 14:59 y 15:01 | Tras el 5.º fallo aparece M-02; a 14:59 sigue bloqueada; a 15:01 puede entrar. |
| TC-038 | HU-002 / CA-05 | Denegar a un cliente el acceso a funciones de administrador | Negativo | EP | Sesión de Ana | 1. Llamar al endpoint de agenda del administrador. | GET /admin/citas | Acceso denegado (HTTP 403). |
| TC-039 | HU-002 / CA-04 | Invalidar el token al cerrar sesión | Positivo | EP | Sesión de Ana | 1. Cerrar sesión. 2. Reutilizar el token anterior. | Token previo | La petición se rechaza (HTTP 401). |
| TC-040 | HU-002 / CA-06 | Mantener la sesión del cliente a los 59 s de inactividad | Límite | BVA | Sesión de Ana sin llamadas a servicios | 1. Esperar 59 s. 2. Navegar. | 59 s | La sesión sigue vigente. |
| TC-041 | HU-002 / CA-06 | Cerrar la sesión del cliente a los 61 s de inactividad | Límite | BVA | Sesión de Ana sin llamadas a servicios | 1. Esperar 61 s. 2. Navegar. | 61 s | La sesión se cierra, el token se invalida y aparece M-03. |
| TC-042 | HU-002 / CA-06 | El refresco de disponibilidad mantiene viva la sesión | Positivo | Flujo E2E | Ana en la pantalla de horarios del servicio Corte | 1. Permanecer 5 min sin interactuar. | Refresco cada 30 s | La sesión sigue vigente a los 5 min. |
| TC-043 | HU-002 / CA-08 | Cerrar la sesión del administrador a los 15 min | Límite | BVA | Sesión de Marta | 1. Esperar 14 min y operar. 2. Esperar 16 min sin actividad y operar. | 14 min y 16 min | A los 14 min sigue vigente; a los 16 min la sesión se cierra. |
| TC-044 | HU-002 / CA-09 | Conservar los datos del formulario al vencer la sesión | Positivo | Flujo E2E | Ana editando su perfil | 1. Escribir datos y esperar 70 s. 2. Iniciar sesión de nuevo. | Celular nuevo: 912345678 | El formulario conserva el dato escrito y se muestra un solo aviso (M-03). |
| TC-045 | HU-002 / CA-07 | Impedir el acceso a un administrador desactivado | Negativo | EP | Rosa desactivada | 1. Iniciar sesión. | rosa.quispe@glamtime.pe / Rosa2026! | El acceso se rechaza. |
| TC-046 | HU-003 / CA-01 | Restablecer la contraseña con el enlace a los 29 min 59 s | Límite | BVA | Ana solicitó la recuperación a las 10:00 | 1. Abrir el enlace a las 10:29:59. 2. Cambiar la contraseña. | Nueva contraseña: Nueva2026! | El cambio se acepta. |
| TC-047 | HU-003 / CA-01 | Rechazar el enlace a los 30 min 01 s | Límite | BVA | Ana solicitó la recuperación a las 10:00 | 1. Abrir el enlace a las 10:30:01. | Enlace a 30:01 min | El enlace está vencido. |
| TC-048 | HU-003 / CA-01 | No reutilizar el enlace de un solo uso | Negativo | EP | Enlace ya usado una vez | 1. Abrir otra vez el mismo enlace. | Enlace usado | Se rechaza. |
| TC-049 | HU-003 / CA-02 | Mostrar el mismo mensaje para un correo inexistente | Negativo | EP | Sin cuenta sin.cuenta@dominio.com | 1. Solicitar recuperación con ese correo. | Correo: sin.cuenta@dominio.com | Se muestra el mismo mensaje M-04 que con un correo existente. |
| TC-050 | HU-003 / CA-03 | Cerrar las sesiones activas al cambiar la contraseña | Positivo | Flujo E2E | Ana con dos sesiones abiertas | 1. Cambiar la contraseña por enlace. 2. Operar desde las dos sesiones. | Nueva contraseña: Nueva2026! | Ambas sesiones quedan cerradas. |
| TC-051 | HU-003 / CA-04 | Rechazar una nueva contraseña de 7 caracteres | Límite | BVA | Enlace vigente | 1. Ingresar la contraseña. | Contraseña: Nueva12 | Se rechaza. |
| TC-052 | HU-003 / CA-05 | Negar la recuperación a un administrador | Negativo | EP | Existe el Owner Marta | 1. Solicitar recuperación con su correo. | Correo: marta.salazar@glamtime.pe | No se envía enlace; la opción no aplica a administradores (`D-11`). |
| TC-053 | HU-004 / CA-01 | Crear el servicio Tinte con duración mínima de 60 min | Positivo | EP | Sesión de administrador | 1. Crear el servicio. | Nombre: Tinte; descripción: Tinte completo; duración mínima: 60 | El servicio queda Activo con 60 min. |
| TC-054 | HU-004 / CA-01 | Aceptar duraciones mínimas de 30 y 120 min | Límite | BVA | Sesión de administrador | 1. Crear Corte con 30. 2. Crear Peinado con 120. | 30 y 120 | Ambos se aceptan. |
| TC-055 | HU-004 / CA-01 | Rechazar duraciones de 150 y 45 min | Límite | BVA | Sesión de administrador | 1. Crear un servicio con 150. 2. Crear otro con 45. | 150 y 45 | Ambos se rechazan. |
| TC-056 | HU-004 / CA-01 | Rechazar un nombre de servicio repetido | Negativo | EP | Existe el servicio Corte | 1. Crear otro servicio con el mismo nombre. | Nombre: Corte | Se rechaza por nombre duplicado. |
| TC-057 | HU-004 / CA-04 | Desactivar en vez de eliminar un servicio con reservas | Positivo | EP | Corte tiene una reserva confirmada | 1. Intentar eliminar. 2. Desactivar. | Servicio: Corte | No se elimina; se desactiva y la reserva existente no cambia. |
| TC-058 | HU-004 / CA-03 | No admitir reservas nuevas de un servicio inactivo | Negativo | EP | Manicure inactivo | 1. Buscar Manicure en el catálogo del cliente. | Servicio: Manicure | No aparece y el servidor rechaza una reserva nueva. |
| TC-059 | HU-004 / CA-05 | Cambiar la duración mínima sin tocar reservas existentes | Positivo | EP | Tinte tiene una reserva de 60 min | 1. Cambiar la duración mínima a 90. | 60 a 90 | La reserva existente conserva 60 min. |
| TC-060 | HU-006 / CA-02 | Configurar horario partido de lunes a sábado | Positivo | EP | Sesión de administrador | 1. Definir los tramos. | Tramos: 09:00–13:00 y 15:00–19:00 | Se guarda; solo se ofrecen horarios dentro de los tramos. |
| TC-061 | HU-006 / CA-03 | Rechazar tramos superpuestos o invertidos | Negativo | EP | Sesión de administrador | 1. Probar cada caso. | 09:00–13:00 y 12:00–15:00; 13:00–09:00; 09:00–09:00 | Los tres casos se rechazan. |
| TC-062 | HU-006 / CA-02 | Aceptar cierre a las 24:00 y rechazar horas fuera de la rejilla | Límite | BVA | Sesión de administrador | 1. Cierre 24:00. 2. Cierre 24:30. 3. Apertura 09:15. | 24:00; 24:30; 09:15 | 24:00 se acepta; 24:30 y 09:15 se rechazan. |
| TC-063 | HU-006 / CA-05 | Marcar "Requiere atención" al acortar el horario | Positivo | Flujo E2E | Cita confirmada de 18:00 a 19:00 el 15/12/2026 | 1. Cambiar el cierre del martes a 18:00. 2. Confirmar el listado. | Cierre: 19:00 a 18:00 | Se lista la cita afectada; queda con "Requiere atención", no se cancela y se avisa por correo al administrador y al cliente. |
| TC-064 | HU-006 / CA-01 | No ofrecer horarios en un día cerrado | Negativo | EP | Domingo marcado como cerrado | 1. El cliente abre el domingo 20/12/2026. | Fecha: 20/12/2026 | La fecha aparece deshabilitada. |
| TC-065 | HU-007 / CA-01 | Definir un horario especial que prevalece | Positivo | EP | Horario semanal 09:00–19:00 | 1. Definir la fecha especial. | Fecha: 24/12/2026; horario: 09:00–13:00 | El 24/12/2026 solo se ofrece 09:00–13:00. |
| TC-066 | HU-007 / CA-02 | Bloquear un rango de fechas | Positivo | EP | Sesión de administrador | 1. Bloquear. | 25/12/2026 a 26/12/2026 | Ambas fechas aparecen deshabilitadas para el cliente. |
| TC-067 | HU-007 / CA-03 | Bloquear un rango de horas de un día | Positivo | EP | Sesión de administrador | 1. Bloquear 14:00–16:00 del 15/12/2026. | 14:00–16:00 | Esas horas no se ofrecen. |
| TC-068 | HU-007 / CA-04 | Rechazar en el servidor una reserva en horas bloqueadas | Negativo | EP | Bloqueo 14:00–16:00 del 15/12/2026 | 1. Enviar una petición directa a la API para las 14:30. | Intervalo: 15/12/2026 14:30 | El servidor rechaza la reserva. |
| TC-069 | HU-007 / CA-06 | Advertir y regir el último cambio ante horario especial y bloqueo | Positivo | Tabla de Decisión | Fecha con horario especial 09:00–13:00 | 1. Crear un bloqueo para la misma fecha. 2. Guardar tras la advertencia. | Fecha: 24/12/2026 | El sistema advierte el conflicto antes de guardar y rige el último cambio registrado. |
| TC-070 | HU-007 / CA-05 | Quitar un bloqueo y volver al horario semanal | Positivo | EP | Bloqueo vigente el 25/12/2026 | 1. Quitar el bloqueo. | Fecha: 25/12/2026 | La fecha vuelve al horario semanal. |
| TC-071 | HU-007 / CA-07 | Marcar "Requiere atención" con reservas afectadas por un bloqueo | Positivo | Flujo E2E | Cita confirmada 15/12/2026 14:00–15:00 | 1. Bloquear 14:00–16:00. 2. Confirmar. | Bloqueo: 14:00–16:00 | La cita queda con "Requiere atención", no se cancela y se avisa por correo. |
| TC-072 | HU-005 / CA-01 | Crear un especialista | Positivo | EP | Sesión de administrador | 1. Crear el especialista. | Nombre: Lucía Torres | Se crea Activa. |
| TC-073 | HU-005 / CA-02 | Heredar la jornada del centro por defecto | Positivo | EP | Horario del centro 09:00–19:00 | 1. Crear un especialista sin jornada propia. | Nombre: Rosa Quispe | Su jornada equivale a 09:00–19:00. |
| TC-074 | HU-005 / CA-03 | Registrar una ausencia parcial | Positivo | EP | Rosa activa | 1. Registrar la ausencia. | Rosa; 15/12/2026 14:00–18:00 | Rosa no aporta capacidad entre 14:00 y 18:00. |
| TC-075 | HU-005 / CA-04 | Contar solo especialistas activos, en jornada y sin ausencia | Positivo | Tabla de Decisión | 3 especialistas: Ana activa, Rosa con ausencia a las 11:00, Lucía inactiva | 1. Consultar la capacidad del intervalo 11:00. | Intervalo: 15/12/2026 11:00 | Capacidad = 1 (solo Ana). |
| TC-076 | HU-005 / CA-04 | No contar capacidad fuera del horario del centro | Negativo | EP | Jornada de Ana 08:00–20:00; centro 09:00–19:00 | 1. Consultar el intervalo 08:30. | Intervalo: 08:30 | No se ofrece (capacidad 0). |
| TC-077 | HU-005 / CA-05 | Listar reservas afectadas antes de desactivar | Positivo | EP | Lucía tiene una cita confirmada | 1. Intentar desactivar a Lucía. | Lucía | El sistema lista la cita afectada antes de confirmar. |
| TC-078 | HU-005 / CA-06 | No cancelar las reservas afectadas | Positivo | Flujo E2E | Cita confirmada de Lucía el 15/12/2026 10:00–11:00 | 1. Registrar ausencia de Lucía ese día. 2. Revisar la cita. | Ausencia: 15/12/2026 09:00–19:00 | La cita queda con "Requiere atención", sigue Confirmada y se avisa por correo. |
| TC-079 | HU-008 / CA-01 | Mostrar solo servicios activos con sus datos | Positivo | EP | Corte y Tinte activos; Manicure inactivo | 1. Abrir el catálogo. | Servicios: Corte, Tinte, Manicure | Se ven Corte y Tinte con nombre, descripción y duración mínima; Manicure no aparece. |
| TC-080 | HU-008 / CA-03 | Mostrar el estado vacío sin servicios activos | Negativo | EP | Todos los servicios inactivos | 1. Abrir el catálogo. | 0 servicios activos | Se muestra el mensaje de estado vacío. |
| TC-081 | HU-008 / CA-02 | Pasar a elegir la fecha al seleccionar un servicio | Positivo | EP | Corte activo | 1. Seleccionar Corte. | Servicio: Corte | Se muestra la selección de fecha. |
| TC-082 | HU-009 / CA-01 | Deshabilitar fechas pasadas, cerradas y bloqueadas | Negativo | EP | Hoy 15/12/2026; domingo cerrado; 25/12 bloqueado | 1. Abrir el calendario. | 14/12/2026; 20/12/2026; 25/12/2026 | Las tres fechas no se pueden seleccionar. |
| TC-083 | HU-009 / CA-01 | Permitir la fecha a 60 días y rechazar la de 61 | Límite | BVA | Hoy 15/12/2026 | 1. Elegir 13/02/2027. 2. Elegir 14/02/2027. | Hoy + 60 días y hoy + 61 días | La primera se permite; la segunda se rechaza con M-15. |
| TC-084 | HU-009 / CA-02 | Mostrar intervalos de 30 min dentro de los tramos | Positivo | EP | Horario partido 09:00–13:00 y 15:00–19:00 | 1. Abrir el 15/12/2026. | Fecha: 15/12/2026 | Hay intervalos de 09:00 a 13:00 y de 15:00 a 19:00; ninguno entre 13:00 y 15:00. |
| TC-085 | HU-009 / CA-03 | Seleccionar el intervalo exacto a 60 min | Límite | BVA | Son las 10:00; servicio Corte | 1. Elegir 11:00. | Hora actual 10:00; intervalo 11:00 | Se puede seleccionar (Disponible). |
| TC-086 | HU-009 / CA-03 | No seleccionar un intervalo a 30 min | Límite | BVA | Son las 10:00; servicio Corte | 1. Mirar el color de 10:30. 2. Intentar seleccionarlo. | Intervalo 10:30 | Se muestra No disponible (gris) y no se puede seleccionar. |
| TC-087 | HU-009 / CA-05 | Mostrar Disponible con 2 de 3 especialistas ocupados | Positivo | Tabla de Decisión | 3 especialistas; 2 reservas activas y 0 bloqueos de 10:00 a 11:00 | 1. Consultar 10:00. | reservas=2; bloqueos=0 | Verde "Disponible". |
| TC-088 | HU-009 / CA-05 | Mostrar Reservado con 3 de 3 especialistas ocupados | Positivo | Tabla de Decisión | 3 especialistas; 3 reservas activas | 1. Consultar 10:00. | reservas=3; bloqueos=0 | Rojo "Reservado", no seleccionable. |
| TC-089 | HU-009 / CA-05 | Mostrar Bloqueado temporalmente con 2 reservas y 1 bloqueo | Positivo | Tabla de Decisión | 3 especialistas; 2 reservas y 1 bloqueo vigente | 1. Consultar 10:00. | reservas=2; bloqueos=1 | Amarillo "Bloqueado temporalmente", no seleccionable. |
| TC-090 | HU-009 / CA-05 | Mostrar Disponible con 1 reserva y 1 bloqueo | Positivo | Tabla de Decisión | 3 especialistas; 1 reserva y 1 bloqueo | 1. Consultar 10:00. | reservas=1; bloqueos=1 | Verde "Disponible". |
| TC-091 | HU-009 / CA-04 | No permitir un rango que ningún especialista cubre entero | Negativo | Tabla de Decisión | Ana 09:00–13:00; Rosa 13:00–18:00; Lucía 09:00–18:00 con cita confirmada 12:00–14:00; servicio Corte (mínimo 30) | 1. Seleccionar 12:00. 2. Agregar 12:30, 13:00 y 13:30. | Rango 12:00–14:00 | Cada intervalo se ve Disponible, pero el rango completo no se puede seleccionar y se explica con M-10. |
| TC-092 | HU-009 / CA-04 | Mostrar gris un cupo libre que no completa la duración mínima | Negativo | Tabla de Decisión | 1 especialista Ana 09:00–13:00; cita confirmada 12:00–12:30; servicio con mínimo 60 | 1. Consultar 12:30–13:00. | Intervalo 12:30; mínimo 60 | Gris con el texto "No alcanza la duración mínima" (M-08). |
| TC-093 | HU-009 / CA-04 | Gris cuando el tope de 2 h impide completar la mínima | Negativo | Tabla de Decisión | Peinado (mínimo 90); Ana ya tiene 60 min de Peinado confirmados ese día | 1. Consultar los intervalos libres. | Tope: 60 + 90 = 150 min > 120 | Los intervalos se muestran grises para Ana. |
| TC-094 | HU-009 / CA-04 | Gris cuando el cruce del mismo beneficiario impide completar | Negativo | Tabla de Decisión | Ana tiene a Ana Pérez Ruiz con Corte 10:00–11:00; Tinte (mínimo 60) | 1. Elegir beneficiario Ana Pérez Ruiz y mirar 10:30. 2. Repetir con beneficiario Luisa Ramos. | 10:30; beneficiarios Ana Pérez Ruiz y Luisa Ramos | Para Ana Pérez Ruiz el intervalo es gris; para Luisa Ramos es verde. |
| TC-095 | HU-009 / CA-04 | Respetar el especialista de una cita confirmada | Negativo | Tabla de Decisión | Ana 09:00–13:00; Rosa 09:00–18:00; cita confirmada de Rosa 12:00–13:00; servicio Tinte (mínimo 60) | 1. Intentar seleccionar 12:30–13:30. | Rango 12:30–13:30 | No es seleccionable: solo Rosa cubre hasta las 13:30 y está ocupada; no se mueve la cita confirmada a Ana. |
| TC-096 | HU-009 / CA-04 | Contar una cita con "Requiere atención" en la disponibilidad | Positivo | EP | 1 especialista; cita con "Requiere atención" 10:00–11:00 | 1. Consultar 10:00. | Intervalo 10:00 | Rojo "Reservado": la cita sigue ocupando cupo. |
| TC-097 | HU-009 / CA-06 | Refrescar la disponibilidad en 30 s o menos | Límite | BVA | Ana mirando 15:00; otro cliente toma el último cupo | 1. Esperar sin interactuar. | 30 s | El color cambia a no disponible a más tardar a los 30 s. |
| TC-098 | HU-009 / CA-07 | No exponer datos de otros clientes | Negativo | EP | Reservas de otros clientes en 15:00 | 1. Inspeccionar la respuesta de la API de disponibilidad. | GET /disponibilidad | La respuesta no incluye nombres, correos ni celulares. |
| TC-099 | HU-009 / P-25 | No ofrecer un intervalo si el cálculo excede 1 s | Negativo | EP | Simular un cálculo de más de 1 s `[SUPUESTO]` | 1. Consultar disponibilidad. | Tiempo de cálculo 1,5 s | El intervalo no se ofrece y el resto de la vista responde en menos de 2 s. |
| TC-100 | HU-010 / CA-01 | Crear un bloqueo de 10 min con contador | Positivo | Flujo E2E | Ana verificada; Corte 15/12/2026 15:00 disponible | 1. Seleccionar 15:00. | Intervalo 15:00 | Se bloquea 1 cupo y se muestra el contador regresivo desde 10:00. |
| TC-101 | HU-010 / CA-02 | Aceptar 4 intervalos consecutivos y rechazar el 5.º | Límite | BVA | Tinte; 15:00 a 17:00 disponibles | 1. Seleccionar 15:00, 15:30, 16:00 y 16:30. 2. Agregar 17:00. | 4 y 5 intervalos | Los 4 se aceptan; el 5.º se rechaza por superar 2 horas. |
| TC-102 | HU-010 / CA-02 | Rechazar un intervalo no contiguo | Negativo | EP | 15:00 seleccionado | 1. Intentar agregar 16:30. | 15:00 y 16:30 | No se agrega; se muestra M-11. |
| TC-103 | HU-010 / CA-02 | No agregar un intervalo que deja el rango sin especialista | Negativo | EP | Escenario de Ana/Rosa/Lucía con 12:00–14:00 sin cobertura | 1. Seleccionar 12:00, 12:30 y 13:00. 2. Agregar 13:30. | 13:30 | No se agrega y se muestra M-10. |
| TC-104 | HU-010 / CA-03 | No reiniciar el contador al agregar intervalos | Positivo | EP | Selección de 15:00 hace 4 min | 1. Agregar 15:30. | Contador en 06:00 | El contador sigue en 06:00, no vuelve a 10:00. |
| TC-105 | HU-010 / CA-04 | Tope de 2 h acumulado por cuenta: 90 + 60 supera | Límite | BVA | Ana tiene Corte Confirmada de 90 min el mismo día | 1. Seleccionar 60 min más. | 90 + 60 = 150 min | Se rechaza con M-12. |
| TC-106 | HU-010 / CA-04 | Tope de 2 h acumulado por cuenta: 90 + 30 es exacto | Límite | BVA | Ana tiene Corte Confirmada de 90 min el mismo día | 1. Seleccionar 30 min más. | 90 + 30 = 120 min | Se acepta. |
| TC-107 | HU-010 / CA-04 | La cita Atendida suma al tope | Positivo | Tabla de Decisión | Ana tiene Corte Atendida de 120 min el mismo día | 1. Seleccionar 30 min más. | Atendida 120 + 30 | Se rechaza con M-12. |
| TC-108 | HU-010 / CA-04 | La cita No asistió no suma al tope | Positivo | Tabla de Decisión | Ana tiene Corte No asistió de 120 min el mismo día | 1. Seleccionar 120 min. | No asistió 120 + 120 | Se acepta. |
| TC-109 | HU-010 / CA-05 | Rechazar el cruce del mismo beneficiario y permitir beneficiarios distintos | Negativo | Tabla de Decisión | Ana Pérez Ruiz tiene Corte 10:00–11:00 | 1. Para Ana Pérez Ruiz, seleccionar Tinte 10:30. 2. Para Luisa Ramos, seleccionar Tinte 10:30. | 10:30; beneficiarios distintos | Para Ana Pérez Ruiz se rechaza con M-13 y el detalle de la cita; para Luisa Ramos se permite. |
| TC-110 | HU-010 / CA-06 | Mantener un solo bloqueo por cuenta | Positivo | EP | Ana bloqueó Corte 15:00 | 1. Cambiar a Tinte 16:00. | Corte 15:00 → Tinte 16:00 | Se libera el bloqueo de 15:00 y queda solo el de 16:00. |
| TC-111 | HU-010 / CA-07 | Mantener el bloqueo a los 9 min 59 s | Límite | BVA | Selección de 15:00 con la sesión activa | 1. Esperar 9:59. | 9:59 | El bloqueo sigue vigente. |
| TC-112 | HU-010 / CA-07 | Liberar el bloqueo a los 10 min y avisar por correo | Límite | BVA | Selección de 15:00 con la sesión activa | 1. Esperar 10:01 sin enviar. | 10:01 | El cupo se libera, no hay reserva, llega un correo y la selección sigue en pantalla sin indicador adicional. |
| TC-113 | HU-010 / CA-08 | Un bloqueo consume solo un cupo | Positivo | EP | 3 especialistas; Ana bloquea 15:00 | 1. Otro cliente consulta 15:00. | 1 bloqueo de 3 cupos | El otro cliente ve 15:00 Disponible. |
| TC-114 | HU-010 / CA-09 | Dos clientes disputan el último cupo | Positivo | Flujo E2E | Queda 1 cupo a las 15:00 | 1. Ana y Luis seleccionan 15:00 a la vez. | 2 peticiones simultáneas | Solo uno obtiene el bloqueo; el otro ve M-05 y la vista se refresca. |
| TC-115 | HU-010 / CA-10 | Liberar el bloqueo al cerrar sesión | Positivo | EP | Ana bloqueó 15:00 | 1. Cerrar sesión. 2. Otro cliente consulta 15:00. | Cierre de sesión | El cupo está libre. |
| TC-116 | HU-010 / CA-10 | Liberar el bloqueo al expirar la sesión | Positivo | EP | Ana bloqueó 15:00 y cierra la pestaña | 1. Esperar 61 s. 2. Otro cliente consulta. | 61 s | El bloqueo se libera con la sesión. |
| TC-117 | HU-010 / CA-11 | Definir el beneficiario antes de elegir intervalos | Positivo | EP | Ana en el flujo de reserva | 1. Dejar "Yo". 2. Cambiar a una persona con nombre. | Beneficiario: Luisa Ramos | El cruce se valida con el beneficiario elegido. |
| TC-118 | HU-010 / CA-12 | Rechazar una selección menor que la duración mínima | Negativo | EP | Tinte con mínimo 60 | 1. Seleccionar 30 min. 2. Continuar. | 30 min | Se muestra M-09 con n=60. |
| TC-119 | HU-010 / CA-13 | El correo sin verificar no bloquea intervalos | Negativo | EP | Cliente con correo sin verificar | 1. Intentar seleccionar 15:00. | Intervalo 15:00 | No se crea bloqueo; aviso con reenvío del correo. |
| TC-120 | HU-010 / RN-20 | Comparar nombres sin mayúsculas, tildes ni espacios sobrantes | Positivo | Tabla de Decisión | Cita de "Luisa Ramos" 10:00–11:00 | 1. Seleccionar 10:30 con "luisa  RAMOS". 2. Repetir con "Muñoz" y "Munoz" en dos citas. | luisa  RAMOS; Muñoz vs Munoz | El primero se trata como la misma persona (cruce); Muñoz y Munoz son personas distintas (la ñ se distingue). |
| TC-121 | HU-010 / CA-05 | Rechazar código de script en el nombre del beneficiario | Negativo | EP | Ana en el flujo de reserva | 1. Escribir el nombre. 2. Enviar. | Nombre: <script>alert(1)</script> | Se rechaza por formato; nunca se ejecuta en la agenda del administrador. |
| TC-122 | HU-011 / CA-01, CA-04 | Enviar una solicitud válida | Positivo | Flujo E2E | Ana con bloqueo de Corte 15/12/2026 15:00–15:30 | 1. Revisar el resumen. 2. Enviar. | Beneficiario: Yo | Se crea la reserva Pendiente de aprobación con código único no predecible y se avisa a los administradores. |
| TC-123 | HU-011 / CA-02 | Exigir el nombre si el beneficiario es otra persona | Negativo | EP | Resumen abierto | 1. Elegir otra persona sin escribir el nombre. 2. Enviar. | Nombre vacío | No se envía; el nombre es obligatorio. |
| TC-124 | HU-011 / CA-02 | Equivaler el titular escrito como tercero a "Yo" | Positivo | EP | Ana Pérez Ruiz con Corte 10:00–11:00 | 1. Reservar para tercero "ana pérez ruiz" a las 10:30. | ana pérez ruiz | Se trata como "Yo" y se rechaza por cruce (M-13). |
| TC-125 | HU-011 / CA-03 | Revalidar en el servidor un servicio desactivado | Negativo | EP | Ana con selección de Corte | 1. El administrador desactiva Corte. 2. Ana envía. | Corte inactivo | No se crea la reserva y se indica el motivo. |
| TC-126 | HU-011 / CA-03 | Rechazar el envío con el correo sin verificar | Negativo | EP | Cliente sin verificar | 1. Enviar la petición directo a la API. | POST /reservas | El servidor rechaza la solicitud. |
| TC-127 | HU-011 / CA-05 | Aceptar con el bloqueo vencido si el cupo sigue libre | Positivo | EP | Bloqueo vencido y cupo libre | 1. Enviar. | Bloqueo vencido hace 2 min | La reserva se crea y el cupo se toma de forma atómica. |
| TC-128 | HU-011 / CA-05 | Rechazar con el bloqueo vencido si otro tomó el cupo | Negativo | EP | Bloqueo vencido y Luis tomó el cupo | 1. Enviar. | Cupo ocupado | No se crea la reserva y se indica el motivo. |
| TC-129 | HU-011 / CA-07 | No duplicar con un doble toque | Negativo | EP | Resumen abierto | 1. Tocar Enviar dos veces rápido. | 2 peticiones iguales | Existe una sola reserva; el reintento devuelve la misma. |
| TC-130 | HU-011 / CA-08 | Aclarar en la pantalla de éxito que no está confirmada | Positivo | EP | Solicitud enviada | 1. Ver la pantalla de éxito. | Solicitud enviada | Dice que la cita aún no está confirmada y que se puede aprobar hasta 30 min antes. |
| TC-131 | HU-011 / CA-09 | Rechazar por anticipación vencida con el bloqueo vigente | Negativo | BVA | Son las 10:00; bloqueó 11:00; el bloqueo vence a las 10:10 | 1. Enviar a las 10:05. | Envío 10:05 para las 11:00 | Se rechaza con M-06 y se libera el bloqueo. |
| TC-132 | HU-011 / CA-09 | Aceptar el envío exacto a 60 min del inicio | Límite | BVA | Bloqueó 11:00 | 1. Enviar a las 10:00:00. | Envío 10:00:00 para las 11:00 | Se acepta. |
| TC-133 | HU-011 / CA-10 | Aceptar la 5.ª solicitud pendiente | Límite | BVA | Ana tiene 4 solicitudes pendientes | 1. Enviar una más. | 5.ª solicitud | Se acepta. |
| TC-134 | HU-011 / CA-10 | Rechazar la 6.ª solicitud pendiente | Límite | BVA | Ana tiene 5 solicitudes pendientes | 1. Enviar una más. | 6.ª solicitud | Se rechaza con M-14. |
| TC-135 | HU-012 / CA-01 | Ver la agenda por día con cupos libres | Positivo | EP | Citas el 15/12/2026 | 1. Abrir la vista del día. | Fecha 15/12/2026 | Muestra intervalos de 30 min con reservas, especialista y cupos libres. |
| TC-136 | HU-012 / CA-02 | Filtrar por estado y buscar por código | Positivo | EP | Citas Pendiente y Confirmada | 1. Filtrar por Pendiente. 2. Buscar un código. | Estado: Pendiente | Solo se listan las pendientes; la búsqueda devuelve la cita. |
| TC-137 | HU-012 / CA-03 | Ordenar pendientes por cita más próxima con su límite | Positivo | EP | 3 pendientes con inicios 11:00, 15:00 y 09:30 | 1. Abrir las pendientes. | Inicios 09:30, 11:00, 15:00 | Orden 09:30, 11:00, 15:00; cada una muestra su límite de revisión. |
| TC-138 | HU-012 / CA-04 | Ver el detalle completo de una cita | Positivo | EP | Cita de Ana confirmada con Lucía | 1. Abrir el detalle. | Cita de Ana | Muestra código, cliente, celular, beneficiario, servicio, fecha, rango, estado, especialista, indicador e historial. |
| TC-139 | HU-012 / CA-05 | Una cita con "Requiere atención" admite todas las acciones | Positivo | EP | Cita con "Requiere atención" | 1. Abrir el detalle. 2. Reasignar. | Cita con indicador | Las acciones están disponibles y el indicador no las bloquea. |
| TC-140 | HU-012 / CA-06 | Destacar las citas con modificación pendiente | Positivo | EP | Cita con modificación pendiente | 1. Abrir la agenda. | 15:00–16:00 a 17:00–18:00 | Se destaca y muestra el horario vigente y el solicitado. |
| TC-141 | HU-014 / CA-01 | Solo rechazar solicitudes pendientes | Negativo | EP | Cita Confirmada | 1. Intentar rechazar. | Estado Confirmada | La acción no está disponible o el servidor la rechaza. |
| TC-142 | HU-014 / CA-02 | Exigir el motivo del rechazo | Negativo | EP | Solicitud pendiente | 1. Rechazar sin motivo. | Motivo vacío | No se rechaza; el motivo es obligatorio. |
| TC-143 | HU-014 / CA-03 | Rechazar con motivo, liberar el cupo y avisar | Positivo | Flujo E2E | Solicitud pendiente de Ana | 1. Rechazar con el motivo predefinido. | Motivo: Falta de disponibilidad de especialistas | Estado Rechazada; el cupo se libera; Ana recibe el motivo. |
| TC-144 | HU-013 / CA-01 | Aprobar a los 30 min exactos del inicio | Límite | BVA | Solicitud para las 15:00 | 1. Aprobar a las 14:30:00. | 14:30:00 | Se aprueba. |
| TC-145 | HU-013 / CA-01 | No aprobar a los 29 min 59 s del inicio | Límite | BVA | Solicitud para las 15:00 | 1. Aprobar a las 14:30:01. | 14:30:01 | No se aprueba. |
| TC-146 | HU-013 / CA-02 | Exigir elegir especialista | Negativo | EP | Solicitud pendiente | 1. Aprobar sin especialista. | Especialista vacío | No se aprueba. |
| TC-147 | HU-013 / CA-03 | Ofrecer solo especialistas elegibles | Positivo | Tabla de Decisión | Solicitud 10:00–11:00; Ana ocupada, Rosa ausente, Lucía libre | 1. Abrir la lista de especialistas. | Ana, Rosa, Lucía | Solo se ofrece Lucía. |
| TC-148 | HU-013 / CA-04 | Sugerir qué cita reasignar con cupos fragmentados | Negativo | Tabla de Decisión | Ana: cita 10:00–10:30; Rosa: cita 10:30–11:00; solicitud pendiente 10:00–11:00 | 1. Intentar aprobar. | Ana y Rosa | Indica mover la cita de 10:30 de Rosa a Ana; tras reasignar, se aprueba con Rosa. |
| TC-149 | HU-013 / CA-05 | Confirmar y avisar al cliente | Positivo | EP | Solicitud pendiente de Ana | 1. Aprobar con Lucía. | Lucía | Estado Confirmada y aviso al cliente por correo y en la app. |
| TC-150 | HU-013 / CA-06 | Rechazar la aprobación si el cliente canceló | Negativo | Flujo E2E | Admin revisando; Ana cancela a la vez | 1. Aprobar. | Cancelación concurrente | La aprobación se rechaza y se refresca la información. |
| TC-151 | HU-013 / CA-07 | Impedir un especialista que deja inviable otra pendiente | Negativo | Tabla de Decisión | Ana 09:00–13:00; Rosa 09:00–18:00; pendientes A 12:00–13:00 y B 12:30–13:30 | 1. Aprobar A con Rosa. | A con Rosa; B queda sin especialista | Se muestra M-18 sugiriendo a Ana; la elección de Rosa se bloquea. |
| TC-152 | HU-013 / CA-06 | Dos administradores asignan al mismo especialista a la vez | Negativo | Flujo E2E | Dos pendientes que se cruzan 10:00–11:00 y 10:30–11:30 | 1. Marta aprueba con Ana. 2. Rosa aprueba la otra con Ana en el mismo segundo. | Ana asignada dos veces | Solo una aprobación se confirma; la otra se rechaza. |
| TC-153 | HU-015 / CA-01, CA-02, CA-03 | Reasignar a un especialista libre | Positivo | Flujo E2E | Cita de Rosa 15/12/2026 10:00–11:00; Ana libre | 1. Reasignar a Ana. | Rosa → Ana | La fecha, hora y estado no cambian; el historial guarda anterior y nuevo. |
| TC-154 | HU-015 / CA-01 | No reasignar a un especialista ocupado | Negativo | EP | Ana ocupada 10:00–10:30 | 1. Intentar reasignar a Ana. | Ana | No se ofrece o se rechaza. |
| TC-155 | HU-015 / CA-04 | Quitar "Requiere atención" al resolver el conflicto | Positivo | EP | Cita con indicador por ausencia de Rosa | 1. Reasignar a Lucía. | Rosa → Lucía | El indicador desaparece. |
| TC-156 | HU-015 / CA-05 | Avisar al cliente del nuevo especialista | Positivo | EP | Reasignación hecha | 1. Revisar los avisos de Ana. | Lucía | Correo y aviso en la app con el nuevo especialista. |
| TC-157 | HU-015 / CA-07 | Mantener la modificación al reasignar | Positivo | EP | Cita con modificación pendiente | 1. Reasignar. | Rosa → Ana | La modificación pendiente sigue vigente. |
| TC-158 | HU-016 / CA-01, CA-02, CA-03 | Cancelar una cita confirmada con motivo | Positivo | Flujo E2E | Cita confirmada de Ana | 1. Cancelar con motivo y confirmación. | Motivo: Especialista enferma | Estado Cancelada por el centro; cupo libre; Ana recibe aviso con el motivo. |
| TC-159 | HU-016 / CA-01 | Exigir motivo y confirmación | Negativo | EP | Cita confirmada | 1. Cancelar sin motivo. | Motivo vacío | No se cancela. |
| TC-160 | HU-016 / CA-04 | Cancelar también la modificación pendiente | Positivo | EP | Cita con modificación pendiente | 1. Cancelar la cita. | 15:00–16:00 → 17:00–18:00 | Se cancela la modificación, se liberan ambos cupos y se avisa a Ana. |
| TC-161 | HU-017 / CA-01 | Solo registrar asistencia en citas confirmadas | Negativo | EP | Cita Rechazada | 1. Intentar marcar Atendida. | Estado Rechazada | No se permite. |
| TC-162 | HU-017 / CA-02 | No marcar antes de la hora de inicio | Límite | BVA | Cita 15:00 | 1. Marcar a las 14:59:59. | 14:59:59 | No se permite. |
| TC-163 | HU-017 / CA-02 | Marcar a la hora de inicio | Límite | BVA | Cita 15:00 | 1. Marcar Atendida a las 15:00:00. | 15:00:00 | Estado Atendida. |
| TC-164 | HU-017 / CA-03 | No cambiar un estado final | Negativo | EP | Cita Atendida | 1. Intentar pasarla a No asistió. | Atendida → No asistió | No se permite. |
| TC-165 | HU-017 / CA-04 | Registrar quién y cuándo marcó | Positivo | EP | Cita confirmada pasada | 1. Marcar No asistió. 2. Ver el historial. | Marta | El historial guarda a Marta, fecha y hora. |
| TC-166 | HU-017 / CA-06 | No cerrar automáticamente una cita pasada | Positivo | EP | Cita de ayer sin marcar | 1. Consultar su estado. | Cita 14/12/2026 | Sigue Confirmada y cuenta para el tope de 2 h. |
| TC-167 | HU-017 / CA-07 | Cancelar la modificación al registrar asistencia | Positivo | EP | Cita con modificación pendiente, ya iniciada | 1. Marcar Atendida. | Cita con modificación | La modificación se cancela y se libera su cupo. |
| TC-168 | HU-018 / CA-01 | Rechazar por sistema cuando faltan menos de 30 min | Límite | BVA | Solicitud pendiente para las 15:00 | 1. Esperar hasta las 14:30:01 y la corrida del barrido. | 14:30:01 | Estado Rechazada con "No fue revisada a tiempo". |
| TC-169 | HU-018 / CA-01 | Seguir pendiente con exactamente 30 min | Límite | BVA | Solicitud pendiente para las 15:00 | 1. Consultar a las 14:30:00. | 14:30:00 | Sigue Pendiente de aprobación. |
| TC-170 | HU-018 / CA-02 | Avisar y liberar el cupo al vencer | Positivo | EP | Solicitud vencida | 1. Revisar el aviso y la disponibilidad. | Solicitud de Ana | Ana recibe el aviso y el cupo se libera. |
| TC-171 | HU-018 / CA-03 | Destacar pendientes que inician en menos de 2 h | Positivo | EP | Pendiente que inicia en 1 h 50 min | 1. Abrir la agenda. | Inicio en 1:50 | Se destaca. |
| TC-172 | HU-018 / CA-04 | Barrido de vencimientos como máximo cada minuto | Límite | BVA | Límite 14:30:00 | 1. Observar hasta las 14:31:00. | 14:31:00 | La solicitud ya está Rechazada. |
| TC-173 | HU-020 / CA-01, CA-03, CA-04 | Cancelar una cita confirmada | Positivo | Flujo E2E | Cita confirmada de Ana 15:00 | 1. Cancelar con confirmación. | Motivo opcional vacío | Estado Cancelada; cupo liberado; los administradores reciben aviso en la app. |
| TC-174 | HU-020 / CA-02 | Permitir cancelar 1 s antes del inicio | Límite | BVA | Cita 15:00 | 1. Cancelar a las 14:59:59. | 14:59:59 | Se cancela. |
| TC-175 | HU-020 / CA-02 | No permitir cancelar desde la hora de inicio | Límite | BVA | Cita 15:00 | 1. Cancelar a las 15:00:00 por la UI y por la API. | 15:00:00 | La opción no está y el servidor rechaza. |
| TC-176 | HU-020 / CA-05 | No reactivar una cita cancelada | Negativo | EP | Cita Cancelada | 1. Buscar una opción de reactivar. | Cita cancelada | No existe; se debe crear una nueva solicitud. |
| TC-177 | HU-024 / CA-01 | Modificar a 2 h exactas del inicio | Límite | BVA | Cita confirmada 15:00 | 1. Solicitar el cambio a las 13:00:00. | 13:00:00 | Se permite. |
| TC-178 | HU-024 / CA-02 | No modificar a menos de 2 h del inicio | Límite | BVA | Cita confirmada 15:00 | 1. Solicitar el cambio a las 13:00:01 por la UI y la API. | 13:00:01 | La opción no está y el servidor rechaza. |
| TC-179 | HU-024 / CA-03 | Solo cambiar fecha y horario | Negativo | EP | Cita de Corte | 1. Intentar cambiar el servicio. | Corte → Tinte | No es editable; se debe cancelar y crear otra. |
| TC-180 | HU-024 / CA-04 | Validar anticipación al seleccionar y al enviar | Negativo | BVA | Son las 10:00; nuevo horario 11:00 | 1. Seleccionar 11:00. 2. Enviar a las 10:05. | Envío 10:05 | Se rechaza por anticipación (M-06). |
| TC-181 | HU-024 / CA-04 | Permitir solapar el nuevo horario con la propia cita | Positivo | EP | Cita confirmada 15:00–16:00 de Ana | 1. Solicitar 15:30–16:30. | 15:00–16:00 → 15:30–16:30 | Se acepta: el cruce solo ignora la propia cita. |
| TC-182 | HU-024 / CA-04 | Rechazar el cruce con otra cita del mismo beneficiario | Negativo | EP | Ana Pérez Ruiz con citas 15:00–16:00 y 17:00–18:00 | 1. Mover la primera a 17:30–18:30. | 17:30–18:30 | Se rechaza con M-13. |
| TC-183 | HU-024 / CA-05 | Conservar la original de una cita Confirmada | Positivo | Flujo E2E | Cita confirmada 15/12/2026 15:00–16:00 con Ana | 1. Solicitar 17:00–18:00. 2. Consultar la cita. | 15:00 → 17:00 | La cita sigue en 15:00 con Ana, con "Modificación pendiente"; ambos cupos retenidos. |
| TC-184 | HU-024 / CA-06 | Aplicar de inmediato en una cita Pendiente | Positivo | EP | Cita Pendiente 15:00 | 1. Solicitar 16:00. | 15:00 → 16:00 | La cita queda Pendiente con 16:00. |
| TC-185 | HU-024 / CA-08 | Solo una modificación pendiente y poder retirarla | Positivo | EP | Cita con modificación pendiente | 1. Intentar otra. 2. Retirar la existente. | Segunda modificación | No permite una segunda; al retirar, la original sigue vigente. |
| TC-186 | HU-024 / CA-10 | Aplicar el bloqueo de 10 min y permitir varias modificaciones | Positivo | EP | Cita con 3 modificaciones previas | 1. Elegir un nuevo horario. 2. Revisar el bloqueo. | 4.ª modificación | Se bloquea 10 min el nuevo horario; no hay máximo. |
| TC-187 | HU-024 / CA-11 | Cancelar una cita con modificación pendiente | Positivo | EP | Cita con modificación pendiente | 1. Ana cancela. | Cita con modificación | Se cancela la modificación y se liberan ambos cupos. |
| TC-188 | HU-024 / CA-12 | Contar una sola vez la cita en intervalos solapados | Positivo | EP | 1 especialista Ana; cita 15:00–16:00 | 1. Solicitar 15:30–16:30. | Capacidad 1 | Se acepta: el intervalo 15:30 cuenta la cita una vez. |
| TC-189 | HU-024 / CA-04 | Mantener la duración si la cita ya es menor que la nueva mínima | Positivo | EP | Cita de Tinte de 60 min; mínimo cambió a 90 | 1. Modificar solo el horario. | 60 min | Se acepta con 60 min. |
| TC-190 | HU-024 / CA-09 | Avisar a los administradores y registrar el historial | Positivo | EP | Solicitud de modificación enviada | 1. Revisar avisos e historial. | 15:00 → 17:00 | Todos los administradores activos reciben aviso en app y correo; el historial guarda horarios. |
| TC-191 | HU-025 / CA-02 | Aprobar la modificación con especialista libre | Positivo | Flujo E2E | Modificación pendiente 15:00 → 17:00; Lucía libre a las 17:00 | 1. Aprobar con Lucía. | Lucía | La cita pasa a 17:00 con Lucía, sigue Confirmada, el cupo original se libera y se avisa a Ana. |
| TC-192 | HU-025 / CA-02 | Aprobar ignorando solo la propia cita | Positivo | EP | Modificación 15:00–16:00 → 15:30–16:30 con Ana | 1. Aprobar con Ana. | Ana | Se aprueba: Ana no se considera ocupada por la propia cita. |
| TC-193 | HU-025 / CA-02 | Rechazar la aprobación si apareció un bloqueo | Negativo | EP | Modificación a 17:00–18:00; el administrador bloquea 17:00–18:00 | 1. Aprobar. | Bloqueo 17:00–18:00 | La aprobación se rechaza y se refresca; la original sigue vigente. |
| TC-194 | HU-025 / CA-03 | Rechazar con motivo | Positivo | Flujo E2E | Modificación pendiente | 1. Rechazar con motivo. | Motivo: Sin disponibilidad a esa hora | La cita sigue Confirmada en su horario; se libera el nuevo cupo; Ana recibe el motivo. |
| TC-195 | HU-025 / CA-04 | Vencer el plazo de revisión | Límite | BVA | Cita 17:00; modificación a 19:00; ahora 18:30:01 | 1. Esperar el barrido. | min(18:30, 17:00) = 17:00 | Se rechaza con "No fue revisada a tiempo" y la original sigue Confirmada. |
| TC-196 | HU-025 / CA-05 | Rechazar la aprobación si el cliente retiró la modificación | Negativo | Flujo E2E | Admin revisando; Ana retira a la vez | 1. Aprobar. | Retiro concurrente | La aprobación se rechaza y se refresca. |
| TC-197 | HU-025 / CA-06 | Registrar en el historial quién, cuándo y horarios | Positivo | EP | Modificación aprobada | 1. Abrir el historial. | Marta | Guarda quién, cuándo, horario anterior y nuevo. |
| TC-198 | HU-019 / CA-01, CA-02 | Separar próximas e historial con sus datos | Positivo | EP | Ana con 1 cita futura y 2 pasadas (una No asistió) | 1. Abrir Mis reservas. | 3 citas | Próximas e historial separados; cada cita muestra código, servicio, beneficiario, fecha, rango y estado (incluido No asistió). |
| TC-199 | HU-019 / CA-03 | Mostrar motivo, especialista, aviso y modificación en el detalle | Positivo | EP | Cita confirmada con "Requiere atención" y modificación pendiente | 1. Abrir el detalle. | Cita de Ana | Muestra especialista, aviso "Requiere atención" y la modificación con su horario solicitado. |
| TC-200 | HU-019 / CA-04 | No ver reservas de otra cuenta | Negativo | EP | Sesión de Ana; cita de Luis con código RES-0099 | 1. Pedir RES-0099 por la API. | GET /reservas/RES-0099 | Responde 403 o 404; no se muestran datos de Luis. |
| TC-201 | HU-026 / CA-01 | Editar nombre, correo y celular | Positivo | Flujo E2E | Sesión de Ana | 1. Cambiar los tres datos. 2. Guardar. | Nombre: Ana Pérez Ruiz de López; celular: 912345678; correo: ana.nueva@dominio.com | Se guardan nombre y celular; el correo queda pendiente de verificación. |
| TC-202 | HU-026 / CA-02 | Rechazar un celular inválido | Negativo | EP | Sesión de Ana | 1. Guardar el celular. | Celular: 12345 | Error junto al campo. |
| TC-203 | HU-026 / CA-03 | Rechazar un correo de otra cuenta | Negativo | EP | Existe luis.mendoza@dominio.com | 1. Cambiar el correo a ese. | luis.mendoza@dominio.com | Se rechaza con M-16. |
| TC-204 | HU-026 / CA-03 | Rechazar un correo con invitación pendiente | Negativo | EP | Invitación pendiente a rosa.quispe@glamtime.pe | 1. Cambiar el correo a ese. | rosa.quispe@glamtime.pe | Se rechaza. |
| TC-205 | HU-026 / CA-03 | Rechazar al verificar si otra cuenta lo tomó | Negativo | Flujo E2E | Ana pide ana.nueva@dominio.com; antes de verificar se registra otro cliente con ese correo | 1. Ana abre el enlace. | ana.nueva@dominio.com | La verificación se rechaza. |
| TC-206 | HU-026 / CA-04 | Pedir la contraseña actual para cambiar el correo | Negativo | EP | Sesión de Ana | 1. Cambiar el correo con contraseña incorrecta. 2. Repetir con la correcta. | Clave0000! y Clave2026! | Con la incorrecta aparece M-17; con la correcta se envía la verificación. |
| TC-207 | HU-026 / CA-04 | Mantener el correo anterior hasta verificar y no avisarle | Positivo | EP | Cambio de correo pedido | 1. Iniciar sesión con el correo anterior. 2. Revisar el buzón anterior. | ana.perez@dominio.com | El correo anterior sigue funcionando y no recibe aviso del cambio. |
| TC-208 | HU-026 / CA-05 | Avisar en la app y registrar el historial | Positivo | EP | Cambio de celular hecho | 1. Abrir avisos e historial. | Celular: 912345678 | Aviso en la app y registro con quién, cuándo y valores anterior y nuevo. |
| TC-209 | HU-026 / CA-06 | Actualizar las citas "Yo" al cambiar el nombre | Positivo | Flujo E2E | Ana tiene citas "Yo" y una para Luisa Ramos | 1. Cambiar el nombre. 2. Ver las citas. 3. Reservar de nuevo para "Yo" en un horario cruzado. | Nombre: Ana Pérez Ruiz de López | Las citas "Yo" muestran el nombre nuevo; la de Luisa no cambia; el cruce de "Yo" sigue rechazándose (M-13). |
| TC-210 | HU-026 / CA-07 | No editar el perfil de otra cuenta | Negativo | EP | Sesión de Ana | 1. Enviar el cambio de perfil con el ID de Luis. | PUT /clientes/{id de Luis} | Responde 403. |
| TC-211 | HU-026 / CA-03 | Solo una cuenta verifica el mismo correo nuevo | Negativo | Flujo E2E | Ana y Luis piden el mismo correo nuevo | 1. Ambas abren el enlace casi a la vez. | nuevo@dominio.com | Solo una verifica; la otra se rechaza. |
| TC-212 | DoD / RNF-02 | Flujo de reserva en navegadores soportados | Positivo | Flujo E2E | Cliente verificado | 1. Reservar un Corte en Chrome, Edge, Safari de escritorio, Safari iOS y Chrome Android. | 5 navegadores | El flujo completo funciona igual en los cinco. |
| TC-213 | DoD / RNF-01, RNF-03 | Percentil 95 menor a 2 s con 5 usuarios | Límite | BVA | 5 usuarios simultáneos reservando | 1. Ejecutar la prueba de carga de 10 min `[SUPUESTO]`. | 5 usuarios; p95 < 2 s | El percentil 95 de las llamadas a APIs es menor a 2 s. |
| TC-214 | DoD / RNF-05 | Tasa de error menor a 5 % | Límite | BVA | Prueba de carga de 10 min | 1. Medir la tasa de error. | Error < 5 % | La tasa de error es menor a 5 %. |
| TC-215 | DoD / Accesibilidad | Ningún estado se comunica solo con color | Positivo | EP | Pantalla de horarios | 1. Revisar los 5 estados con escala de grises. | Verde, azul, amarillo, rojo, gris | Cada estado lleva texto o ícono. |
| TC-216 | DoD / Trazabilidad | Registrar cada cambio de estado | Positivo | EP | Solicitud aprobada | 1. Abrir el historial. | Pendiente → Confirmada | Guarda quién, cuándo, estado anterior y nuevo, y motivo si aplica. |
| TC-PERF-01 | DoD / RNF-01, RNF-03 | Flujo completo de reserva con 5 usuarios: p95 menor a 2 s y errores menores a 5 % | Positivo | Prueba de carga (k6) | Servidor de QA con datos semilla; 5 cuentas de clientes verificadas | 1. Ejecutar k6 booking-flow (login, servicios, disponibilidad, bloqueo, solicitud, mis reservas). 2. Revisar umbrales en el reporte nativo de k6. | 5 usuarios virtuales, 4 iteraciones cada uno | p95 de las llamadas menor a 2 s; tasa de error menor a 5 %; más del 95 % de las verificaciones correctas. |
| TC-PERF-02 | HU-009 / P-25 | Consultar la disponibilidad de un día lleno en menos de 1 s | Límite | Prueba de carga (k6) | Día 16/12/2026 con reservas confirmadas en todo el horario de los 3 especialistas | 1. Ejecutar k6 availability. 2. Revisar el percentil 95 de la consulta de disponibilidad. | 5 usuarios virtuales durante 20 s | p95 de la consulta de disponibilidad menor a 1 s; tasa de error menor a 5 %. |
| TC-PERF-03 | HU-010 / CA-09 | Cinco usuarios disputan el último cupo: solo un bloqueo tiene éxito | Negativo | Concurrencia (k6) | 5 cuentas verificadas; Ana y Rosa ocupadas a las 10:00 del 16/12/2026, queda libre solo Lucía (un único cupo) | 1. Ejecutar k6 last-slot-race. 2. Revisar que solo quede un bloqueo vigente y que las respuestas sean 201 o 409. | 5 usuarios virtuales, 1 iteración cada uno, mismo horario (10:00 del 16/12/2026) | Exactamente un bloqueo vigente; las respuestas son 201 o 409 y no hay errores del servidor (verificaciones al 100 %). |

## 4. Cobertura por historia

| Historia | Casos |
|---|---:|
| HU-021 | 3 |
| HU-022 | 6 |
| HU-023 | 9 |
| HU-001 | 15 |
| HU-002 | 12 |
| HU-003 | 7 |
| HU-004 | 7 |
| HU-006 | 5 |
| HU-007 | 7 |
| HU-005 | 7 |
| HU-008 | 3 |
| HU-009 | 19 |
| HU-010 | 23 |
| HU-011 | 13 |
| HU-012 | 6 |
| HU-014 | 3 |
| HU-013 | 9 |
| HU-015 | 5 |
| HU-016 | 3 |
| HU-017 | 7 |
| HU-018 | 5 |
| HU-020 | 4 |
| HU-024 | 14 |
| HU-025 | 7 |
| HU-019 | 3 |
| HU-026 | 11 |
| Transversales (DoD y RNF) | 6 |
| **Total** | **219** |

## 5. Exportación

El mismo contenido está en `docs/calidad/casos-de-prueba.csv`, delimitado por comas y con codificación UTF-8 con BOM, listo para importar en Jira Xray o TestRail.

## 6. Automatización y reportes

- **API y E2E:** Playwright con reporte Allure (`tests/`, `npm run test:all` y `npm run allure`). Los E2E corren en Chrome, Edge, Safari de escritorio (WebKit), iPhone 14 y Pixel 7; TC-212 recorre el flujo de reserva completo en los cinco y TC-084 se verifica por API y por pantalla.
- **Evidencia:** cada resultado de Allure lleva la etiqueta de prioridad (P1 a P4). Los casos P1 y los que fallan adjuntan `request-response.json` con las llamadas de la API.
- **Rendimiento:** k6 (`k6/`, `node run.cjs all`) con su reporte HTML nativo en `k6/reports/`. TC-PERF-01 corresponde al escenario `booking-flow`, TC-PERF-02 a `availability` y TC-PERF-03 a `last-slot-race`.
- **TC-213 y TC-214:** describen una prueba de carga de 10 min `[SUPUESTO]`. Los escenarios k6 actuales son más cortos (`booking-flow`: 4 iteraciones por usuario con un máximo de 60 s; `availability`: 20 s; `last-slot-race`: 1 iteración), de modo que la prueba de 10 min sigue pendiente.
- **Pruebas sin ID en el catálogo:** `RESP-01` (diseño responsivo) y `TC-E2E-01` a `TC-E2E-03` existen en Playwright pero no son filas del catálogo.
