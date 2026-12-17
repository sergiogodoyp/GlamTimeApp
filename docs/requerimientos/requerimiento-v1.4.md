# Requerimiento funcional

## Aplicación de reservas para un centro de belleza y peluquería

**Versión:** 1.4\
**Fecha:** 9 de diciembre de 2026\
**Nombre:** GlamTime\

> **Cómo leer esta versión.** Los cambios respecto de la v1.3 se marcan con 🔄 (modificado) y 🆕 (nuevo). "Confirmado por el PO" indica una decisión explícita. Un `[SUPUESTO]` indica que el PO no respondió o no precisó el detalle; todos están en la sección 10 y ninguno es una decisión cerrada.

------------------------------------------------------------------------

## 0. Control de cambios de la v1.4

**Decisiones del PO (respuestas a la auditoría de la v1.3):**

| Ref. | Tema | Cambio aplicado | Secciones |
|---|---|---|---|
| R-49 | Modificar una cita | El nuevo horario puede solaparse con la propia cita original; solo se ignora la propia cita. | 4.8, RN-13 |
| R-50 | Aprobar con especialista | El sistema impide elegir un especialista que deje inviable otra pendiente, advierte y sugiere el adecuado. | RN-03 |
| R-51 | Sobre-reserva por cambios de configuración | El PO indicó que no debe darse y que no se considere; no se define un criterio de selección de citas. | 5, RN-17 |
| R-52 | Cambio de correo | Se pide la contraseña actual. No se avisa al correo anterior. | 4.9, RN-21 |
| R-53 | Correo nuevo ya usado | Se rechaza al guardar y también al verificar. | 4.9, RN-21 |
| R-54 | Cambio de nombre | Las citas cuyo beneficiario es "Yo" pasan a mostrar el nombre nuevo. | 4.9, RN-21 |
| R-55 | Sesión | El administrador se cierra a los 15 minutos de inactividad. El formulario del cliente conserva sus datos al vencer los 60 s, con un solo aviso al volver. | 8, 9 |
| R-56 | Verde de `RN-18` | "Completable" incluye anticipación de 60 min, cruce del beneficiario y tope de 2 h. El cálculo es exacto. | RN-18 |

**Supuestos por defecto** (el PO no respondió; se aplicó la propuesta de la auditoría):

| Ref. | Tema | Supuesto aplicado | Secciones |
|---|---|---|---|
| S-11 | Límite de aprobación | Con exactamente 30 min aún se puede aprobar; el rechazo del sistema aplica con menos de 30 min. | RN-11 |
| S-12 | Modificación pendiente y acciones del administrador | Cancelar o registrar asistencia cancela la modificación; reasignar la mantiene. | 4.8, RN-13 |
| S-13 | Límites | Máximo 5 solicitudes pendientes por cuenta y reservas hasta 60 días por adelantado. | 4.3 |
| S-14 | Navegadores móviles | Se agregan Safari en iOS y Chrome en Android. | 8 |
| S-15 | Avisos | Modificación retirada (a administradores) y "Requiere atención" resuelto (al cliente). | 3.1, 4.6 |
| S-16 | Servicios | Desactivar un servicio o cambiar su duración mínima no altera reservas existentes. | RN-10 |
| S-17 | Formatos y mensajes | Se redactó un catálogo de formatos y textos exactos. | Anexo B |

**No aplicado:** la propuesta de mensajes que no revelen si un correo existe (pregunta 11) choca con el registro en un solo paso y con la sesión iniciada al registrarse (`HU-001 CA-04`); queda como P-26.

------------------------------------------------------------------------

## 1. Objetivo del proyecto

Desarrollar una aplicación web que permita gestionar y reservar citas para un centro de belleza o peluquería.

El sistema debe facilitar la administración de las citas, la configuración de los horarios de atención, el control de la disponibilidad de los especialistas y la gestión de las reservas realizadas por los clientes. También debe permitir registrar el establecimiento y crear su cuenta principal de administración.

La aplicación debe ofrecer una experiencia sencilla e intuitiva, permitiendo que los usuarios se registren y realicen reservas en la menor cantidad de pasos posible.

## 2. Tipos de usuarios

El sistema debe contemplar dos tipos de usuarios:

### 2.1. Administrador

Puede ser la dueña del centro de belleza o alguno de los especialistas que trabajan en el establecimiento. Existen dos niveles:

-   **Owner:** cuenta creada automáticamente al registrar el establecimiento. Tiene los permisos principales de administración y es la única que gestiona a los demás administradores. El sistema no ofrece recuperación de contraseña ni transferencia de propiedad para el Owner; el Owner sí puede asignar el rol de administrador a otras personas.
-   **Administrador invitado:** cuenta creada por invitación del Owner. Tiene los mismos permisos operativos que el Owner, salvo la gestión de administradores. El Owner también opera las citas (confirmado por el PO).

Sus responsabilidades y permisos incluyen:

-   Visualizar y gestionar las citas.
-   Aprobar o rechazar las solicitudes de reserva.
-   Marcar las citas como atendidas o como "No asistió".
-   Configurar los horarios y las fechas de atención.
-   Bloquear fechas u horas en las que no se brindará atención.
-   Crear y editar las especialidades o servicios ofrecidos por el establecimiento.
-   Registrar a los especialistas, sus horarios y sus ausencias.
-   (Owner) Invitar a otros administradores por correo electrónico (asignándoles el rol de administrador), activarlos, desactivarlos y gestionar sus accesos.

El administrador **no** registra citas telefónicas o presenciales: todas las reservas las realiza el cliente desde la aplicación web.

Un mismo correo electrónico solo puede tener una cuenta, de cliente o de administrador. La cuenta de un administrador no se vincula a un especialista (P-15, confirmado por el PO).

### 2.2. Cliente

