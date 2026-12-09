# Catálogo de Historias de Usuario — App de Reservas para Centro de Belleza y Peluquería

**Versión:** 1.2  
**Fecha:** 09 de diciembre de 2026  
**Nombre:** GlamTime  
**Documento base:** `requerimiento_app_reservas_centro_belleza_v1.2.md` (v1.2)  
**Versión anterior:** 1.1 (09 de diciembre de 2026)  
**Objetivo:** Backlog trazable de historias de usuario, con criterios de aceptación verificables, para construir el MVP y las mejoras posteriores.

> **Cómo leer esta versión.** Los cambios respecto de la v1.1 se marcan con 🔄 (modificado) y 🆕 (nuevo). "Confirmado por el PO" indica una decisión explícita. Un `[SUPUESTO]` indica que la respuesta no precisó el detalle; todos están en la sección 6.

---

## 0. Resumen de cambios de la v1.2

| Ref. | Respuesta del PO | Historias afectadas |
| :--- | :--- | :--- |
| R-21 | La disponibilidad garantiza un especialista en todo el rango | HU-005, HU-009, HU-010, HU-011, HU-013 (`RN-18`) |
| R-22 | La anticipación de 60 min se evalúa al seleccionar y al enviar | HU-009, HU-010, HU-011 |
| R-23 | Al modificar una cita Confirmada se conserva la original | HU-024, 🆕 HU-025, HU-019, HU-020, HU-021, ciclo de vida |
| R-24 | Sin recuperación de contraseña de administradores ni transferencia de propiedad; el Owner asigna el rol de administrador | HU-003, HU-023 |
| R-25 | Protección del registro del establecimiento: fuera del primer entregable | HU-022 |
| R-26 | Sesión de 60 s; cuenta como actividad toda llamada a una API del flujo | HU-002 |
| R-27 | El beneficiario se identifica solo por su nombre | HU-010, HU-011 (`RN-20`) |
| R-28 | Fórmula de capacidad consolidada, sin reglas nuevas | HU-005, glosario |
| R-29 | "Requiere atención": decide el administrador, sin plazo | HU-012 |
| R-30 | Citas pasadas: las marca el administrador manualmente | HU-017 |
| R-31 | Selección vencida: sin indicador visual | HU-010 |
| R-32 | Correo sin verificar: no selecciona ni bloquea | HU-001, HU-010 |
| R-33 | Cada nueva solicitud avisa al administrador por correo y en la app | HU-011, HU-021 |
| R-34 | Edición de perfil y ARCO: después del MVP | Fuera de alcance |
| R-35 | Un correo, una cuenta | HU-001, HU-022, HU-023 (`RN-19`) |
| R-36 | IE (versión LTS) y percentil 95 menor a 2 s | DoD global |

Además, el PO confirmó P-01, P-02, P-05, P-06 y P-10. P-07 queda superado por R-23.

---

## 1. Convenciones

### 1.1 Actores

| Código | Actor | Descripción |
| :--- | :--- | :--- |
| `ACT-01` | Administrador | Dueña del centro o especialista con permisos de gestión. Puede ser **Owner** (creada al registrar el establecimiento) o **administrador invitado** por el Owner. Ambos tienen los mismos permisos operativos; solo el Owner gestiona administradores. `[SUPUESTO]` 🔄 Un correo solo puede tener una cuenta. El Owner no puede transferir la propiedad ni recuperar su contraseña, pero sí asignar el rol de administrador a otras personas. |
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
| **Capacidad** | Número de especialistas activos, dentro de su jornada y sin ausencia en un intervalo. |
| **Bloqueo temporal** | Retención de un cupo durante 10 minutos mientras el cliente completa la solicitud. |
| **Reserva activa** | Reserva en estado `Pendiente de aprobación` o `Confirmada`. |
| **Cupos libres** | Capacidad − reservas activas − bloqueos temporales vigentes. 🔄 Se usa para el color del intervalo; un rango solo es seleccionable si además existe una asignación factible (`RN-18`). |
| **Beneficiario** | Persona que recibirá el servicio: "Yo" (titular de la cuenta) o un tercero. 🔄 Se identifica solo por su nombre (`RN-20`). |
| 🆕 **Asignación factible** | Reparto de especialistas en el que cada reserva activa, bloqueo vigente y solicitud de modificación pendiente queda atendido completo por un único especialista. |
| 🆕 **Modificación pendiente** | Indicador sobre una cita Confirmada cuyo cliente pidió cambiar el horario y el administrador aún no lo resolvió. |
| **Duración mínima** | Tiempo mínimo, en múltiplos de 30 minutos, que debe reservarse para un servicio. |
| **Límite de revisión** | Momento hasta el cual el administrador puede aprobar: 30 minutos antes de la hora de inicio. |
| **Requiere atención** | Indicador (no estado) sobre una cita activa que un cambio de configuración dejó sin poder atenderse. |

### 1.4 Decisiones de negocio tomadas

| ID | Tema | Decisión |
| :--- | :--- | :--- |
| `D-01` | Asignación del especialista | **Alternativa B:** el administrador lo selecciona al aprobar la reserva. El cliente no elige especialista. |
| `D-02` | Cruce de horarios | Se valida **por beneficiario**: una misma persona no puede tener reservas superpuestas; una cuenta puede reservar a la vez para personas distintas (confirmado por el PO). |
| `D-03` | Cancelación del cliente | **Sin anticipación mínima:** puede cancelar en cualquier momento antes de la hora de inicio. |
| `D-04` | Notificaciones del MVP | **Dentro de la app y por correo.** |
| `D-05` | Tope de 2 horas | Por **cuenta**; suma Pendiente, Confirmada y Atendida del servicio y día. |
| `D-06` | Anticipación | 60 minutos para solicitar; el administrador aprueba hasta 30 minutos antes del inicio. |
| `D-07` | Origen de las reservas | Solo el cliente, por la app web. Sin reservas presenciales o telefónicas. |
| `D-08` | Bloqueo vencido | Se puede enviar la solicitud si el cupo sigue libre. |
| `D-09` 🆕 | Garantía de especialista | La disponibilidad garantiza un especialista para todo el rango. |
| `D-10` 🆕 | Modificar cita Confirmada | Se conserva la original hasta que el administrador apruebe. |
| `D-11` 🆕 | Contraseña de administradores | Sin recuperación ni transferencia de propiedad; el Owner asigna el rol de administrador. |
| `D-12` 🆕 | Beneficiario | Se identifica solo por su nombre. |
| `D-13` 🆕 | Sesión | 60 segundos de inactividad; cuenta como actividad toda llamada a una API del flujo. |
| `D-14` 🆕 | "Requiere atención" | Lo resuelve el administrador, sin plazo. |

