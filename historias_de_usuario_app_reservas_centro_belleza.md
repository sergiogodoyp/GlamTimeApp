# Catálogo de Historias de Usuario — App de Reservas para Centro de Belleza y Peluquería

**Versión:** 1.0  
**Fecha:** 08 de diciembre de 2026  
**Nombre:** GlamTime
**Documento base:** `requerimiento_app_reservas_centro_belleza.md` (v1.0)  
**Objetivo:** Backlog trazable de historias de usuario, con criterios de aceptación verificables, para construir el MVP y las mejoras posteriores.

---

## 1. Convenciones

### 1.1 Actores

| Código | Actor | Descripción |
| :--- | :--- | :--- |
| `ACT-01` | Administrador | Dueña del centro o especialista con permisos de gestión. Todos los administradores tienen los mismos permisos. |
| `ACT-02` | Cliente | Persona registrada que reserva para sí misma o para un familiar o amigo. |

El **especialista** es un recurso de la agenda y determina la capacidad. Solo inicia sesión si además es administrador.

### 1.2 Prioridad

* **`P0` [MVP - Crítico]:** sin esto no se puede lanzar.
* **`P1` [Alto]:** necesario para operar bien, puede salir poco después del MVP.
* **`P2` [Mejora]:** evolución posterior.

### 1.3 Glosario

| Término | Definición |
| :--- | :--- |
| **Intervalo** | Bloque de 30 minutos de la agenda (ej. 10:00–10:30). |
| **Capacidad** | Número de especialistas activos y disponibles en un intervalo. |
| **Bloqueo temporal** | Retención de un cupo durante 10 minutos mientras el cliente completa la solicitud. |
| **Reserva activa** | Reserva en estado `Pendiente de aprobación` o `Confirmada`. |
| **Cupos libres** | Capacidad − reservas activas − bloqueos temporales vigentes. |

### 1.4 Decisiones de negocio tomadas

| ID | Tema | Decisión |
| :--- | :--- | :--- |
| `D-01` | Asignación del especialista | **Alternativa B:** el administrador lo selecciona al aprobar la reserva. |
| `D-02` | Cruce de horarios | Se valida **por cuenta**: una cuenta no puede tener reservas superpuestas, aunque sean para personas distintas. |
| `D-03` | Cancelación del cliente | **Sin anticipación mínima:** puede cancelar en cualquier momento antes de la hora de inicio. |
| `D-04` | Notificaciones del MVP | **Dentro de la app y por correo.** |

### 1.5 Definition of Done (DoD) global

Toda historia se considera terminada solo si además cumple:

* **Seguridad:** HTTPS; contraseñas almacenadas como hash; permisos validados en el backend; un cliente solo accede a sus propias reservas.
* **Integridad:** las operaciones sobre cupos (bloquear, enviar, aprobar, cancelar) son transaccionales y validan disponibilidad en el servidor.
* **Tiempo:** la fecha y hora de referencia es la del servidor, en la zona horaria del centro.
* **Trazabilidad:** todo cambio de estado registra quién, cuándo, estado anterior, estado nuevo y motivo si aplica.
* **UX:** diseño responsive (móvil primero); campos obligatorios señalados; mensajes claros de error, éxito y estado vacío; confirmación en acciones irreversibles.
* **Accesibilidad:** ningún estado se comunica solo con color; se acompaña de texto o ícono.
* **Rendimiento:** respuesta ≤ 3 s en operaciones estándar (objetivo propuesto).
* **Calidad:** pruebas automatizadas de las reglas de disponibilidad, concurrencia y estados.

---

## EP-01: Registro y Acceso

### HU-001: Registro de cliente en un solo paso
* **Trazabilidad:** `§4.1` | **Prioridad:** `P0`
* **Historia:** **Como** persona interesada en los servicios, **quiero** registrarme con pocos datos en una sola pantalla, **para** empezar a reservar rápidamente.
* **Criterios de aceptación:**
  * `CA-01` El formulario pide únicamente: nombre completo, correo, celular y contraseña. Todos son obligatorios.
  * `CA-02` Se valida el formato de correo y celular; la contraseña tiene mínimo 8 caracteres. El error se muestra junto al campo.
  * `CA-03` Si el correo ya está registrado, no se crea la cuenta y se ofrece iniciar sesión o recuperar la contraseña.
  * `CA-04` Al registrarse correctamente, el cliente queda con la sesión iniciada y ve la lista de servicios.
  * `CA-05` El registro público solo crea cuentas con rol Cliente.