Es la persona que recibirá el servicio en el centro de belleza. También puede ser una persona que realiza una reserva en nombre de un familiar o amigo.

Sus funcionalidades incluyen:

-   Registrarse e iniciar sesión.
-   Recuperar su contraseña.
-   Consultar los servicios disponibles.
-   Consultar fechas y horarios disponibles.
-   Realizar solicitudes de reserva.
-   Consultar el estado y el historial de sus reservas.
-   Cancelar una cita.
-   Modificar una cita.
-   Editar su perfil: nombre, correo y celular.

## 3. Funcionalidades del administrador

### 3.1. Gestión de citas

El administrador debe poder:

-   Visualizar todas las citas registradas en el sistema.
-   Consultar el detalle de cada cita.
-   Aprobar o rechazar las solicitudes de reserva.
-   Elegir el especialista que atenderá cada cita al aprobarla, y cambiarlo después si es necesario. El cliente no elige especialista; se le notifica por correo cuando cambia.
-   Consultar el estado de cada cita.
-   Identificar los horarios reservados y la disponibilidad restante.
-   Marcar una cita confirmada como **Atendida** o **No asistió** una vez llegada su hora de inicio. Siempre lo decide el administrador de forma manual; no hay cierre automático.
-   Recibir un aviso dentro de la app y por correo por cada nueva solicitud de reserva y de modificación. Lo reciben todos los administradores activos, incluido el Owner. 🆕 `[SUPUESTO]` También se les avisa dentro de la app cuando el cliente retira una modificación (P-30).
-   Aprobar o rechazar las solicitudes de modificación de citas confirmadas.

### 3.2. Configuración de horarios de atención

El administrador debe poder:

-   Configurar y modificar las horas de atención del establecimiento.
-   Definir horarios diferentes según el día de la semana.
-   Definir **horario partido** en un mismo día (por ejemplo, 09:00–13:00 y 15:00–19:00).
-   Definir un cierre a las **24:00**.
-   Modificar los horarios para fechas especiales o feriados. Por ejemplo, establecer una jornada de atención más corta que la habitual.
-   Definir el horario de cada especialista de forma independiente (por ejemplo, jornada parcial).

### 3.3. Gestión de fechas de atención

El administrador debe poder:

-   Configurar los días en los que el establecimiento brindará atención.
-   Bloquear fechas específicas en las que no se podrá trabajar por algún motivo.
-   Bloquear **parte de un día** (un rango de horas de una fecha).
-   Evitar que los clientes realicen reservas en fechas u horas bloqueadas.

### 3.4. Gestión de especialidades o servicios

El administrador debe poder:

-   Crear nuevas especialidades o servicios que ofrece el centro de belleza.
-   Editar las especialidades o servicios existentes.
-   Definir la **duración mínima** de cada servicio, que no puede ser menor a 30 minutos.
-   Mantener actualizada la lista de opciones que los clientes pueden seleccionar al realizar una reserva.

### 3.5. Registro del establecimiento y gestión de administradores

-   El sistema debe permitir registrar un establecimiento y crear automáticamente la cuenta de Administrador (Owner).
-   El Owner debe poder invitar a otros administradores mediante correo electrónico, asignándoles el rol de administrador.
-   El Owner debe poder activar o desactivar cuentas de administradores y gestionar sus accesos.

## 4. Funcionalidades del cliente

### 4.1. Registro e inicio de sesión

-   El sistema debe permitir que el cliente se registre de manera sencilla y en la menor cantidad de pasos posible.
-   El registro debe validar los datos ingresados, verificar el correo electrónico y recoger la aceptación de los términos y de la política de protección de datos personales, conforme a la normativa peruana (Ley N.º 29733). `[SUPUESTO]` La aceptación es obligatoria para registrarse y el cliente puede consultar servicios y horarios sin verificar su correo, pero no puede seleccionar ni bloquear intervalos ni reservar hasta verificarlo.
-   El cliente debe poder iniciar sesión para acceder a las funcionalidades de la aplicación.
-   El cliente debe poder restablecer su contraseña mediante un enlace enviado a su correo. La recuperación de contraseña no está disponible para administradores.

### 4.2. Consulta de servicios y disponibilidad

-   El cliente debe poder consultar las especialidades o servicios disponibles.
-   Después de seleccionar un servicio, debe poder consultar las fechas y los horarios disponibles.
-   Los horarios mostrados deben respetar la configuración realizada por el administrador.
-   La disponibilidad debe reflejar la cantidad de especialistas que pueden atender en cada horario.

### 4.3. Reserva de citas

El cliente debe poder realizar una reserva mediante el siguiente flujo:

1.  Seleccionar la especialidad o servicio que desea recibir.
2.  Seleccionar la fecha de la cita.
3.  Visualizar los horarios disponibles para la fecha seleccionada.
4.  Seleccionar uno o varios intervalos de tiempo, según la duración que necesite la reserva.
5.  Enviar la solicitud de reserva para su revisión y aprobación por parte del administrador.

**Reglas para la selección de horarios:**

-   Los horarios deben mostrarse en intervalos de 30 minutos.
-   El cliente debe poder seleccionar más de un intervalo consecutivo. Un rango solo se puede seleccionar si existe un especialista que pueda atenderlo completo (RN-18).
-   La duración reservada no puede ser menor que la duración mínima del servicio.
-   El tiempo máximo de reserva debe ser de 2 horas por especialidad en un mismo día, **por cuenta**. Se suman las citas Pendiente de aprobación, Confirmada y Atendida de esa cuenta para ese servicio y esa fecha.
-   Solo se pueden reservar horarios cuyo inicio sea **al menos 60 minutos posterior** a la hora actual. La regla se evalúa **al seleccionar** y **al enviar** la solicitud.
-   El sistema debe mostrar visualmente los horarios reservados, bloqueados temporalmente o que ya no estén disponibles.
-   🆕 `[SUPUESTO]` Un cliente puede tener como máximo 5 solicitudes Pendiente de aprobación a la vez y puede reservar hasta 60 días por adelantado (P-27).