### 1.5 Definition of Done (DoD) global

Toda historia se considera terminada solo si además cumple:

* **Seguridad:** HTTPS; contraseñas almacenadas como hash; permisos validados en el backend; un cliente solo accede a sus propias reservas.
* **Integridad:** las operaciones sobre cupos (bloquear, enviar, aprobar, cancelar, modificar) son transaccionales y validan disponibilidad en el servidor.
* **Tiempo:** la fecha y hora de referencia es la del servidor, en la zona horaria del centro.
* **Trazabilidad:** todo cambio de estado registra quién, cuándo, estado anterior, estado nuevo y motivo si aplica.
* **UX:** diseño responsive (móvil primero); campos obligatorios señalados; mensajes claros de error, éxito y estado vacío; confirmación en acciones irreversibles.
* **Accesibilidad:** ningún estado se comunica solo con color; se acompaña de texto o ícono.
* **Rendimiento:** el percentil 95 de las peticiones responde en menos de 2 segundos con 5 usuarios simultáneos (`RNF-01`, `RNF-03`).
* **Fiabilidad:** tasa de error menor al 5 % (`RNF-05`).
* **Compatibilidad:** Chrome, Edge, Safari e Internet Explorer en su versión LTS (`RNF-02`, ver P-09).
* **Calidad:** pruebas automatizadas de las reglas de disponibilidad, concurrencia y estados.

---

## EP-01: Registro y Acceso

### HU-022: Registro del establecimiento y creación del Owner
* **Trazabilidad:** `§2.1`, `§3.5`, `RN-16` | **Prioridad:** `P0`
* **Historia:** **Como** responsable de un centro de belleza, **quiero** registrar mi establecimiento, **para** obtener automáticamente la cuenta principal de administración (Owner).
* **Criterios de aceptación:**
  * `CA-01` El formulario pide el nombre del establecimiento y los datos del Owner: nombre completo, correo, celular y contraseña. Todos son obligatorios. `[SUPUESTO]`
  * `CA-02` Se valida el formato de correo y celular; la contraseña tiene mínimo 8 caracteres. El error se muestra junto al campo.
  * `CA-03` Al registrarse se crean el establecimiento y la cuenta Owner, y se envía el correo de verificación.
  * `CA-04` Se exige aceptar los términos y la política de datos personales (Ley N.º 29733); se registra fecha, hora y versión aceptada.
  * `CA-05` Si el correo ya está registrado, no se crea nada y se muestra el error. 🔄 Un correo solo puede tener una cuenta, de cliente o de administrador (`RN-19`).
  * `CA-06` `[SUPUESTO]` El sistema administra un solo establecimiento: una vez registrado, el registro de establecimiento deja de estar disponible (P-03). 🔄 La protección de este registro (código de activación o entorno controlado) queda fuera del alcance del primer entregable.

### HU-023: Gestión de administradores por el Owner
* **Trazabilidad:** `§2.1`, `§3.5`, `RN-16` | **Prioridad:** `P0`
* **Historia:** **Como** Owner, **quiero** invitar, activar y desactivar administradores, **para** que otras personas gestionen el centro bajo mi control.
* **Criterios de aceptación:**
  * `CA-01` 🔄 Puedo asignar el rol de administrador a otra persona invitándola por correo; recibe un enlace de un solo uso que vence en 48 horas `[SUPUESTO]` y le permite crear su contraseña. Un correo que ya tiene una cuenta (de cliente o de administrador) no puede ser invitado `[SUPUESTO]` (P-11).
  * `CA-02` Puedo reenviar o revocar una invitación pendiente.
  * `CA-03` Puedo activar y desactivar cuentas de administradores invitados; una cuenta desactivada no inicia sesión y su sesión activa se invalida.
  * `CA-04` No puedo desactivar mi propia cuenta de Owner.
  * `CA-05` Un administrador invitado que intenta gestionar administradores recibe acceso denegado.
  * `CA-06` Existe un listado de administradores con su estado (Invitado, Activo, Desactivado).
  * `CA-07` 🆕 No existe transferencia de propiedad ni recuperación de contraseña para el Owner; si pierde el acceso, el sistema no ofrece cómo recuperarlo (riesgo aceptado por el PO).

### HU-001: Registro de cliente en un solo paso
* **Trazabilidad:** `§4.1`, `RN-15` | **Prioridad:** `P0`
* **Historia:** **Como** persona interesada en los servicios, **quiero** registrarme con pocos datos en una sola pantalla, **para** empezar a reservar rápidamente.
* **Criterios de aceptación:**
  * `CA-01` El formulario pide únicamente: nombre completo, correo, celular y contraseña, más la aceptación de términos y política de datos personales. Todos son obligatorios.
  * `CA-02` Se valida el formato de correo y celular; la contraseña tiene mínimo 8 caracteres. El error se muestra junto al campo.
  * `CA-03` Si el correo ya está registrado, no se crea la cuenta (sea de cliente o de administrador) y se ofrece iniciar sesión o recuperar la contraseña (`HU-003`).
  * `CA-04` Al registrarse correctamente, el cliente queda con la sesión iniciada, accede a su pantalla de inicio y recibe un correo de verificación.
  * `CA-05` El registro público solo crea cuentas con rol Cliente.
  * `CA-06` El cliente con el correo sin verificar puede consultar servicios y horarios, pero 🔄 no puede seleccionar ni bloquear intervalos ni reservar; ve un aviso y puede reenviar el correo de verificación.
  * `CA-07` El enlace de verificación es de un solo uso y vence en 24 horas `[SUPUESTO]`.
  * `CA-08` Se registra el consentimiento: fecha, hora y versión del texto aceptado. La aceptación es obligatoria para completar el registro.

### HU-002: Inicio y cierre de sesión
* **Trazabilidad:** `§2`, `§4.1`, `RNF-04` | **Prioridad:** `P0`
* **Historia:** **Como** usuario registrado, **quiero** iniciar y cerrar sesión con mis credenciales, **para** acceder de forma segura a las funciones de mi rol.
* **Criterios de aceptación:**
  * `CA-01` Con correo y contraseña válidos, el usuario accede a la pantalla de inicio de su rol (cliente o administrador).
  * `CA-02` Con credenciales inválidas se muestra un mensaje genérico, sin revelar cuál dato falló.
  * `CA-03` Tras 5 intentos fallidos consecutivos, el acceso se bloquea 15 minutos.
  * `CA-04` Al cerrar sesión se invalida el token. (La liberación del bloqueo temporal se define en `HU-010 CA-10`.)
  * `CA-05` Un cliente que intenta acceder a una función de administrador recibe acceso denegado.
  * `CA-06` Tras 60 segundos de inactividad se cierra la sesión y se invalida el token (`RNF-04`). 🔄 Cuenta como actividad toda llamada a una API o servicio que el usuario hace dentro de su flujo; `[SUPUESTO]` incluye el refresco automático de disponibilidad (`HU-009 CA-06`) mientras permanece en el flujo de reserva (P-12). Se muestra un aviso al volver a la aplicación.
  * `CA-07` Una cuenta de administrador desactivada no puede iniciar sesión.