### HU-002: Inicio y cierre de sesión
* **Trazabilidad:** `§2`, `§4.1` | **Prioridad:** `P0`
* **Historia:** **Como** usuario registrado, **quiero** iniciar y cerrar sesión con mis credenciales, **para** acceder de forma segura a las funciones de mi rol.
* **Criterios de aceptación:**
  * `CA-01` Con correo y contraseña válidos, el cliente accede a la reserva y el administrador a la agenda.
  * `CA-02` Con credenciales inválidas se muestra un mensaje genérico, sin revelar cuál dato falló.
  * `CA-03` Tras 5 intentos fallidos consecutivos, el acceso se bloquea 15 minutos.
  * `CA-04` Al cerrar sesión se invalida el token y se libera cualquier bloqueo temporal del cliente.
  * `CA-05` Un cliente que intenta acceder a una función de administrador recibe acceso denegado.

### HU-003: Recuperación de contraseña
* **Trazabilidad:** Propuesta (`S-01`) | **Prioridad:** `P1`
* **Historia:** **Como** usuario registrado, **quiero** restablecer mi contraseña por correo, **para** recuperar el acceso sin ayuda del centro.
* **Criterios de aceptación:**
  * `CA-01` Se envía un enlace de un solo uso que vence en 30 minutos.
  * `CA-02` El mensaje en pantalla es el mismo exista o no el correo.
  * `CA-03` Al cambiar la contraseña se cierran las sesiones activas.

---

## EP-02: Configuración del Centro

### HU-004: Gestión de servicios o especialidades
* **Trazabilidad:** `§2.1`, `§3.4` | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** crear, editar y desactivar servicios, **para** que los clientes elijan entre opciones actualizadas.
* **Criterios de aceptación:**
  * `CA-01` Un servicio tiene nombre (obligatorio y único), descripción (opcional) y estado Activo/Inactivo.
  * `CA-02` Los servicios nuevos o editados se reflejan de inmediato en el catálogo del cliente.
  * `CA-03` Un servicio inactivo no admite nuevas reservas.
  * `CA-04` No se eliminan servicios con reservas asociadas; se desactivan. Las reservas existentes y el historial no cambian (`S-02`).

### HU-005: Gestión de especialistas y sus ausencias
* **Trazabilidad:** `§4.2`, `§4.4`, `RN-01`, `RN-07` (`S-03`) | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** registrar a los especialistas y sus ausencias, **para** que la capacidad de cada horario sea real.
* **Criterios de aceptación:**
  * `CA-01` Puedo crear, editar, activar y desactivar especialistas (nombre obligatorio).
  * `CA-02` Puedo registrar la ausencia de un especialista por día completo o rango de horas (permiso, vacaciones, enfermedad).
  * `CA-03` La capacidad de cada intervalo cuenta solo especialistas activos y sin ausencia.
  * `CA-04` Si la desactivación o ausencia afecta reservas activas o deja un intervalo con más reservas que capacidad, el sistema lista las reservas afectadas antes de confirmar.
  * `CA-05` Las reservas afectadas no se cancelan automáticamente: quedan marcadas como "Requiere atención": las confirmadas se reasignan (`HU-015`) o cancelan (`HU-016`); las pendientes se rechazan (`HU-014`) si no pueden atenderse.

### HU-006: Configuración del horario semanal de atención
* **Trazabilidad:** `§3.2`, `§3.3`, `RN-08` | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** definir qué días atiendo y en qué horario cada uno, **para** que solo se ofrezcan horarios válidos.
* **Criterios de aceptación:**
  * `CA-01` Cada día de la semana puede marcarse como abierto o cerrado.
  * `CA-02` Cada día abierto admite hora de apertura y cierre propias, en múltiplos de 30 minutos.
  * `CA-03` La hora de cierre debe ser posterior a la de apertura.
  * `CA-04` El último intervalo ofrecido termina como máximo a la hora de cierre.
  * `CA-05` Si el cambio deja reservas activas fuera de horario, se listan antes de confirmar y quedan como "Requiere atención"; no se cancelan solas.

### HU-007: Fechas especiales, feriados y bloqueo de fechas
* **Trazabilidad:** `§3.2`, `§3.3`, `RN-08` | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** modificar el horario de fechas especiales o bloquearlas, **para** evitar reservas cuando no se atenderá con normalidad.
* **Criterios de aceptación:**
  * `CA-01` Puedo definir para una fecha concreta un horario distinto, que prevalece sobre el semanal.
  * `CA-02` Puedo bloquear una fecha o rango de fechas, con motivo interno opcional.
  * `CA-03` Una fecha bloqueada aparece deshabilitada para el cliente y el backend rechaza cualquier reserva en ella.
  * `CA-04` Puedo quitar el bloqueo o el horario especial; la fecha vuelve al horario semanal.
  * `CA-05` Si hay reservas activas afectadas, aplica la misma regla de `HU-006 CA-05`.