### 4.4. Visualización de disponibilidad

El sistema debe mostrar la disponibilidad de los horarios mediante indicadores visuales, como colores.

Todos los especialistas realizan los mismos servicios. Por tanto, la disponibilidad de cada horario debe calcularse considerando la cantidad total de especialistas disponibles **(activos, dentro de su horario y sin ausencia)** y las reservas que ocupan ese horario.

**Ejemplo:** si el centro de belleza cuenta con tres especialistas y los tres tienen citas reservadas de 10:00 a. m. a 11:00 a. m., ese horario debe mostrarse como no disponible para nuevas reservas.

Si solamente dos especialistas tienen citas en ese horario, debe quedar disponible un cupo para una nueva reserva.

**Garantía de especialista en todo el rango:** un horario o rango solo se muestra como disponible y se puede seleccionar si, considerando todas las reservas activas, los bloqueos vigentes y las solicitudes de modificación pendientes, existe una asignación de especialistas en la que cada reserva queda atendida completa por un único especialista. Contar cupos por intervalo no basta (ver ejemplo en la sección 7). Las citas Confirmadas conservan el especialista que se les asignó, y las citas con "Requiere atención" también entran al cálculo. Además, un horario se muestra en verde solo si puede completarse la duración mínima del servicio elegido.

### 4.5. Bloqueo temporal de horarios durante una reserva

Cuando un cliente seleccione un horario disponible, el sistema debe bloquearlo temporalmente durante 10 minutos para evitar que otro cliente reserve el mismo cupo mientras completa el proceso.

Este comportamiento debe ser similar a la selección de asientos al comprar un boleto de bus o de cine: el espacio seleccionado queda temporalmente bloqueado mientras se completa la operación.

Si el cliente no finaliza la solicitud dentro de los 10 minutos, el bloqueo debe liberarse automáticamente y el cupo debe volver a estar disponible.

Al liberarse el bloqueo por vencimiento, el sistema avisa al cliente **por correo electrónico**. El cliente aún puede enviar la solicitud con ese bloqueo vencido **si el cupo sigue libre** y se cumplen las demás validaciones. La selección permanece en pantalla y no se muestra ningún indicador visual adicional.

El bloqueo temporal no debe impedir que otros clientes reserven otros cupos disponibles en ese mismo horario, siempre que existan especialistas disponibles.

### 4.6. Consulta y seguimiento de reservas

El cliente debe poder:

-   Consultar el estado de sus citas.
-   Recibir una notificación, **por correo y dentro de la app** salvo donde se indique, cuando su solicitud sea confirmada o rechazada, cuando cambie su especialista, cuando la cita sea cancelada por el centro, cuando se apruebe o rechace una modificación de su cita y cuando una cita quede marcada como "Requiere atención" (solo por correo) 🆕 o deje de estarlo (`[SUPUESTO]`, solo dentro de la app; P-30). El aviso de bloqueo temporal vencido es por correo, y los cambios de su perfil se avisan dentro de la app.
-   Recibir el motivo del rechazo, cuando corresponda. Por ejemplo, falta de disponibilidad de especialistas.
-   Consultar el historial de sus reservas y los estados correspondientes.

### 4.7. Cancelación de citas

-   El cliente debe poder cancelar una cita previamente reservada.
-   Al cancelar una cita, el cupo correspondiente debe volver a estar disponible para otros clientes, de acuerdo con las reglas de disponibilidad.

### 4.8. Modificación de citas

-   El cliente debe poder solicitar el cambio de fecha u horario de una cita hasta **2 horas antes de su hora de inicio**.
-   El nuevo horario debe estar disponible y cumplir todas las reglas de reserva, incluida la garantía de especialista en todo el rango.
-   Se evalúa la disponibilidad de especialistas y que no haya bloqueos de fecha u hora, al elegir el nuevo horario y de nuevo al aprobar la modificación.
-   Al elegir el nuevo horario se aplica el bloqueo temporal de 10 minutos. No hay un máximo de modificaciones por cita.
-   🆕 El nuevo horario puede solaparse con la propia cita original; para validar el cruce solo se ignora la propia cita.
-   **Cita Confirmada:** la cita original se **conserva**, con su horario y su especialista, hasta que el administrador apruebe la modificación. Mientras tanto la cita queda con el indicador "Modificación pendiente" y el nuevo horario queda retenido. Si el administrador rechaza la modificación o vence su plazo de revisión, la cita original sigue vigente.
-   **Cita Pendiente de aprobación:** el cambio se aplica de inmediato y la solicitud sigue pendiente con el nuevo horario (P-14, confirmado por el PO).
-   `[SUPUESTO]` Se modifican la fecha y el horario; para cambiar el servicio o el beneficiario se cancela la cita y se crea otra.

### 4.9. Edición del perfil

-   El cliente debe poder editar su nombre completo, su correo y su celular. Los tres siguen siendo obligatorios y se validan igual que en el registro.
-   Un correo que ya pertenece a otra cuenta, de cliente o de administrador, no se puede usar (`RN-19`).
-   Cada cambio de perfil se notifica dentro de la app.
-   🔄 Para cambiar el correo se pide la contraseña actual (confirmado por el PO). Se envía un enlace de verificación al correo nuevo y `[SUPUESTO]` el correo anterior sigue vigente hasta verificarlo (P-19). No se avisa al correo anterior (confirmado por el PO).
-   🆕 Si al guardar o al verificar el correo nuevo ya pertenece a otra cuenta o a una invitación, se rechaza (confirmado por el PO).
-   🆕 Al cambiar el nombre, las citas cuyo beneficiario es "Yo" muestran el nombre nuevo; las citas de terceros no cambian (confirmado por el PO).