### HU-003: Recuperación de contraseña
* **Trazabilidad:** `S-01`, `§4.1` | **Prioridad:** `P0` (antes `P1`)
* **Historia:** **Como** cliente registrado, **quiero** restablecer mi contraseña por correo, **para** recuperar el acceso sin ayuda del centro.
* **Criterios de aceptación:**
  * `CA-01` Se envía un enlace de un solo uso que vence en 30 minutos.
  * `CA-02` El mensaje en pantalla es el mismo exista o no el correo.
  * `CA-03` Al cambiar la contraseña se cierran las sesiones activas.
  * `CA-04` La nueva contraseña cumple el mínimo de 8 caracteres.
  * `CA-05` 🔄 La recuperación de contraseña no está disponible para administradores (ni el Owner ni los invitados); es una decisión del PO.

---

## EP-02: Configuración del Centro

### HU-004: Gestión de servicios o especialidades
* **Trazabilidad:** `§2.1`, `§3.4`, `RN-10` | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** crear, editar y desactivar servicios, **para** que los clientes elijan entre opciones actualizadas.
* **Criterios de aceptación:**
  * `CA-01` Un servicio tiene nombre (obligatorio y único), descripción (opcional), **duración mínima** (obligatoria, múltiplo de 30 minutos, entre 30 y 120) y estado Activo/Inactivo. `[SUPUESTO]` (P-02)
  * `CA-02` Los servicios nuevos o editados se reflejan en el catálogo del cliente en su siguiente consulta, sin pasos adicionales.
  * `CA-03` Un servicio inactivo no admite nuevas reservas (se valida en `HU-011`).
  * `CA-04` No se eliminan servicios con reservas asociadas; se desactivan. Las reservas existentes y el historial no cambian (`S-02`).
  * `CA-05` Cambiar la duración mínima de un servicio no modifica las reservas ya creadas.

### HU-006: Configuración del horario semanal de atención
* **Trazabilidad:** `§3.2`, `§3.3`, `RN-08`, `RN-14` | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** definir qué días atiendo y en qué horario cada uno, **para** que solo se ofrezcan horarios válidos.
* **Criterios de aceptación:**
  * `CA-01` Cada día de la semana puede marcarse como abierto o cerrado.
  * `CA-02` Cada día abierto admite uno o más tramos de atención (horario partido), cada uno con hora de apertura y cierre en múltiplos de 30 minutos. El cierre puede ser las 24:00.
  * `CA-03` En cada tramo, el cierre debe ser posterior a la apertura, y los tramos de un mismo día no se superponen.
  * `CA-04` El último intervalo ofrecido termina como máximo a la hora de cierre del tramo.
  * `CA-05` Si el cambio deja reservas activas fuera de horario, se listan antes de confirmar; las citas quedan con el indicador "Requiere atención" (no se cancelan solas) y se notifica por correo al administrador y a los clientes afectados.

### HU-007: Fechas especiales, feriados y bloqueo de fechas u horas
* **Trazabilidad:** `§3.2`, `§3.3`, `RN-08`, `RN-14` | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** modificar el horario de fechas especiales o bloquear fechas u horas, **para** evitar reservas cuando no se atenderá con normalidad.
* **Criterios de aceptación:**
  * `CA-01` Puedo definir para una fecha concreta un horario distinto (con uno o más tramos), que prevalece sobre el semanal.
  * `CA-02` Puedo bloquear una fecha o rango de fechas, con motivo interno opcional.
  * `CA-03` Puedo bloquear un rango de horas de una fecha (bloqueo parcial del día).
  * `CA-04` Una fecha bloqueada aparece deshabilitada para el cliente; las horas bloqueadas no se ofrecen; el backend rechaza cualquier reserva en ellas.
  * `CA-05` Puedo quitar el bloqueo o el horario especial; la fecha vuelve al horario semanal.
  * `CA-06` Si una fecha tiene a la vez horario especial y bloqueo, rige el último cambio registrado, y el sistema advierte del conflicto antes de guardar. `[SUPUESTO]` (P-10)
  * `CA-07` Si hay reservas activas afectadas, aplica la misma regla de `HU-006 CA-05` (indicador, sin cancelación automática, correo).

### HU-005: Gestión de especialistas, jornadas y ausencias
* **Trazabilidad:** `§3.2`, `§4.2`, `§4.4`, `RN-01`, `RN-07`, `S-03` | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** registrar a los especialistas, sus horarios y sus ausencias, **para** que la capacidad de cada horario sea real.
* **Criterios de aceptación:**
  * `CA-01` Puedo crear, editar, activar y desactivar especialistas (nombre obligatorio).
  * `CA-02` Cada especialista tiene su jornada semanal (tramos por día, en múltiplos de 30 minutos). Por defecto equivale al horario del centro (`HU-006`).
  * `CA-03` Puedo registrar la ausencia de un especialista por día completo o rango de horas (permiso, vacaciones, enfermedad).
  * `CA-04` La capacidad de cada intervalo cuenta solo especialistas activos, dentro de su jornada y sin ausencia. 🔄 `[SUPUESTO]` Además, el intervalo debe caer dentro del horario efectivo del centro: horario semanal o especial de la fecha, menos las fechas y horas bloqueadas (consolidación de `HU-006` y `HU-007`).
  * `CA-05` Si la desactivación, la jornada o la ausencia afecta reservas activas o deja un intervalo con más reservas que capacidad, el sistema lista las reservas afectadas antes de confirmar.
  * `CA-06` Las reservas afectadas no se cancelan automáticamente: quedan con el indicador "Requiere atención" y se notifica por correo al administrador y al cliente. Su resolución (reasignar, cancelar o rechazar) se hace con `HU-015`, `HU-016` y `HU-014`.

---

## EP-03: Consulta y Reserva (Cliente)

### HU-008: Consulta del catálogo de servicios
* **Trazabilidad:** `§4.2`, `§4.3` | **Prioridad:** `P0`
* **Historia:** **Como** cliente, **quiero** ver los servicios disponibles, **para** elegir el que necesito.
* **Criterios de aceptación:**
  * `CA-01` Se muestran solo servicios activos, con nombre, descripción y duración mínima.
  * `CA-02` Al seleccionar uno, paso directamente a elegir la fecha.
  * `CA-03` Si no hay servicios activos, se muestra un mensaje de estado vacío.