---

## EP-03: Consulta y Reserva (Cliente)

### HU-008: Consulta del catálogo de servicios
* **Trazabilidad:** `§4.2`, `§4.3` | **Prioridad:** `P0`
* **Historia:** **Como** cliente, **quiero** ver los servicios disponibles, **para** elegir el que necesito.
* **Criterios de aceptación:**
  * `CA-01` Se muestran solo servicios activos, con nombre y descripción.
  * `CA-02` Al seleccionar uno, paso directamente a elegir la fecha.
  * `CA-03` Si no hay servicios activos, se muestra un mensaje de estado vacío.

### HU-009: Consulta visual de fechas y horarios disponibles
* **Trazabilidad:** `§4.2`, `§4.4`, `§7`, `RN-01`, `RN-04`, `RN-07`, `RN-08` | **Prioridad:** `P0`
* **Historia:** **Como** cliente, **quiero** ver las fechas y los intervalos disponibles con indicadores visuales, **para** elegir un horario que sí pueda reservar.
* **Criterios de aceptación:**
  * `CA-01` No se pueden seleccionar fechas pasadas, cerradas o bloqueadas.
  * `CA-02` Los horarios se muestran en intervalos de 30 minutos dentro del horario de atención de esa fecha.
  * `CA-03` En el día actual solo se pueden elegir intervalos cuya hora de inicio sea posterior a la hora actual.
  * `CA-04` Un intervalo está disponible si sus cupos libres son ≥ 1.
  * `CA-05` Indicadores (colores propuestos, `S-04`):

    | Estado del intervalo | Color | Condición | Seleccionable |
    | :--- | :--- | :--- | :---: |
    | Disponible | Verde | Cupos libres ≥ 1 | Sí |
    | Mi selección | Azul | Bloqueado por mí | Sí (para quitarlo) |
    | Bloqueado temporalmente | Amarillo | Sin cupos y al menos uno es bloqueo temporal | No |
    | Reservado | Rojo | Sin cupos, todos ocupados por reservas activas | No |
    | No disponible | Gris | Hora pasada, sin especialistas o cruce con mi propia reserva | No |

  * `CA-06` La vista se actualiza al menos cada 30 segundos y siempre que se intente seleccionar (`S-05`).
  * `CA-07` No se muestran datos de otros clientes.

**Escenario de capacidad:**

```gherkin
Esquema del escenario: Disponibilidad según ocupación
  Dado un centro con 3 especialistas disponibles
  Y <reservas> reservas activas y <bloqueos> bloqueos vigentes de 10:00 a 11:00
  Cuando un cliente sin reservas en ese rango consulta el horario
  Entonces el intervalo se muestra como "<estado>"

  Ejemplos:
    | reservas | bloqueos | estado                   |
    | 2        | 0        | Disponible               |
    | 3        | 0        | Reservado                |
    | 2        | 1        | Bloqueado temporalmente  |
    | 1        | 1        | Disponible               |
```

### HU-010: Selección de intervalos con bloqueo temporal de 10 minutos
* **Trazabilidad:** `§4.3`, `§4.5`, `RN-02`, `RN-05`, `RN-06`, `RN-07`, `RN-09`, `D-02` | **Prioridad:** `P0`
* **Historia:** **Como** cliente, **quiero** que el cupo que selecciono se reserve temporalmente para mí, **para** completar mi solicitud sin que otra persona lo tome.
* **Criterios de aceptación:**
  * `CA-01` Al seleccionar un intervalo disponible se crea un bloqueo de 1 cupo por 10 minutos y se muestra un contador regresivo.
  * `CA-02` Puedo añadir intervalos **consecutivos**, hasta 4 (2 horas). Un intervalo no contiguo no se agrega y se explica por qué.
  * `CA-03` Los intervalos añadidos no reinician el contador, que corre desde la primera selección (`S-06`).
  * `CA-04` El máximo de 2 horas por servicio y día es **acumulado**: suma mis reservas `Pendiente`, `Confirmada` y `Atendida` de ese servicio en esa fecha, más la selección actual.
  * `CA-05` No puedo seleccionar intervalos que se superpongan con otra reserva activa de mi cuenta, de cualquier servicio y para cualquier beneficiario. Se muestra el detalle de la reserva que genera el cruce.
  * `CA-06` Una cuenta solo mantiene un bloqueo a la vez. Cambiar de servicio o fecha, quitar la selección o cancelar el proceso libera el bloqueo anterior.
  * `CA-07` Al vencer los 10 minutos, el cupo se libera automáticamente, aunque la app esté cerrada, y el cliente recibe un aviso para volver a seleccionar.
  * `CA-08` El bloqueo consume solo un cupo: si quedan especialistas libres, otros clientes pueden reservar el mismo horario.
  * `CA-09` Si dos clientes intentan tomar el último cupo a la vez, solo uno lo obtiene; el otro ve "El horario acaba de ocuparse" y la vista se refresca.