## 5. Estados de las citas

Se proponen los siguientes estados para identificar la situación de cada reserva:

| Estado | Descripción |
|---|---|
| Pendiente de aprobación | El cliente envió la solicitud y está esperando que el administrador la revise. |
| Confirmada | El administrador aprobó la solicitud de reserva. |
| Rechazada | El administrador (o el sistema, por falta de revisión a tiempo) rechazó la solicitud, con su motivo. |
| Cancelada | La cita fue cancelada por el cliente o por el administrador. |
| Atendida | El cliente recibió el servicio. |
| No asistió | El cliente no se presentó a su cita confirmada. |

La solicitud debe registrarse inicialmente con el estado **Pendiente de aprobación**. Cuando el administrador la apruebe, el estado debe cambiar a **Confirmada**. Si la rechaza, debe cambiar a **Rechazada** y registrar el motivo correspondiente.

**Indicador "Requiere atención":** no es un estado. Es una marca que el sistema coloca sobre una cita activa cuando un cambio de configuración (horario, fecha bloqueada, ausencia o desactivación de un especialista) la deja sin poder atenderse. La cita conserva su estado hasta que el administrador la resuelva. Se notifica por correo. El administrador decide cómo resolverla con las opciones de gestión de la cita (aprobar, rechazar, cancelar, reasignar o registrar asistencia); el indicador no bloquea ninguna acción ni tiene plazo. La cita sigue ocupando cupo y entra en el cálculo de la garantía de especialista (`RN-18`).

**Indicador "Modificación pendiente":** tampoco es un estado. Marca una cita Confirmada cuyo cliente solicitó un cambio de horario que el administrador aún no resolvió.

## 6. Reglas de negocio

### RN-01. Disponibilidad de especialistas

Todos los especialistas del centro de belleza pueden realizar las mismas especialidades o servicios. El sistema debe considerar la cantidad de especialistas disponibles para determinar cuántas reservas pueden aceptarse en un mismo horario.

### RN-02. Bloqueo temporal de horarios

Cuando un cliente seleccione un horario disponible, el sistema debe bloquear temporalmente el cupo durante 10 minutos.

Si el cliente no completa la solicitud dentro de ese tiempo, el bloqueo debe liberarse automáticamente.

El bloqueo debe aplicarse únicamente al cupo seleccionado y no debe impedir que otros clientes utilicen los demás cupos disponibles del mismo horario.

Con el bloqueo vencido, el cliente puede enviar la solicitud si el cupo sigue libre; el sistema lo vuelve a tomar de forma atómica al enviar.

### RN-03. Aprobación de reservas

Toda solicitud de reserva debe registrarse inicialmente con el estado **Pendiente de aprobación**.

El administrador debe revisar la disponibilidad y aprobar o rechazar la solicitud:

-   Si la aprueba, el estado cambia a **Confirmada**.
-   Si la rechaza, el estado cambia a **Rechazada** y se debe registrar el motivo.
-   El administrador puede aprobar **hasta 30 minutos antes de la hora de inicio**. Pasado ese límite sin respuesta, el sistema la considera rechazada.
-   🆕 Al elegir el especialista, el sistema impide una elección que deje sin asignación factible a otra solicitud pendiente: muestra una advertencia y sugiere el especialista adecuado (confirmado por el PO). `[SUPUESTO]` La elección se bloquea, no solo se advierte (P-23).

### RN-04. Restricción de fechas y horarios pasados

El sistema no debe permitir reservas para fechas u horarios anteriores a la fecha y hora actual.

Además, solo se pueden reservar horarios cuyo inicio sea **al menos 60 minutos posterior** a la hora actual, siempre que exista disponibilidad. La regla se evalúa al seleccionar y al enviar; si al enviar ya no se cumple, la solicitud se rechaza aunque el bloqueo siga vigente.

**Ejemplo:** si el cliente ingresa a la aplicación a las 10:00 a. m., puede reservar para las 11:00 a. m. (inicio exacto a 60 minutos), siempre que ese horario esté disponible. No puede reservar para las 10:30 a. m.

### RN-05. Restricción de reservas duplicadas

Una misma persona (beneficiario) no puede tener dos reservas activas que coincidan en el mismo horario. Una cuenta sí puede tener reservas simultáneas para beneficiarios distintos (confirmado por el PO).

### RN-06. Restricción de cruce de horarios

Una misma persona (beneficiario) no puede tener reservas cuyos rangos horarios se superpongan, incluso si corresponden a diferentes especialidades o servicios. Se permite el cruce entre beneficiarios distintos de una misma cuenta (confirmado por el PO).

### RN-07. Control de disponibilidad

Para calcular la disponibilidad, el sistema debe considerar:

-   La cantidad de especialistas que pueden atender.
-   Las reservas pendientes de aprobación.
-   Las reservas confirmadas.
-   Los bloqueos temporales vigentes.
-   Los horarios y las fechas configurados por el administrador.
-   El horario individual y las ausencias de cada especialista.

La cantidad de reservas activas y bloqueos temporales para un mismo intervalo no debe superar la cantidad de especialistas disponibles. Además, debe existir una asignación factible de especialistas (RN-18).

**Fórmula de disponibilidad** (consolidación de reglas ya definidas, sin reglas nuevas): un especialista aporta capacidad a un intervalo si está activo, el intervalo cae dentro de su jornada y dentro del horario efectivo del centro (horario semanal, o el horario especial de la fecha, menos las fechas y horas que el administrador bloqueó) y no tiene una ausencia que lo cubra. `[SUPUESTO]` Un especialista no aporta capacidad fuera del horario del centro.