### HU-009: Consulta visual de fechas y horarios disponibles
* **Trazabilidad:** `§4.2`, `§4.4`, `§7`, `RN-01`, `RN-04`, `RN-07`, `RN-08` | **Prioridad:** `P0`
* **Historia:** **Como** cliente, **quiero** ver las fechas y los intervalos disponibles con indicadores visuales, **para** elegir un horario que sí pueda reservar.
* **Criterios de aceptación:**
  * `CA-01` No se pueden seleccionar fechas pasadas, cerradas o bloqueadas.
  * `CA-02` Los horarios se muestran en intervalos de 30 minutos dentro de los tramos de atención de esa fecha.
  * `CA-03` Solo se pueden elegir intervalos cuya hora de inicio sea **al menos 60 minutos posterior** a la hora actual. 🔄 La regla se vuelve a evaluar al enviar (`HU-011 CA-03`).
  * `CA-04` 🔄 Un intervalo está disponible si sus cupos libres son ≥ 1 **y** existe una asignación factible de especialistas que incluya una reserva de ese intervalo (`RN-18`). Un rango de varios intervalos solo es seleccionable si un único especialista puede atenderlo completo.
  * `CA-05` Indicadores (colores propuestos, `S-04`). Cada estado lleva además texto o ícono:

    | Estado del intervalo | Color | Condición | Seleccionable |
    | :--- | :--- | :--- | :---: |
    | Disponible | Verde | Cupos libres ≥ 1 y asignación factible | Sí |
    | Mi selección | Azul | Bloqueado por mí | Sí (para quitarlo) |
    | Bloqueado temporalmente | Amarillo | Sin cupos y al menos uno es bloqueo temporal | No |
    | Reservado | Rojo | Sin cupos, todos ocupados por reservas activas | No |
    | No disponible | Gris | Hora pasada, inicio en menos de 60 minutos, sin especialistas o cruce con una reserva activa del mismo beneficiario | No |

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

```gherkin
Escenario: 🆕 Cupos por intervalo, pero ningún especialista cubre todo el rango
  Dado 3 especialistas: Ana trabaja de 09:00 a 13:00, Rosa de 13:00 a 18:00 y Lucía de 09:00 a 18:00
  Y Lucía tiene una cita confirmada de 12:00 a 14:00
  Cuando un cliente intenta seleccionar los intervalos de 12:00 a 14:00
  Entonces cada intervalo, por separado, sigue "Disponible"
  Pero el sistema no permite seleccionar el rango completo
  Y explica que ningún especialista puede atenderlo entero
```

### HU-010: Selección de intervalos con bloqueo temporal de 10 minutos
* **Trazabilidad:** `§4.3`, `§4.5`, `RN-02`, `RN-04`, `RN-05`, `RN-06`, `RN-07`, `RN-09`, `RN-10`, `D-02`, `D-05` | **Prioridad:** `P0`
* **Historia:** **Como** cliente, **quiero** que el cupo que selecciono se reserve temporalmente para mí, **para** completar mi solicitud sin que otra persona lo tome.
* **Criterios de aceptación:**
  * `CA-01` Al seleccionar un intervalo disponible se crea un bloqueo de 1 cupo por 10 minutos y se muestra un contador regresivo.
  * `CA-02` Puedo añadir intervalos **consecutivos**, hasta 4 (2 horas). Un intervalo no contiguo no se agrega y se explica por qué. 🔄 Si al agregar un intervalo el rango completo deja de tener un especialista que lo atienda entero (`RN-18`), tampoco se agrega y se explica por qué.
  * `CA-03` Los intervalos añadidos no reinician el contador, que corre desde la primera selección (`S-06`).
  * `CA-04` El máximo de 2 horas por servicio y día es **acumulado por cuenta**: suma las reservas `Pendiente de aprobación`, `Confirmada` y `Atendida` de esa cuenta para ese servicio y esa fecha, más la selección actual. `[SUPUESTO]` Las citas `No asistió` no suman.
  * `CA-05` No puedo seleccionar intervalos que se superpongan con otra reserva activa **del mismo beneficiario** (identificado solo por su nombre, `RN-20`), de cualquier servicio. Se muestra el detalle de la reserva que genera el cruce. Una cuenta puede tener reservas simultáneas para beneficiarios distintos.
  * `CA-06` Una cuenta solo mantiene un bloqueo a la vez. Cambiar de servicio o fecha, quitar la selección o cancelar el proceso libera el bloqueo anterior.
  * `CA-07` Al vencer los 10 minutos, el cupo se libera automáticamente, aunque la app esté cerrada, y el cliente recibe **un aviso por correo** para volver a seleccionar. 🔄 La selección permanece en pantalla, sin ningún indicador visual adicional, y puede enviarse si el cupo sigue libre (`HU-011 CA-05`).
  * `CA-08` El bloqueo consume solo un cupo: si quedan especialistas libres, otros clientes pueden reservar el mismo horario.
  * `CA-09` Si dos clientes intentan tomar el último cupo a la vez, solo uno lo obtiene; el otro ve "El horario acaba de ocuparse" y la vista se refresca.
  * `CA-10` Al cerrar sesión o al expirar la sesión por inactividad, se libera el bloqueo temporal del cliente.
  * `CA-11` El beneficiario ("Yo" por defecto, u otra persona con nombre) se define antes de elegir los intervalos, para poder validar el cruce al seleccionar. `[SUPUESTO]`
  * `CA-12` La duración seleccionada no puede ser menor que la duración mínima del servicio; se muestra el motivo si falta tiempo.
  * `CA-13` 🆕 Un cliente con el correo sin verificar no puede seleccionar ni bloquear intervalos; ve un aviso con la opción de reenviar el correo de verificación.
  * `CA-14` 🆕 La anticipación de 60 minutos se evalúa al seleccionar; el bloqueo no extiende ese plazo, porque la regla se vuelve a evaluar al enviar (`HU-011 CA-03`).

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
  Y el cliente recibe un correo de aviso