**Escenario de concurrencia y expiración:**

```gherkin
Escenario: Último cupo disputado
  Dado que queda 1 cupo libre a las 15:00
  Cuando los clientes A y B lo seleccionan al mismo tiempo
  Entonces solo uno obtiene el bloqueo
  Y el otro recibe un aviso de que el horario ya no está disponible

Escenario: Expiración del bloqueo
  Dado que un cliente bloqueó las 15:00
  Cuando transcurren 10 minutos sin enviar la solicitud
  Entonces el cupo vuelve a estar disponible para otros clientes
  Y no se registra ninguna reserva
```

### HU-011: Envío de la solicitud de reserva
* **Trazabilidad:** `§2.2`, `§4.3`, `§5`, `RN-03`, `RN-04`, `RN-05`, `RN-06`, `D-02` | **Prioridad:** `P0`
* **Historia:** **Como** cliente, **quiero** revisar y enviar mi solicitud, indicando si es para mí o para otra persona, **para** que el centro la apruebe.
* **Criterios de aceptación:**
  * `CA-01` Antes de enviar veo un resumen: servicio, fecha, hora de inicio y fin, duración y beneficiario.
  * `CA-02` El beneficiario es "Yo" por defecto; si es otra persona, su nombre es obligatorio.
  * `CA-03` Al enviar, el sistema revalida en el servidor: bloqueo vigente, hora futura, fecha y horario permitidos, capacidad, cruce y máximo de 2 horas.
  * `CA-04` Si todo es válido, se crea la reserva con código único en estado `Pendiente de aprobación`, y el bloqueo se convierte en reserva sin liberar el cupo en ningún momento.
  * `CA-05` Si alguna validación falla (ej. bloqueo vencido), no se crea la reserva y se indica el motivo y cómo continuar.
  * `CA-06` Un doble toque o un reintento por mala conexión no genera reservas duplicadas.
  * `CA-07` La pantalla de éxito aclara que la cita **aún no está confirmada**.

---

## EP-04: Gestión de Citas (Administrador)

### HU-012: Agenda y detalle de citas
* **Trazabilidad:** `§3.1` | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** ver todas las citas y la disponibilidad restante, **para** organizar la atención del centro.
* **Criterios de aceptación:**
  * `CA-01` Existe una vista por día con intervalos de 30 minutos que muestra reservas, especialista asignado y cupos libres.
  * `CA-02` Existe un listado con filtros por fecha, estado, servicio y especialista, y búsqueda por cliente o código.
  * `CA-03` Las solicitudes pendientes se destacan y se ordenan por la cita más próxima.
  * `CA-04` El detalle muestra código, cliente, celular, beneficiario, servicio, fecha, rango horario, estado, especialista e historial de cambios.

### HU-013: Aprobación de la solicitud con asignación de especialista
* **Trazabilidad:** `§3.1`, `§8`, `RN-01`, `RN-03`, `RN-07`, `D-01` | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** aprobar una solicitud eligiendo al especialista, **para** confirmar la cita sabiendo quién la atenderá.
* **Criterios de aceptación:**
  * `CA-01` Solo se aprueban solicitudes en estado `Pendiente de aprobación` cuya hora de inicio sea futura.
  * `CA-02` Seleccionar especialista es obligatorio.
  * `CA-03` Solo se ofrecen especialistas activos, sin ausencia y sin otra cita confirmada que se cruce con **todo** el rango.
  * `CA-04` Si ningún especialista está libre en todo el rango, pero hay capacidad en cada intervalo, el sistema indica qué citas reasignar para liberar a uno (`HU-015`).
  * `CA-05` Al aprobar, el estado cambia a `Confirmada` y se notifica al cliente.
  * `CA-06` Si el cliente canceló o el especialista se ocupó mientras se revisaba, la aprobación se rechaza y se refresca la información.