### RN-08. Respeto de horarios y fechas configurados

El sistema no debe permitir reservas fuera del horario de atención configurado ni en fechas u horas bloqueadas por el administrador.

### RN-09. Duración máxima de la reserva

Una reserva no puede superar las 2 horas por especialidad en un mismo día, **por cuenta**. El cálculo suma las citas en estado Pendiente de aprobación, Confirmada y Atendida de esa cuenta para ese servicio y esa fecha, más la selección actual. La selección debe realizarse utilizando intervalos de 30 minutos. `[SUPUESTO]` Las citas "No asistió" no suman al tope.

### RN-10. Duración mínima del servicio

Cada servicio tiene una duración mínima, en múltiplos de 30 minutos y no menor a 30 minutos. Una reserva no puede ser más corta que esa duración. La duración mínima es configurable por servicio, en múltiplos de 30 minutos, entre 30 y 120 minutos (confirmado por el PO). 🆕 `[SUPUESTO]` Cambiar la duración mínima o desactivar un servicio no altera las reservas existentes; solo rige para reservas nuevas (P-28).

### RN-11. Plazo de revisión de solicitudes

Una solicitud solo puede enviarse con al menos 60 minutos de anticipación. El administrador dispone hasta 30 minutos antes de la hora de inicio para aprobarla. 🆕 `[SUPUESTO]` Con exactamente 30 minutos aún se puede aprobar; el rechazo del sistema aplica cuando faltan menos de 30 minutos (P-30). Si ese límite pasa y la solicitud sigue pendiente, el sistema la rechaza con el motivo "No fue revisada a tiempo" y libera el cupo.

### RN-12. Origen de las reservas

Solo el cliente puede crear reservas, desde la aplicación web. El administrador no registra citas telefónicas ni presenciales.

### RN-13. Modificación de citas

El cliente puede solicitar la modificación de una cita hasta 2 horas antes de su hora de inicio. El nuevo horario debe estar disponible y cumplir RN-04 a RN-09 y RN-18.

Si la cita está **Confirmada**, se conserva la original, con su especialista y su cupo, hasta que el administrador apruebe la modificación. Mientras tanto el nuevo horario ocupa cupo como una solicitud pendiente. Al aprobarse, el nuevo horario reemplaza al original (con el especialista que elija el administrador) y se libera el cupo original. Si el administrador la rechaza, o vence su plazo, la cita original sigue Confirmada y se libera el cupo del nuevo horario. El plazo de revisión vence 30 minutos antes del nuevo inicio o al llegar la hora de inicio de la cita original, lo que ocurra primero (P-13, confirmado por el PO).

Si la cita está **Pendiente de aprobación**, el cambio se aplica de inmediato y la solicitud sigue pendiente (P-14, confirmado por el PO).

Al elegir el nuevo horario se aplica el bloqueo temporal de 10 minutos (`RN-02`). Se evalúa la disponibilidad de especialistas y que no haya bloqueos de fecha u hora, tanto al elegirlo como al aprobar la modificación. No hay un máximo de modificaciones por cita.

🆕 El nuevo horario puede solaparse con la propia cita original: para `RN-05` y `RN-06` se ignora solo la propia cita. `[SUPUESTO]` En los intervalos solapados la cita cuenta una sola vez para la capacidad (P-22). `[SUPUESTO]` Si la cita ya es más corta que la duración mínima vigente del servicio, puede mantener su duración (P-28). `[SUPUESTO]` Si el administrador cancela la cita o registra su asistencia, la modificación pendiente se cancela y se avisa al cliente; reasignar el especialista la mantiene (P-30).

### RN-14. Precedencia de la configuración

La configuración que indica el administrador prevalece. Una fecha con horario especial o bloqueo sustituye al horario semanal. Si una fecha tiene a la vez horario especial y bloqueo, rige el último cambio registrado, y el sistema advierte del conflicto al guardar (confirmado por el PO). Cada cambio que afecte reservas activas se notifica por correo a los clientes y marca las citas con "Requiere atención".

### RN-15. Datos personales y verificación

El registro debe validar el formato de los datos, verificar el correo y registrar el consentimiento del titular conforme a la Ley N.º 29733 (fecha, hora y versión del texto aceptado).

### RN-16. Roles de administración

El Owner se crea al registrar el establecimiento. Solo el Owner invita, activa y desactiva administradores. Una cuenta de administrador desactivada no puede iniciar sesión.

### RN-17. Indicador "Requiere atención"

Una cita activa queda con "Requiere atención" cuando un cambio de configuración impide atenderla. Se notifica por correo al administrador y al cliente afectado, y la cita sigue ocupando cupo mientras no se resuelva (confirmado por el PO). No tiene plazo: el administrador decide cuándo y cómo resolverla con las opciones de gestión de la cita. La cita entra en el cálculo de `RN-18` como cualquier cita activa; `[SUPUESTO]` si su especialista ya no puede atenderla, se cuenta sin especialista fijo (P-18).

### RN-18. Garantía de especialista en todo el rango

Un horario o rango solo puede mostrarse como disponible y seleccionarse si existe una asignación de especialistas en la que todas las reservas activas (incluidas las que tienen "Requiere atención"), los bloqueos vigentes y las solicitudes de modificación pendientes, más la nueva selección, quedan atendidos cada uno por un único especialista durante todo su rango. La validación se repite al enviar la solicitud.

Las citas Confirmadas conservan el especialista que el administrador les asignó: la asignación factible se busca sin cambiarlos. Las solicitudes pendientes, los bloqueos y la nueva selección no tienen especialista fijo.