```

### HU-011: Envío de la solicitud de reserva
* **Trazabilidad:** `§2.2`, `§4.3`, `§4.5`, `§5`, `RN-02`, `RN-03`, `RN-04`, `RN-05`, `RN-06`, `RN-09`, `RN-10`, `RN-11`, `RN-12`, `D-02`, `D-08` | **Prioridad:** `P0`
* **Historia:** **Como** cliente, **quiero** revisar y enviar mi solicitud, indicando si es para mí o para otra persona, **para** que el centro la apruebe.
* **Criterios de aceptación:**
  * `CA-01` Antes de enviar veo un resumen: servicio, fecha, hora de inicio y fin, duración y beneficiario.
  * `CA-02` El beneficiario es "Yo" por defecto; si es otra persona, su nombre es obligatorio. 🔄 El beneficiario se identifica solo por su nombre: dos nombres que solo difieren en mayúsculas, tildes o espacios se tratan como la misma persona, y el nombre del titular escrito como tercero equivale a "Yo" (`RN-20`). Limitación aceptada por el PO: dos personas con el mismo nombre se consideran la misma a efectos del cruce.
  * `CA-03` Al enviar, el sistema revalida en el servidor: correo verificado, servicio activo, inicio al menos 60 minutos posterior a la hora actual, fecha y horario permitidos, asignación factible de especialistas para todo el rango (`RN-18`), cruce del mismo beneficiario, duración mínima del servicio y máximo de 2 horas por cuenta.
  * `CA-04` Si todo es válido, se crea la reserva con código único no predecible `[SUPUESTO]` en estado `Pendiente de aprobación`; el bloqueo se convierte en reserva sin liberar el cupo en ningún momento, y se notifica a los administradores dentro de la app y por correo.
  * `CA-05` Con el bloqueo vencido, la solicitud se acepta si el cupo sigue libre en todos los intervalos y se cumplen las demás validaciones; el sistema vuelve a tomar el cupo de forma atómica. Si el cupo ya no está libre, no se crea la reserva y se indica el motivo.
  * `CA-06` Si alguna otra validación falla, no se crea la reserva y se indica el motivo y cómo continuar.
  * `CA-07` Un doble toque o un reintento por mala conexión no genera reservas duplicadas; el reintento devuelve la misma reserva ya creada.
  * `CA-08` La pantalla de éxito aclara que la cita **aún no está confirmada** y que el centro puede aprobarla hasta 30 minutos antes de la hora de inicio.
  * `CA-09` 🆕 Si al enviar ya no se cumple la anticipación de 60 minutos, la solicitud se rechaza aunque el bloqueo siga vigente, con el mensaje "El horario ya no cumple la anticipación mínima de 60 minutos", y se libera el bloqueo.

```gherkin
Escenario: 🆕 Anticipación vencida con bloqueo vigente
  Dado que son las 10:00 y el cliente seleccionó el intervalo de las 11:00
  Y el bloqueo vence a las 10:10
  Cuando el cliente envía la solicitud a las 10:05
  Entonces el sistema rechaza la solicitud porque faltan menos de 60 minutos
  Y libera el bloqueo
```

---

## EP-04: Gestión de Citas (Administrador)

### HU-012: Agenda y detalle de citas
* **Trazabilidad:** `§3.1` | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** ver todas las citas y la disponibilidad restante, **para** organizar la atención del centro.
* **Criterios de aceptación:**
  * `CA-01` Existe una vista por día con intervalos de 30 minutos que muestra reservas, especialista asignado y cupos libres.
  * `CA-02` Existe un listado con filtros por fecha, estado, servicio, especialista e indicador "Requiere atención", y búsqueda por cliente o código.
  * `CA-03` Las solicitudes pendientes se destacan, se ordenan por la cita más próxima y muestran su límite de revisión.
  * `CA-04` El detalle muestra código, cliente, celular, beneficiario, servicio, fecha, rango horario, estado, especialista, indicador "Requiere atención" e historial de cambios.
  * `CA-05` 🆕 Desde la agenda el administrador puede aprobar, rechazar, cancelar, reasignar o registrar la asistencia de una cita con "Requiere atención". El indicador no bloquea ninguna acción ni tiene plazo; se quita cuando el conflicto se resuelve.
  * `CA-06` 🆕 Las citas con "Modificación pendiente" se destacan y muestran el horario vigente y el solicitado.

### HU-014: Rechazo de la solicitud con motivo
* **Trazabilidad:** `§3.1`, `§4.6`, `§5`, `RN-03` | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** rechazar una solicitud indicando el motivo, **para** que el cliente entienda la decisión y pueda reprogramar.
* **Criterios de aceptación:**
  * `CA-01` Solo se rechazan solicitudes `Pendiente de aprobación`.
  * `CA-02` El motivo es obligatorio; se puede elegir uno predefinido (ej. "Falta de disponibilidad de especialistas") o escribirlo.
  * `CA-03` Al rechazar, el estado cambia a `Rechazada`, el cupo se libera de inmediato y se notifica al cliente con el motivo.

### HU-013: Aprobación de la solicitud con asignación de especialista
* **Trazabilidad:** `§3.1`, `§7`, `RN-01`, `RN-03`, `RN-07`, `RN-11`, `D-01`, `D-06` | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** aprobar una solicitud eligiendo al especialista, **para** confirmar la cita sabiendo quién la atenderá.
* **Criterios de aceptación:**
  * `CA-01` Solo se aprueban solicitudes en estado `Pendiente de aprobación` cuya hora de inicio esté, al menos, 30 minutos en el futuro (límite de revisión).
  * `CA-02` Seleccionar especialista es obligatorio.
  * `CA-03` Solo se ofrecen especialistas activos, dentro de su jornada, sin ausencia y sin otra cita confirmada que se cruce con **todo** el rango.
  * `CA-04` Si ningún especialista está libre en todo el rango, aunque exista una asignación factible (`RN-18`), el sistema indica qué citas conviene reasignar (la acción se realiza en `HU-015`).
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
  Entonces el sistema indica que conviene mover la cita de 10:30 de Rosa a Ana
  Y tras reasignar con HU-015, puede aprobar la solicitud con Rosa
```

### HU-015: Reasignación de especialista
* **Trazabilidad:** `D-01`, `RN-01`, `S-07` | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** cambiar el especialista de una cita confirmada, **para** resolver ausencias o acomodar nuevas solicitudes.
* **Criterios de aceptación:**
  * `CA-01` Solo se puede reasignar a un especialista activo, dentro de su jornada, sin ausencia y libre en todo el rango de la cita.
  * `CA-02` La fecha, hora y estado de la cita no cambian.
  * `CA-03` El cambio queda en el historial con especialista anterior y nuevo.
  * `CA-04` Al reasignar, se quita el indicador "Requiere atención" si ya no hay conflicto.
  * `CA-05` Se notifica al cliente por correo (y dentro de la app `[SUPUESTO]`) con el nuevo especialista.
  * `CA-06` El especialista lo elige siempre el administrador; el cliente no interviene.

### HU-016: Cancelación de una cita por el administrador
* **Trazabilidad:** `§5` | **Prioridad:** `P0`
* **Historia:** **Como** administrador, **quiero** cancelar una cita confirmada indicando el motivo, **para** gestionar imprevistos del centro.
* **Criterios de aceptación:**
  * `CA-01` El motivo y la confirmación de la acción son obligatorios.
  * `CA-02` El estado cambia a `Cancelada`, registrando que la canceló el centro, y el cupo se libera.
  * `CA-03` El cliente es notificado con el motivo, por correo y dentro de la app.