**Escenario de cupos fragmentados:**

```gherkin
Escenario: Hay capacidad por intervalo, pero ningún especialista libre en todo el rango
  Dado 2 especialistas, Ana y Rosa
  Y Ana tiene una cita confirmada de 10:00 a 10:30
  Y Rosa tiene una cita confirmada de 10:30 a 11:00
  Y existe una solicitud pendiente de 10:00 a 11:00
  Cuando el administrador intenta aprobarla
  Entonces el sistema propone mover la cita de 10:30 de Rosa a Ana
  Y al confirmar la reasignación, puede aprobar la solicitud con Rosa
```

### HU-014: Rechazo de la solicitud con motivo
* **Trazabilidad:** `§3.1`, `§4.6`, `§5`, `RN-03` | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** rechazar una solicitud indicando el motivo, **para** que el cliente entienda la decisión y pueda reprogramar.
* **Criterios de aceptación:**
  * `CA-01` Solo se rechazan solicitudes `Pendiente de aprobación`.
  * `CA-02` El motivo es obligatorio; se puede elegir uno predefinido (ej. "Falta de disponibilidad de especialistas") o escribirlo.
  * `CA-03` Al rechazar, el estado cambia a `Rechazada`, el cupo se libera de inmediato y se notifica al cliente con el motivo.

### HU-015: Reasignación de especialista
* **Trazabilidad:** Derivada de `D-01` y `RN-01` (`S-07`) | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** cambiar el especialista de una cita confirmada, **para** resolver ausencias o acomodar nuevas solicitudes.
* **Criterios de aceptación:**
  * `CA-01` Solo se puede reasignar a un especialista libre en todo el rango de la cita.
  * `CA-02` La fecha, hora y estado de la cita no cambian.
  * `CA-03` El cambio queda en el historial con especialista anterior y nuevo.
  * `CA-04` Al reasignar, se quita la marca "Requiere atención" si ya no hay conflicto.

### HU-016: Cancelación de una cita por el administrador
* **Trazabilidad:** `§5` | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** cancelar una cita confirmada indicando el motivo, **para** gestionar imprevistos del centro.
* **Criterios de aceptación:**
  * `CA-01` El motivo y la confirmación de la acción son obligatorios.
  * `CA-02` El estado cambia a `Cancelada`, registrando que la canceló el centro, y el cupo se libera.
  * `CA-03` El cliente es notificado con el motivo.

### HU-017: Registro de cita atendida
* **Trazabilidad:** `§5` | **Prioridad:** `P1`
* **Historia:** **Como** administrador, **quiero** marcar una cita como atendida, **para** mantener el historial fiel a lo ocurrido.
* **Criterios de aceptación:**
  * `CA-01` Solo una cita `Confirmada` puede pasar a `Atendida`.
  * `CA-02` Solo se permite una vez que llegó la hora de inicio.
  * `CA-03` `Atendida` es un estado final.

### HU-018: Vencimiento de solicitudes no revisadas
* **Trazabilidad:** Propuesta (`S-08`), `RN-04` | **Prioridad:** `P0`
* **Historia:** **Como** cliente, **quiero** que se me avise si mi solicitud no fue revisada a tiempo, **para** no quedarme esperando una cita sin respuesta.
* **Criterios de aceptación:**
  * `CA-01` Si llega la hora de inicio y la solicitud sigue `Pendiente de aprobación`, el sistema la pasa a `Rechazada` con el motivo "No fue revisada a tiempo".
  * `CA-02` Se notifica al cliente y se libera el cupo.
  * `CA-03` El administrador ve destacadas las solicitudes pendientes que inician en menos de 2 horas.

---

## EP-05: Seguimiento, Cancelación y Notificaciones

### HU-019: Consulta de estado e historial de reservas
* **Trazabilidad:** `§2.2`, `§4.6`, `§5` | **Prioridad:** `P0`
* **Historia:** **Como** cliente, **quiero** ver mis reservas y sus estados, **para** saber qué citas tengo y qué ocurrió con las anteriores.
* **Criterios de aceptación:**
  * `CA-01` Veo separadas las reservas próximas y el historial.
  * `CA-02` Cada una muestra código, servicio, beneficiario, fecha, rango horario y estado.
  * `CA-03` El detalle muestra el motivo de rechazo o cancelación y, si está confirmada, el especialista asignado (`S-09`).
  * `CA-04` Solo veo las reservas de mi cuenta.