**Color verde:** un intervalo se muestra Disponible solo si tiene cupos libres y además puede completarse la duración mínima del servicio elegido: existe un rango de esa duración que incluye el intervalo y que un único especialista puede atender completo. 🆕 Para el verde, "completable" exige además cumplir la anticipación de 60 minutos, no cruzarse con una reserva activa del mismo beneficiario y no superar el tope de 2 horas por cuenta (confirmado por el PO). El cálculo es exacto; `[SUPUESTO]` si no termina en 1 segundo, el intervalo no se ofrece (P-25). `[SUPUESTO]` Si hay cupos libres pero no puede completarse la duración mínima, el intervalo se muestra no disponible, con el texto "No alcanza la duración mínima" (P-16).

### RN-19. Una cuenta por correo

Un mismo correo electrónico solo puede tener una cuenta, ya sea de cliente o de administrador.

### RN-20. Identidad del beneficiario

El beneficiario se identifica únicamente por su nombre (sin diferencias de mayúsculas, tildes ni espacios sobrantes). Dos personas con el mismo nombre se consideran la misma a efectos de RN-05 y RN-06. El nombre del titular escrito como tercero equivale a "Yo". `[SUPUESTO]` Limitación aceptada por el PO.

### RN-21. Edición del perfil del cliente

El cliente puede cambiar su nombre, su correo y su celular. 🔄 Para cambiar el correo debe ingresar su contraseña actual. El correo nuevo no puede pertenecer a otra cuenta ni a una invitación (`RN-19`): se rechaza al guardar y también al verificar. El correo nuevo se verifica antes de reemplazar al anterior y no se avisa al correo anterior. Al cambiar el nombre, las citas cuyo beneficiario es "Yo" muestran el nombre nuevo y las de terceros no cambian, de modo que `RN-05`, `RN-06` y `RN-20` siguen funcionando. Cada cambio se notifica dentro de la app.

## 7. Ejemplo de disponibilidad de especialistas

El siguiente ejemplo ilustra cómo debe calcularse la disponibilidad de un horario:

| Especialista | Horario de 10:00 a. m. a 11:00 a. m. |
|---|---|
| Especialista 1 | Reservado |
| Especialista 2 | Reservado |
| Especialista 3 | Disponible |

**Resultado:** el horario todavía tiene un cupo disponible y puede recibir una nueva solicitud de reserva.

Cuando los tres especialistas tengan reservas que ocupen ese intervalo, el horario debe mostrarse como no disponible.

### Ejemplo con jornadas distintas

| Especialista | Jornada | Cita confirmada |
|---|---|---|
| Ana | 09:00 a 13:00 | — |
| Rosa | 13:00 a 18:00 | — |
| Lucía | 09:00 a 18:00 | 12:00 a 14:00 |

Cada intervalo, visto por separado, todavía tiene un cupo libre (Ana a las 12:00 y Rosa a las 13:00). Sin embargo, una reserva de 12:00 a 14:00 **no puede seleccionarse**: ningún especialista puede atenderla completa. Por eso la disponibilidad no se calcula solo contando cupos por intervalo (RN-18).

### Ejemplo de cupo libre sin duración mínima

| Dato | Valor |
|---|---|
| Especialista | Ana, jornada 09:00 a 13:00 |
| Cita confirmada | 12:00 a 12:30 con Ana |
| Servicio | Duración mínima de 60 minutos |

El intervalo 12:30 a 13:00 tiene un cupo libre, pero ningún rango de 60 minutos que lo incluya puede completarse (Ana está ocupada de 12:00 a 12:30 y su jornada termina a las 13:00). Por eso no se muestra en verde, sino no disponible con el texto "No alcanza la duración mínima" (`RN-18`, P-16).

## 8. Requerimientos no funcionales

| ID | Requerimiento | Valor indicado por el PO |
|---|---|---|
| RNF-01 | Concurrencia | 5 usuarios simultáneos. |
| RNF-02 | Navegadores soportados | 🔄 Versiones actuales de Chrome, Edge y Safari de escritorio, y de Safari en iOS y Chrome en Android `[SUPUESTO]`. **Internet Explorer queda fuera del alcance** (decisión del 15/12/2026: Microsoft retiró IE11 en 2022 y Angular no lo soporta; ver P-21). |
| RNF-03 | Tiempo de respuesta de las APIs | El percentil 95 de las llamadas a APIs responde en menos de 2 segundos. Aplica solo a las APIs (confirmado por el PO). |
| RNF-04 | Sesión inactiva | 🔄 Cliente: 60 segundos de inactividad; cuenta como actividad toda llamada a una API o servicio dentro de su flujo, incluido el refresco automático de disponibilidad (P-12, confirmado por el PO). Al vencer, el formulario conserva sus datos y se muestra un solo aviso al volver. Administrador: 15 minutos de inactividad (confirmado por el PO). |
| RNF-05 | Tasa de error | Menor a 5 %. |
| RNF-06 | Reintentos de correo | `[SUPUESTO]` 3 reintentos antes de registrar el envío como fallido. |

## 9. Decisiones de negocio vigentes