### HU-017: Registro de asistencia (Atendida / No asistió)
* **Trazabilidad:** `§3.1`, `§5` | **Prioridad:** `P0` (antes `P1`)
* **Historia:** **Como** administrador, **quiero** marcar una cita como atendida o como no asistida, **para** mantener el historial fiel a lo ocurrido.
* **Criterios de aceptación:**
  * `CA-01` Solo una cita `Confirmada` puede pasar a `Atendida` o a `No asistió`.
  * `CA-02` Solo se permite una vez que llegó la hora de inicio.
  * `CA-03` `Atendida` y `No asistió` son estados finales.
  * `CA-04` Se registra quién y cuándo marcó la asistencia.
  * `CA-05` `Atendida` suma al tope de 2 horas por cuenta (`HU-010 CA-04`); `No asistió` no suma. `[SUPUESTO]`
  * `CA-06` 🔄 No hay cierre automático: una cita pasada sigue `Confirmada`, y cuenta para el tope de 2 horas, hasta que el administrador la marca (confirmado por el PO).

### HU-018: Vencimiento de solicitudes no revisadas
* **Trazabilidad:** `S-08`, `RN-03`, `RN-04`, `RN-11`, `D-06` | **Prioridad:** `P0`
* **Historia:** **Como** cliente, **quiero** que se me avise si mi solicitud no fue revisada a tiempo, **para** no quedarme esperando una cita sin respuesta.
* **Criterios de aceptación:**
  * `CA-01` Si llega el límite de revisión (30 minutos antes de la hora de inicio) y la solicitud sigue `Pendiente de aprobación`, el sistema la pasa a `Rechazada` con el motivo "No fue revisada a tiempo".
  * `CA-02` Se notifica al cliente y se libera el cupo.
  * `CA-03` El administrador ve destacadas las solicitudes pendientes que inician en menos de 2 horas.
  * `CA-04` `[SUPUESTO]` La verificación de vencimientos se ejecuta como máximo cada minuto.

---

## EP-05: Seguimiento, Cancelación, Modificación y Notificaciones

### HU-019: Consulta de estado e historial de reservas
* **Trazabilidad:** `§2.2`, `§4.6`, `§5` | **Prioridad:** `P0`
* **Historia:** **Como** cliente, **quiero** ver mis reservas y sus estados, **para** saber qué citas tengo y qué ocurrió con las anteriores.
* **Criterios de aceptación:**
  * `CA-01` Veo separadas las reservas próximas y el historial.
  * `CA-02` Cada una muestra código, servicio, beneficiario, fecha, rango horario y estado (incluido `No asistió`).
  * `CA-03` El detalle muestra el motivo de rechazo o cancelación, el especialista asignado si está confirmada (`S-09`) el aviso "Requiere atención" cuando corresponda y la modificación pendiente con su horario solicitado.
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
  * `CA-06` 🆕 Si la cita tiene una modificación pendiente, al cancelarla se cancela también la modificación y se liberan ambos cupos.

### HU-024: Solicitud de modificación de una cita por el cliente
* **Trazabilidad:** `§4.8`, `RN-04`, `RN-05`, `RN-06`, `RN-07`, `RN-09`, `RN-13`, `RN-18`, `D-10` | **Prioridad:** `P1` `[SUPUESTO]`
* **Historia:** **Como** cliente, **quiero** solicitar el cambio de fecha u hora de mi cita, **para** reprogramarla sin perderla si el nuevo horario no se aprueba.
* **Criterios de aceptación:**
  * `CA-01` Puedo solicitar la modificación de reservas `Pendiente de aprobación` o `Confirmada` hasta 2 horas antes de la hora de inicio.
  * `CA-02` Desde las 2 horas previas al inicio, la opción no está disponible y el backend rechaza el intento.
  * `CA-03` `[SUPUESTO]` Solo se modifican la fecha y el horario; el servicio y el beneficiario no cambian (para eso se cancela y se crea otra solicitud).
  * `CA-04` El nuevo horario debe cumplir todas las reglas de reserva: disponible con asignación factible (`RN-18`), inicio al menos 60 minutos posterior a la hora actual **al seleccionar y al enviar**, horario de atención, cruce del mismo beneficiario, duración mínima y tope de 2 horas por cuenta (sin contar la propia cita).
  * `CA-05` 🔄 **Cita Confirmada:** la cita original se conserva, con su horario, su especialista y su cupo, hasta que el administrador apruebe la modificación. La cita queda con el indicador "Modificación pendiente" y el nuevo horario queda retenido como solicitud pendiente.
  * `CA-06` 🔄 **Cita Pendiente:** `[SUPUESTO]` el cambio se aplica de inmediato y la solicitud sigue pendiente con el nuevo horario (P-14).
  * `CA-07` Mientras hay una modificación pendiente, la cita ocupa el cupo del horario original y el del nuevo.
  * `CA-08` `[SUPUESTO]` Solo puede haber una modificación pendiente por cita; el cliente puede retirarla antes de que el administrador la resuelva, y la cita original sigue vigente.
  * `CA-09` Se notifica a los administradores dentro de la app y por correo, y el cambio queda en el historial con el horario anterior y el solicitado.

```gherkin
Escenario: Modificación de cita Confirmada que no se aprueba
  Dado una cita Confirmada el 15/12/2026 de 15:00 a 16:00 con la especialista Ana
  Y el cliente solicita pasarla al 15/12/2026 de 17:00 a 18:00 a las 11:00
  Cuando el administrador rechaza la modificación con el motivo "Sin disponibilidad a esa hora"
  Entonces la cita sigue Confirmada el 15/12/2026 de 15:00 a 16:00 con Ana
  Y el cupo de las 17:00 se libera
  Y el cliente recibe la notificación con el motivo
```