### HU-020: Cancelación de cita por el cliente
* **Trazabilidad:** `§4.7`, `RN-07`, `D-03` | **Prioridad:** `P0`
* **Historia:** **Como** cliente, **quiero** cancelar mi cita, **para** liberar el horario si no podré asistir.
* **Criterios de aceptación:**
  * `CA-01` Puedo cancelar reservas `Pendiente de aprobación` o `Confirmada` en cualquier momento antes de la hora de inicio.
  * `CA-02` Desde la hora de inicio, la opción no está disponible y el backend rechaza el intento.
  * `CA-03` Se pide confirmación; el motivo es opcional.
  * `CA-04` El estado cambia a `Cancelada`, el cupo se libera de inmediato y el administrador recibe un aviso en la app.
  * `CA-05` Una cita cancelada no se puede reactivar; se debe crear una nueva solicitud.

### HU-021: Notificaciones en la app y por correo
* **Trazabilidad:** `§4.6`, `D-04` | **Prioridad:** `P0`
* **Historia:** **Como** cliente, **quiero** recibir un aviso cuando cambie el estado de mi solicitud, **para** enterarme sin tener que revisar la app.
* **Criterios de aceptación:**
  * `CA-01` Se notifica en la app y por correo cuando la reserva es confirmada, rechazada o cancelada por el centro.
  * `CA-02` El aviso incluye código, servicio, fecha, hora, estado y motivo cuando corresponda.
  * `CA-03` La app muestra el número de avisos no leídos y permite marcarlos como leídos.
  * `CA-04` El administrador recibe un aviso en la app por cada nueva solicitud y cancelación (`S-10`).
  * `CA-05` Si el correo falla, el cambio de estado no se revierte; el envío se reintenta y se registra el error.

---

## 2. Ciclo de vida de la reserva

| Estado actual | Evento | Estado nuevo | Quién | ¿Ocupa cupo después? |
| :--- | :--- | :--- | :--- | :---: |
| — | Envía solicitud | Pendiente de aprobación | Cliente | Sí |
| Pendiente de aprobación | Aprueba y asigna especialista | Confirmada | Administrador | Sí |
| Pendiente de aprobación | Rechaza con motivo | Rechazada | Administrador | No |
| Pendiente de aprobación | Vence sin revisión | Rechazada | Sistema | No |
| Pendiente de aprobación | Cancela | Cancelada | Cliente | No |
| Confirmada | Cancela | Cancelada | Cliente o Administrador | No |
| Confirmada | Registra atención | Atendida | Administrador | No aplica |

`Rechazada`, `Cancelada` y `Atendida` son estados finales.

---

## 3. Matriz de trazabilidad de reglas de negocio

| Regla | Descripción | Historias |
| :--- | :--- | :--- |
| `RN-01` | Disponibilidad de especialistas | HU-005, HU-009, HU-013, HU-015 |
| `RN-02` | Bloqueo temporal de 10 minutos | HU-010, HU-011 |
| `RN-03` | Aprobación de reservas | HU-011, HU-013, HU-014 |
| `RN-04` | Sin fechas ni horas pasadas | HU-009, HU-011, HU-018 |
| `RN-05` | Sin reservas duplicadas | HU-010, HU-011 |
| `RN-06` | Sin cruce de horarios | HU-010, HU-011 |
| `RN-07` | Control de disponibilidad | HU-005, HU-009, HU-010, HU-013, HU-020 |
| `RN-08` | Horarios y fechas configurados | HU-006, HU-007, HU-009, HU-011 |
| `RN-09` | Máximo 2 horas en intervalos de 30 min | HU-010, HU-011 |

---

## 4. Roadmap sugerido

| Entrega | Historias | Resultado |
| :--- | :--- | :--- |
| **Sprint 1** | HU-001, HU-002, HU-004, HU-005, HU-006, HU-007 | Acceso y configuración del centro. |
| **Sprint 2** | HU-008, HU-009, HU-010, HU-011 | El cliente puede solicitar una cita sin sobreventa. |
| **Sprint 3** | HU-012, HU-013, HU-014, HU-015, HU-016, HU-018 | El centro gestiona las solicitudes. |
| **Sprint 4** | HU-019, HU-020, HU-021 | Seguimiento, cancelación y avisos. **Cierre del MVP.** |
| **Post-MVP (`P1`)** | HU-003, HU-017 | Recuperación de contraseña y registro de atención. |

---