| ID | Tema | Decisión |
|---|---|---|
| D-01 | Asignación del especialista | El administrador lo selecciona al aprobar la reserva. |
| D-02 | Cruce de horarios | Se valida **por beneficiario**; una cuenta puede reservar a la vez para personas distintas (confirmado por el PO). |
| D-03 | Cancelación del cliente | Sin anticipación mínima: puede cancelar antes de la hora de inicio. |
| D-04 | Notificaciones | Dentro de la app y por correo. |
| D-05 | Tope de 2 horas | Por **cuenta**; suma Pendiente, Confirmada y Atendida del servicio y día. |
| D-06 | Anticipación | 60 minutos para solicitar; el administrador aprueba hasta 30 minutos antes del inicio. |
| D-07 | Origen de las reservas | Solo el cliente, por la app web. |
| D-08 | Bloqueo vencido | Se puede enviar la solicitud si el cupo sigue libre. |
| D-09 | Garantía de especialista | La disponibilidad garantiza un especialista para todo el rango. |
| D-10 | Modificar cita Confirmada | Se conserva la original hasta que el administrador apruebe. |
| D-11 | Contraseña de administradores | Sin recuperación ni transferencia de propiedad; el Owner asigna el rol de administrador. |
| D-12 | Beneficiario | Se identifica solo por su nombre. |
| D-13 | Sesión | 🔄 Cliente: 60 segundos de inactividad; cuenta como actividad toda llamada a una API del flujo. Administrador: 15 minutos. |
| D-14 | "Requiere atención" | Lo resuelve el administrador, sin plazo; la cita entra en el cálculo de disponibilidad. |
| D-15 | Color verde | Un intervalo es verde solo si puede completarse la duración mínima del servicio. |
| D-16 | Modificar una cita | Aplica el bloqueo de 10 minutos al nuevo horario; no hay máximo de modificaciones. |
| D-17 | Perfil del cliente | Puede editar su nombre, su correo y su celular. |
| D-18 🆕 | Modificar una cita | El nuevo horario puede solaparse con la propia cita; solo se ignora la propia cita. |
| D-19 🆕 | Aprobar con especialista | El sistema impide dejar inviable otra pendiente, advierte y sugiere el especialista adecuado. |

## 10. Pendientes de definición

### 10.1. Confirmados por el PO

| ID | Tema | Estado |
|---|---|---|
| P-01 | Cruce entre beneficiarios con tope de 2 h por cuenta | Confirmado |
| P-02 | Duración mínima configurable por servicio (múltiplo de 30, entre 30 y 120) | Confirmado |
| P-03 | Un solo centro; invitación de administrador válida 48 h | Confirmado |
| P-04 | "Hasta 30 min antes" es el límite exacto de aprobación | Confirmado |
| P-05 | "Requiere atención" sigue ocupando cupo; sin plazo | Confirmado |
| P-06 | "No asistió" lo marca el administrador, sin cierre automático | Confirmado |
| P-08 | El celular no es único | Confirmado |
| P-09 | Navegadores: versiones actuales y con soporte vigente; el percentil 95 aplica solo a las APIs | Confirmado (ver P-21) |
| P-10 | Precedencia: rige el último cambio registrado | Confirmado |
| P-11 | El rol de administrador se asigna solo por invitación a un correo sin cuenta | Confirmado |
| P-12 | El refresco automático de disponibilidad cuenta como actividad | Confirmado |
| P-13 | Plazo de revisión de una modificación: 30 min antes del nuevo inicio o al llegar la hora de inicio de la cita original, lo que ocurra primero | Confirmado |
| P-14 | Una cita Pendiente que se modifica se actualiza de inmediato | Confirmado |
| P-15 | La cuenta de un administrador no se vincula a un especialista | Confirmado |
| P-17 | Sesión del administrador: 15 minutos de inactividad | Confirmado |
| P-07 | Modificación de cita Confirmada | Superado por R-23: se conserva la original |

### 10.2. Abiertos

Se redactó un supuesto y no debe asumirse como decisión cerrada.

| ID | Pendiente | Supuesto aplicado |
|---|---|---|
| P-16 | Color verde: el PO respondió "verde" para un intervalo con cupos y sin asignación factible, y también "verde solo si se puede completar". Se aplicó la segunda. ¿Qué muestra un intervalo con cupos libres que no puede completar la duración mínima? | No disponible (gris) con el texto "No alcanza la duración mínima". ✅ Confirmado por el PO el 15/12/2026: gris con el texto "No alcanza la duración mínima". |
| P-18 | ¿Cómo entra en `RN-18` una cita con "Requiere atención" cuyo especialista ya no puede atenderla? | Cuenta como cita activa sin especialista fijo. |
| P-19 | Edición de perfil: prioridad y vigencia del correo anterior hasta verificar el nuevo. | Prioridad `P1`; el correo anterior sigue vigente hasta verificar el nuevo. |
| P-20 | Tres respuestas del PO a la auditoría de la v1.2 ("Sí, 1 h antes", "Sí, claro" y "ya no realizar más cambios") no se pudieron asociar a una regla sin ambigüedad. | No se aplicó ningún cambio por ellas. |
| P-21 | Sistemas operativos de los usuarios y ventanas de medición de RNF-01, RNF-03 y RNF-05. | 🔄 Internet Explorer queda fuera del alcance (decisión del 15/12/2026); medición en una prueba de carga con 5 usuarios. |
| P-22 | Capacidad en los intervalos donde la modificación se solapa con la propia cita. | La cita cuenta una sola vez en esos intervalos. |
| P-23 | Aprobar con especialista: el PO dijo "impedir ... con advertencia". ¿Se bloquea o solo se advierte? | Se bloquea la elección, con advertencia y sugerencia. ✅ Confirmado por el PO el 15/12/2026: se bloquea la elección, con advertencia y sugerencia. |
| P-24 | Sobre-reserva por ausencia o cambio de horario: el PO indicó que no debe darse y que no se considere. | No se define criterio de selección; se marcan todas las citas que quedan sin poder atenderse. |
| P-25 | Tiempo máximo del cálculo exacto de `RN-18`. | 1 segundo; si se excede, el intervalo no se ofrece. ✅ Confirmado por el PO el 15/12/2026: 1 segundo es el límite correcto; si se excede, el intervalo no se ofrece. |
| P-26 | Mensajes que no revelan si un correo existe (propuesta no respondida). | No aplicado: el registro informa que el correo ya está registrado. |
| P-27 | Límites de abuso: solicitudes pendientes por cuenta y horizonte de fechas. | 5 pendientes por cuenta y 60 días por adelantado. |
| P-28 | Servicio desactivado o con otra duración mínima: efecto en citas existentes y en modificaciones. | Las existentes siguen; una cita más corta que la nueva mínima puede mantener su duración al modificarse. |
| P-29 | Formatos de datos y textos exactos de mensajes (Anexo B). | Los del Anexo B. |
| P-30 | Propuestas de la auditoría v1.3 no respondidas (preguntas 9, 10, 13 y 14). | Se aplicó la propuesta de cada una. |