### HU-025: 🆕 Aprobación o rechazo de modificaciones de cita por el administrador
* **Trazabilidad:** `§3.1`, `§4.8`, `RN-11`, `RN-13`, `RN-18`, `D-01`, `D-10` | **Prioridad:** `P1` `[SUPUESTO]`
* **Historia:** **Como** administrador, **quiero** aprobar o rechazar una solicitud de modificación eligiendo el especialista del nuevo horario, **para** que la cita pase al nuevo horario solo cuando pueda atenderse.
* **Criterios de aceptación:**
  * `CA-01` Veo las modificaciones pendientes destacadas, con el horario vigente y el solicitado.
  * `CA-02` Al aprobar debo elegir un especialista libre en todo el nuevo rango (mismas reglas que `HU-013 CA-03`). La cita pasa al nuevo horario, sigue `Confirmada`, se libera el cupo original y se notifica al cliente.
  * `CA-03` Al rechazar el motivo es obligatorio. La cita original sigue `Confirmada`, se libera el cupo del nuevo horario y se notifica al cliente con el motivo.
  * `CA-04` `[SUPUESTO]` El plazo de revisión vence 30 minutos antes del nuevo inicio o al llegar la hora de inicio de la cita original, lo que ocurra primero. Vencido, el sistema rechaza la modificación con el motivo "No fue revisada a tiempo" y la cita original sigue `Confirmada` (P-13).
  * `CA-05` Si el cliente canceló la cita o retiró la modificación mientras se revisaba, la aprobación se rechaza y se refresca la información.
  * `CA-06` La aprobación o el rechazo quedan en el historial con quién, cuándo, horario anterior y horario nuevo.

### HU-021: Infraestructura de notificaciones en la app y por correo
* **Trazabilidad:** `§4.6`, `D-04`, `RNF-06` | **Prioridad:** `P0`
* **Historia:** **Como** usuario, **quiero** recibir avisos dentro de la app y por correo cuando cambie algo que me afecta, **para** enterarme sin tener que revisar la app.
* **Criterios de aceptación:**
  * `CA-01` La plataforma envía avisos dentro de la app y por correo según el catálogo de eventos de esta historia. Cada historia dispara sus propios eventos.
  * `CA-02` El aviso incluye código, servicio, fecha, hora, estado y motivo cuando corresponda.
  * `CA-03` La app muestra el número de avisos no leídos y permite marcarlos como leídos.
  * `CA-04` 🔄 El administrador recibe un aviso en la app por cada nueva solicitud, solicitud de modificación y cancelación (`S-10`). Por cada nueva solicitud y solicitud de modificación recibe además un correo.
  * `CA-05` Si el correo falla, el cambio de estado no se revierte; el envío se reintenta 3 veces `[SUPUESTO]` y se registra el error.
  * `CA-06` Se respeta el catálogo de eventos:

    | Evento | Destinatario | Canal | Historia que lo dispara |
    | :--- | :--- | :--- | :--- |
    | Verificación de correo | Cliente / Owner | Correo | HU-001, HU-022 |
    | Recuperación de contraseña | Cliente | Correo | HU-003 |
    | Invitación de administrador | Administrador invitado | Correo | HU-023 |
    | Bloqueo temporal vencido | Cliente | Correo | HU-010 |
    | Nueva solicitud | Administradores | App y correo | HU-011 |
    | Solicitud confirmada | Cliente | App y correo | HU-013 |
    | Solicitud rechazada (por el administrador o por el sistema) | Cliente | App y correo | HU-014, HU-018 |
    | Cambio de especialista | Cliente | Correo (y app `[SUPUESTO]`) | HU-015 |
    | Cancelación por el centro | Cliente | App y correo | HU-016 |
    | Cancelación por el cliente | Administradores | App | HU-020 |
    | Solicitud de modificación | Administradores | App y correo | HU-024 |
    | Modificación aprobada o rechazada (por el administrador o por el sistema) | Cliente | App y correo | HU-025 |
    | "Requiere atención" | Administrador y cliente afectado | Correo | HU-005, HU-006, HU-007 |
    | Cambio de horario o bloqueo que afecta reservas | Cliente afectado | Correo | HU-006, HU-007 |

---

## 2. Ciclo de vida de la reserva

| Estado actual | Evento | Estado nuevo | Quién | ¿Ocupa cupo después? |
| :--- | :--- | :--- | :--- | :---: |
| — | Envía solicitud | Pendiente de aprobación | Cliente | Sí |
| Pendiente de aprobación | Aprueba y asigna especialista | Confirmada | Administrador | Sí |
| Pendiente de aprobación | Rechaza con motivo | Rechazada | Administrador | No |
| Pendiente de aprobación | Llega el límite de revisión (30 min antes) | Rechazada | Sistema | No |
| Pendiente de aprobación | Cancela | Cancelada | Cliente | No |
| Pendiente de aprobación | Modifica fecha u hora | Pendiente de aprobación | Cliente | Sí (nuevo horario) |
| Confirmada | Cancela | Cancelada | Cliente o Administrador | No |
| Confirmada | Solicita modificación | Confirmada (con "Modificación pendiente") | Cliente | Sí (horario original y horario solicitado) |
| Confirmada con modificación pendiente | Aprueba la modificación | Confirmada (nuevo horario) | Administrador | Sí (solo el nuevo horario) |
| Confirmada con modificación pendiente | Rechaza, vence el plazo o el cliente la retira | Confirmada (horario original) | Administrador, Sistema o Cliente | Sí (solo el horario original) |
| Confirmada | Registra atención | Atendida | Administrador | No aplica |
| Confirmada | Registra inasistencia | No asistió | Administrador | No aplica |

`Rechazada`, `Cancelada`, `Atendida` y `No asistió` son estados finales. "Requiere atención" y "Modificación pendiente" son indicadores sobre una cita activa, no estados.

---

## 3. Matriz de trazabilidad de reglas de negocio

| Regla | Descripción | Historias |
| :--- | :--- | :--- |
| `RN-01` | Disponibilidad de especialistas | HU-005, HU-009, HU-013, HU-015 |
| `RN-02` | Bloqueo temporal de 10 minutos | HU-010, HU-011 |
| `RN-03` | Aprobación de reservas | HU-011, HU-013, HU-014, HU-018 |
| `RN-04` | Sin fechas ni horas pasadas; inicio 60 min posterior | HU-009, HU-010, HU-011, HU-024 |
| `RN-05` | Sin reservas duplicadas (por beneficiario) | HU-010, HU-011, HU-024 |
| `RN-06` | Sin cruce de horarios (por beneficiario) | HU-010, HU-011, HU-024 |
| `RN-07` | Control de disponibilidad | HU-005, HU-009, HU-010, HU-013, HU-020, HU-024 |
| `RN-08` | Horarios y fechas configurados | HU-006, HU-007, HU-009, HU-011 |
| `RN-09` | Máximo 2 horas por cuenta, intervalos de 30 min | HU-010, HU-011, HU-017, HU-024 |
| `RN-10` | Duración mínima del servicio | HU-004, HU-008, HU-010, HU-011 |
| `RN-11` | Plazo de revisión (anticipación 60 min / aprobación hasta 30 min antes) | HU-011, HU-013, HU-018 |
| `RN-12` | Solo el cliente crea reservas | HU-011 |
| `RN-13` | Modificación hasta 2 h antes | HU-024, HU-025 |
| `RN-14` | Precedencia de la configuración | HU-006, HU-007 |
| `RN-15` | Datos personales y verificación | HU-001, HU-022 |
| `RN-16` | Roles de administración | HU-002, HU-022, HU-023 |
| `RN-17` | Indicador "Requiere atención" | HU-005, HU-006, HU-007, HU-012, HU-015 |
| `RN-18` | Garantía de especialista en todo el rango | HU-005, HU-009, HU-010, HU-011, HU-013, HU-024, HU-025 |
| `RN-19` | Una cuenta por correo | HU-001, HU-022, HU-023 |
| `RN-20` | Identidad del beneficiario por nombre | HU-010, HU-011 |

---

## 4. Verificación de dependencias de la hoja de ruta

Cada historia depende solo de historias de sprints anteriores o del mismo sprint en el orden indicado.

| Historia | Depende de | ¿Cumple? |
| :--- | :--- | :---: |
| HU-001, HU-022, HU-023, HU-003 | HU-021 (envío de correos), HU-002 | Sí |
| HU-004, HU-006, HU-007 | HU-002, HU-021 | Sí |
| HU-005 | HU-006 (horario por defecto), HU-021 | Sí |
| HU-008 | HU-004 | Sí |
| HU-009 | HU-004, HU-005, HU-006, HU-007 | Sí |
| HU-010 | HU-001 (correo verificado), HU-009 | Sí |
| HU-011 | HU-010, HU-021 | Sí |
| HU-012, HU-014, HU-013 | HU-011 | Sí |
| HU-015, HU-016, HU-017 | HU-013 (necesitan citas confirmadas) | Sí |
| HU-018 | HU-011, HU-021 | Sí |
| HU-019, HU-020 | HU-011 | Sí |
| HU-024 | HU-011, HU-013, HU-020 | Sí |
| HU-025 | HU-024, HU-013 | Sí |

Nota: la parte `Atendida` del tope de 2 horas (`HU-010 CA-04`) se verifica en el Sprint 3 con datos sembrados, porque el estado se produce recién con `HU-017` (Sprint 4).

---

## 5. Hoja de ruta sugerida

| Entrega | Historias (en orden) | Resultado |
| :--- | :--- | :--- |
| **Sprint 1** | HU-021, HU-022, HU-002, HU-023, HU-001, HU-003 | Notificaciones base, registro del establecimiento, acceso de administradores y clientes, recuperación de contraseña. |
| **Sprint 2** | HU-004, HU-006, HU-007, HU-005 | Servicios, horarios, fechas especiales, especialistas y capacidad. |
| **Sprint 3** | HU-008, HU-009, HU-010, HU-011 | El cliente puede solicitar una cita sin sobreventa. |
| **Sprint 4** | HU-012, HU-014, HU-013, HU-015, HU-016, HU-017, HU-018 | El centro gestiona las solicitudes y registra la asistencia. |
| **Sprint 5** | HU-019, HU-020, HU-024, HU-025 | Seguimiento, cancelación y modificación (HU-024 y HU-025 son `P1`). **Cierre del MVP.** |

---

## 6. Pendientes de definición

### 6.1. Confirmados por el PO

| ID | Tema | Estado |
| :--- | :--- | :--- |
| P-01 | Cruce entre beneficiarios con tope de 2 h por cuenta | Confirmado |
| P-02 | Duración mínima configurable por servicio (múltiplo de 30, entre 30 y 120) | Confirmado |
| P-05 | "Requiere atención" sigue ocupando cupo; sin plazo | Confirmado |
| P-06 | "No asistió" lo marca el administrador, sin cierre automático | Confirmado |
| P-10 | Precedencia: rige el último cambio registrado | Confirmado |
| P-07 | Modificación de cita Confirmada | Superado por R-23: se conserva la original |

### 6.2. Abiertos

Cada pendiente tiene un supuesto aplicado. Ninguno es una decisión cerrada.

| ID | Pendiente | Supuesto aplicado | Historias |
| :--- | :--- | :--- | :--- |
| P-03 | ¿Un solo centro o varios? ¿Cuánto dura una invitación? | Un solo centro; invitación válida 48 h. | HU-022, HU-023 |
| P-04 | ¿"Hasta 30 min antes" es el límite exacto de aprobación? | Sí. | HU-013, HU-018 |
| P-08 | Unicidad del celular y texto legal. | El celular no es único. | HU-001, HU-022 |
| P-09 | "Internet Explorer en su versión LTS": IE no tiene una versión con ese nombre; ¿IE11 en Windows LTSC o modo Internet Explorer de Edge? Las ventanas de medición de los RNF no están definidas. | Se registra el valor tal como se indicó. | DoD |
| P-11 | "Asignar el rol de administrador a otro usuario": ¿solo por invitación a un correo sin cuenta, o también a un cliente existente? Con "un correo, una cuenta", convertirlo le quitaría el rol de cliente. | Solo por invitación a un correo sin cuenta. | HU-023 |
| P-12 | ¿El refresco automático de disponibilidad cuenta como actividad? | Sí, mientras el usuario permanece en el flujo de reserva. | HU-002 |
| P-13 | Plazo de revisión de una modificación. | 30 min antes del nuevo inicio o al llegar la hora de inicio de la cita original, lo que ocurra primero. | HU-025 |
| P-14 | ¿Una cita Pendiente que se modifica se actualiza de inmediato? | Sí, sigue pendiente con el nuevo horario. | HU-024 |
| P-15 | ¿La cuenta de un administrador se vincula a un especialista? | No. | HU-023 |

### 6.3. Fuera del alcance del primer entregable

| Tema | Riesgo conocido |
| :--- | :--- |
| Protección del registro del establecimiento (R-25) | Quien acceda primero al sistema recién desplegado puede registrarse como Owner. |
| Edición de perfil, derechos ARCO y consentimiento del beneficiario (R-34) | Pendiente de cumplimiento de la Ley N.º 29733 para esos casos. |
| Recuperación de contraseña de administradores y transferencia de propiedad (R-24) | Si el Owner pierde su contraseña, no existe forma de recuperar su acceso. |

### 6.4. Riesgos aceptados por el PO

* Sesión de 60 segundos: un cliente que tarda más de 60 segundos sin llamar a un servicio dentro de su flujo pierde su sesión y su bloqueo.
* Identidad del beneficiario solo por nombre: dos personas con el mismo nombre se tratan como la misma.
* Anticipación de 60 minutos evaluada al seleccionar y al enviar: un intervalo seleccionado justo a 60 minutos de su inicio no se puede enviar un instante después.
* Durante una modificación, el cliente ocupa temporalmente el cupo del horario original y el del nuevo.

---