### 10.3. Fuera del alcance del primer entregable

| Tema | Riesgo conocido |
|---|---|
| Protección del registro del establecimiento (R-25) | Quien acceda primero al sistema recién desplegado puede registrarse como Owner. |
| Derechos ARCO y consentimiento del beneficiario (R-34) | Pendiente de cumplimiento de la Ley N.º 29733 para esos casos. La edición de perfil sí entra (R-43). |
| Recuperación de contraseña de administradores y transferencia de propiedad (R-24) | Si el Owner pierde su contraseña, no existe forma de recuperar su acceso. |

### 10.4. Riesgos aceptados por el PO

-   Sesión de 60 segundos: un cliente que tarda más de 60 segundos sin llamar a un servicio dentro de su flujo pierde su sesión y su bloqueo; sus datos escritos se conservan.
-   Identidad del beneficiario solo por nombre: dos personas con el mismo nombre se tratan como la misma.
-   Anticipación de 60 minutos evaluada al seleccionar y al enviar: un intervalo seleccionado justo a 60 minutos de su inicio no se puede enviar un instante después.
-   Durante una modificación, el cliente ocupa temporalmente el cupo del horario original y el del nuevo.
-   El cambio de correo no avisa al correo anterior.

## Anexo A. Propuestas `S-01` a `S-10` del catálogo de HU

Estas propuestas se citaban en el catálogo sin estar definidas. El PO delegó la decisión (R-19); se documentan aquí sin alterar el backlog.

| ID | Propuesta |
|---|---|
| S-01 | Recuperación de contraseña por enlace de un solo uso (ahora requerimiento formal, ver 4.1). |
| S-02 | Los servicios con reservas asociadas no se eliminan, se desactivan. |
| S-03 | Gestión de especialistas y sus ausencias. |
| S-04 | Colores de los indicadores de disponibilidad (con texto o ícono). |
| S-05 | La vista de disponibilidad se actualiza al menos cada 30 segundos y al intentar seleccionar. |
| S-06 | Agregar intervalos no reinicia el contador del bloqueo. |
| S-07 | Reasignación de especialista en citas confirmadas. |
| S-08 | Vencimiento de solicitudes no revisadas. |
| S-09 | El cliente ve el especialista asignado a su cita confirmada. |
| S-10 | El administrador recibe un aviso por cada nueva solicitud y cancelación. |

La referencia `§8` que citaba HU-013 no existía en la v1.0; se corrige a `§7`. La sección 8 de este documento ahora corresponde a los requerimientos no funcionales.

## 🆕 Anexo B. Formatos y mensajes (`[SUPUESTO]`, P-29)

El PO no definió estos valores. Se redactaron para que los resultados esperados de las pruebas sean concretos y se ajustan cuando el PO decida.

### B.1. Formatos

| Dato | Regla |
|---|---|
| Correo | Formato `usuario@dominio.ext`, hasta 254 caracteres, sin espacios; se guarda en minúsculas y sin espacios en los extremos. |
| Celular | 9 dígitos que empiezan con 9, con prefijo opcional `+51`; se aceptan espacios entre dígitos. |
| Contraseña | De 8 a 64 caracteres. |
| Nombre completo y nombre de beneficiario | De 2 a 100 caracteres: letras (incluidas tildes y ñ), espacios, apóstrofe y guion. |
| Comparación de nombres (`RN-20`) | Sin mayúsculas, sin tildes sobre vocales y sin espacios sobrantes; la ñ se distingue de la n. |

### B.2. Mensajes

| ID | Situación | Texto |
|---|---|---|
| M-01 | Credenciales inválidas | "Correo o contraseña incorrectos." |
| M-02 | Cuenta bloqueada por 5 intentos | "Demasiados intentos. Intenta nuevamente en 15 minutos." |
| M-03 | Sesión vencida | "Tu sesión venció por inactividad. Inicia sesión para continuar." |
| M-04 | Recuperación de contraseña | "Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña." |
| M-05 | Cupo ocupado | "El horario acaba de ocuparse" |
| M-06 | Anticipación vencida al enviar | "El horario ya no cumple la anticipación mínima de 60 minutos" |
| M-07 | Solicitud no revisada | "No fue revisada a tiempo" |
| M-08 | Cupos libres sin completar la duración mínima | "No alcanza la duración mínima" |
| M-09 | Selección menor que la duración mínima | "Debes reservar al menos {n} minutos para este servicio." |
| M-10 | Ningún especialista cubre el rango | "Ningún especialista puede atender este rango completo." |
| M-11 | Intervalo no consecutivo | "Solo puedes elegir intervalos consecutivos." |
| M-12 | Supera el tope de 2 horas | "Superas el máximo de 2 horas por servicio y día." |
| M-13 | Cruce del mismo beneficiario | "Esta persona ya tiene una cita en ese horario." |
| M-14 | Más de 5 pendientes | "Alcanzaste el máximo de 5 solicitudes pendientes." |
| M-15 | Fecha a más de 60 días | "Solo puedes reservar hasta 60 días por adelantado." |
| M-16 | Correo ya usado al cambiarlo | "Ese correo ya pertenece a otra cuenta." |
| M-17 | Contraseña actual incorrecta | "La contraseña actual no es correcta." |
| M-18 | Elección que deja inviable otra pendiente | "Esta elección deja sin especialista a otra solicitud pendiente. Se sugiere: {nombre}." |
