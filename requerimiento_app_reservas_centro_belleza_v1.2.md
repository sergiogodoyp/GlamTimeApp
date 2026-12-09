# Requerimiento funcional

## Aplicación de reservas para un centro de belleza y peluquería

**Versión:** 1.2\
**Fecha:** 9 de diciembre de 2026\
**Nombre:** GlamTime\
**Versión anterior:** 1.1 (9 de diciembre de 2026)

> **Cómo leer esta versión.** Los cambios respecto de la v1.1 se marcan con 🔄 (modificado) y 🆕 (nuevo). Los puntos que el Product Owner confirmó se indican como "confirmado por el PO". Cuando la respuesta no precisó un detalle, se redactó un `[SUPUESTO]` y se registró en la sección 10. Ningún supuesto debe tomarse como decisión cerrada.

------------------------------------------------------------------------

## 0. Control de cambios de la v1.2

| Ref. | Tema | Cambio aplicado | Secciones |
|---|---|---|---|
| R-21 | Garantía de especialista | La disponibilidad que ve el cliente debe garantizar un especialista que atienda todo el rango. | 4.3, 4.4, 7, RN-18 |
| R-22 | Anticipación de 60 min | Se evalúa al seleccionar y también al enviar. | 4.3, RN-04 |
| R-23 | Modificar una cita Confirmada | Se conserva la cita original hasta que el administrador apruebe el cambio. | 4.8, 5, RN-13 |
| R-24 | Contraseña y propiedad | No hay recuperación de contraseña para administradores ni transferencia de propiedad. El Owner asigna el rol de administrador a otras personas. | 2.1, 3.5, 4.1 |
| R-25 | Registro del establecimiento | La protección del registro queda fuera del primer entregable. | 10 |
| R-26 | Sesión inactiva | Se mantiene en 60 segundos; cuenta como actividad toda llamada a una API o servicio dentro del flujo del usuario. | 8 |
| R-27 | Beneficiario | Se identifica solo por su nombre. | RN-20 |
| R-28 | Fórmula de capacidad | Se consolida lo ya definido, sin reglas nuevas. | RN-07 |
| R-29 | "Requiere atención" | El administrador decide con las opciones de gestión de la cita; sin plazo. | 5, RN-17 |
| R-30 | Citas pasadas | El administrador las marca manualmente; sin cierre automático. | 3.1 |
| R-31 | Selección vencida | No se muestra ningún indicador visual; solo se permite enviar. | 4.5 |
| R-32 | Correo sin verificar | No puede seleccionar ni bloquear intervalos. | 4.1 |
| R-33 | Avisos al administrador | Cada nueva solicitud se notifica por correo y dentro de la app. | 3.1 |
| R-34 | Perfil y derechos ARCO | Quedan para después del MVP, sin prioridad. | 10 |
| R-35 | Una cuenta por correo | Un correo solo puede tener una cuenta. | 2.1, RN-19 |
| R-36 | No funcionales | Internet Explorer se mantiene (versión LTS); el percentil 95 de las peticiones debe responder en menos de 2 s. | 8 |

Además, el PO confirmó los supuestos P-01, P-02, P-05, P-06 y P-10 de la v1.1. P-07 queda superado por R-23.

------------------------------------------------------------------------

## 1. Objetivo del proyecto

Desarrollar una aplicación web que permita gestionar y reservar citas para un centro de belleza o peluquería.

El sistema debe facilitar la administración de las citas, la configuración de los horarios de atención, el control de la disponibilidad de los especialistas y la gestión de las reservas realizadas por los clientes. También debe permitir registrar el establecimiento y crear su cuenta principal de administración.

La aplicación debe ofrecer una experiencia sencilla e intuitiva, permitiendo que los usuarios se registren y realicen reservas en la menor cantidad de pasos posible.

## 2. Tipos de usuarios

El sistema debe contemplar dos tipos de usuarios:

### 2.1. Administrador

Puede ser la dueña del centro de belleza o alguno de los especialistas que trabajan en el establecimiento. Existen dos niveles:

-   **Owner:** cuenta creada automáticamente al registrar el establecimiento. Tiene los permisos principales de administración y es la única que gestiona a los demás administradores. 🔄 El sistema no ofrece recuperación de contraseña ni transferencia de propiedad para el Owner; el Owner sí puede asignar el rol de administrador a otras personas.
-   **Administrador invitado:** cuenta creada por invitación del Owner. `[SUPUESTO]` Tiene los mismos permisos operativos que el Owner, salvo la gestión de administradores.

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

🆕 Un mismo correo electrónico solo puede tener una cuenta, de cliente o de administrador. `[SUPUESTO]` La cuenta de un administrador no se vincula a un especialista.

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

## 3. Funcionalidades del administrador

### 3.1. Gestión de citas

El administrador debe poder:

-   Visualizar todas las citas registradas en el sistema.
-   Consultar el detalle de cada cita.
-   Aprobar o rechazar las solicitudes de reserva.
-   Elegir el especialista que atenderá cada cita al aprobarla, y cambiarlo después si es necesario. El cliente no elige especialista; se le notifica por correo cuando cambia.
-   Consultar el estado de cada cita.
-   Identificar los horarios reservados y la disponibilidad restante.
-   Marcar una cita confirmada como **Atendida** o **No asistió** una vez llegada su hora de inicio. 🔄 Siempre lo decide el administrador de forma manual; no hay cierre automático.
-   🆕 Recibir un aviso dentro de la app y por correo por cada nueva solicitud de reserva y de modificación.
-   🆕 Aprobar o rechazar las solicitudes de modificación de citas confirmadas.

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
-   El registro debe validar los datos ingresados, verificar el correo electrónico y recoger la aceptación de los términos y de la política de protección de datos personales, conforme a la normativa peruana (Ley N.º 29733). `[SUPUESTO]` La aceptación es obligatoria para registrarse y el cliente puede consultar servicios y horarios sin verificar su correo, pero 🔄 no puede seleccionar ni bloquear intervalos ni reservar hasta verificarlo.
-   El cliente debe poder iniciar sesión para acceder a las funcionalidades de la aplicación.
-   El cliente debe poder restablecer su contraseña mediante un enlace enviado a su correo. 🔄 La recuperación de contraseña no está disponible para administradores.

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
-   El cliente debe poder seleccionar más de un intervalo consecutivo. 🔄 Un rango solo se puede seleccionar si existe un especialista que pueda atenderlo completo (RN-18).
-   La duración reservada no puede ser menor que la duración mínima del servicio.
-   El tiempo máximo de reserva debe ser de 2 horas por especialidad en un mismo día, **por cuenta**. Se suman las citas Pendiente de aprobación, Confirmada y Atendida de esa cuenta para ese servicio y esa fecha.
-   Solo se pueden reservar horarios cuyo inicio sea **al menos 60 minutos posterior** a la hora actual. 🔄 La regla se evalúa **al seleccionar** y **al enviar** la solicitud.
-   El sistema debe mostrar visualmente los horarios reservados, bloqueados temporalmente o que ya no estén disponibles.

### 4.4. Visualización de disponibilidad

El sistema debe mostrar la disponibilidad de los horarios mediante indicadores visuales, como colores.

Todos los especialistas realizan los mismos servicios. Por tanto, la disponibilidad de cada horario debe calcularse considerando la cantidad total de especialistas disponibles **(activos, dentro de su horario y sin ausencia)** y las reservas que ocupan ese horario.

**Ejemplo:** si el centro de belleza cuenta con tres especialistas y los tres tienen citas reservadas de 10:00 a. m. a 11:00 a. m., ese horario debe mostrarse como no disponible para nuevas reservas.

Si solamente dos especialistas tienen citas en ese horario, debe quedar disponible un cupo para una nueva reserva.

🆕 **Garantía de especialista en todo el rango:** un horario o rango solo se muestra como disponible y se puede seleccionar si, considerando todas las reservas activas, los bloqueos vigentes y las solicitudes de modificación pendientes, existe una asignación de especialistas en la que cada reserva queda atendida completa por un único especialista. Contar cupos por intervalo no basta (ver ejemplo en la sección 7).

### 4.5. Bloqueo temporal de horarios durante una reserva

Cuando un cliente seleccione un horario disponible, el sistema debe bloquearlo temporalmente durante 10 minutos para evitar que otro cliente reserve el mismo cupo mientras completa el proceso.

Este comportamiento debe ser similar a la selección de asientos al comprar un boleto de bus o de cine: el espacio seleccionado queda temporalmente bloqueado mientras se completa la operación.

Si el cliente no finaliza la solicitud dentro de los 10 minutos, el bloqueo debe liberarse automáticamente y el cupo debe volver a estar disponible.

Al liberarse el bloqueo por vencimiento, el sistema avisa al cliente **por correo electrónico**. El cliente aún puede enviar la solicitud con ese bloqueo vencido **si el cupo sigue libre** y se cumplen las demás validaciones. 🔄 La selección permanece en pantalla y no se muestra ningún indicador visual adicional.

El bloqueo temporal no debe impedir que otros clientes reserven otros cupos disponibles en ese mismo horario, siempre que existan especialistas disponibles.

### 4.6. Consulta y seguimiento de reservas

El cliente debe poder:

-   Consultar el estado de sus citas.
-   Recibir **por correo y dentro de la app** una notificación cuando su solicitud sea confirmada o rechazada, cuando cambie su especialista, cuando la cita sea cancelada por el centro, cuando una cita quede marcada como "Requiere atención" y cuando venza su bloqueo temporal.
-   Recibir el motivo del rechazo, cuando corresponda. Por ejemplo, falta de disponibilidad de especialistas.
-   Consultar el historial de sus reservas y los estados correspondientes.

### 4.7. Cancelación de citas

-   El cliente debe poder cancelar una cita previamente reservada.
-   Al cancelar una cita, el cupo correspondiente debe volver a estar disponible para otros clientes, de acuerdo con las reglas de disponibilidad.

### 4.8. Modificación de citas

-   El cliente debe poder solicitar el cambio de fecha u horario de una cita hasta **2 horas antes de su hora de inicio**.
-   El nuevo horario debe estar disponible y cumplir todas las reglas de reserva, incluida la garantía de especialista en todo el rango.
-   🔄 **Cita Confirmada:** la cita original se **conserva**, con su horario y su especialista, hasta que el administrador apruebe la modificación. Mientras tanto la cita queda con el indicador "Modificación pendiente" y el nuevo horario queda retenido. Si el administrador rechaza la modificación o vence su plazo de revisión, la cita original sigue vigente.
-   🔄 **Cita Pendiente de aprobación:** `[SUPUESTO]` el cambio se aplica de inmediato y la solicitud sigue pendiente con el nuevo horario.
-   `[SUPUESTO]` Se modifican la fecha y el horario; para cambiar el servicio o el beneficiario se cancela la cita y se crea otra.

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

**Indicador "Requiere atención":** no es un estado. Es una marca que el sistema coloca sobre una cita activa cuando un cambio de configuración (horario, fecha bloqueada, ausencia o desactivación de un especialista) la deja sin poder atenderse. La cita conserva su estado hasta que el administrador la resuelva. Se notifica por correo. 🔄 El administrador decide cómo resolverla con las opciones de gestión de la cita (aprobar, rechazar, cancelar, reasignar o registrar asistencia); el indicador no bloquea ninguna acción ni tiene plazo.

🆕 **Indicador "Modificación pendiente":** tampoco es un estado. Marca una cita Confirmada cuyo cliente solicitó un cambio de horario que el administrador aún no resolvió.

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

### RN-04. Restricción de fechas y horarios pasados

El sistema no debe permitir reservas para fechas u horarios anteriores a la fecha y hora actual.

Además, solo se pueden reservar horarios cuyo inicio sea **al menos 60 minutos posterior** a la hora actual, siempre que exista disponibilidad. 🔄 La regla se evalúa al seleccionar y al enviar; si al enviar ya no se cumple, la solicitud se rechaza aunque el bloqueo siga vigente.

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

La cantidad de reservas activas y bloqueos temporales para un mismo intervalo no debe superar la cantidad de especialistas disponibles. 🔄 Además, debe existir una asignación factible de especialistas (RN-18).

🆕 **Fórmula de disponibilidad** (consolidación de reglas ya definidas, sin reglas nuevas): un especialista aporta capacidad a un intervalo si está activo, el intervalo cae dentro de su jornada y dentro del horario efectivo del centro (horario semanal, o el horario especial de la fecha, menos las fechas y horas que el administrador bloqueó) y no tiene una ausencia que lo cubra. `[SUPUESTO]` Un especialista no aporta capacidad fuera del horario del centro.

### RN-08. Respeto de horarios y fechas configurados

El sistema no debe permitir reservas fuera del horario de atención configurado ni en fechas u horas bloqueadas por el administrador.

### RN-09. Duración máxima de la reserva

Una reserva no puede superar las 2 horas por especialidad en un mismo día, **por cuenta**. El cálculo suma las citas en estado Pendiente de aprobación, Confirmada y Atendida de esa cuenta para ese servicio y esa fecha, más la selección actual. La selección debe realizarse utilizando intervalos de 30 minutos. `[SUPUESTO]` Las citas "No asistió" no suman al tope.

### RN-10. Duración mínima del servicio

Cada servicio tiene una duración mínima, en múltiplos de 30 minutos y no menor a 30 minutos. Una reserva no puede ser más corta que esa duración. 🔄 La duración mínima es configurable por servicio, en múltiplos de 30 minutos, entre 30 y 120 minutos (confirmado por el PO).

### RN-11. Plazo de revisión de solicitudes

Una solicitud solo puede enviarse con al menos 60 minutos de anticipación. El administrador dispone hasta 30 minutos antes de la hora de inicio para aprobarla. Si ese límite pasa y la solicitud sigue pendiente, el sistema la rechaza con el motivo "No fue revisada a tiempo" y libera el cupo.

### RN-12. Origen de las reservas

Solo el cliente puede crear reservas, desde la aplicación web. El administrador no registra citas telefónicas ni presenciales.

### RN-13. Modificación de citas

El cliente puede solicitar la modificación de una cita hasta 2 horas antes de su hora de inicio. El nuevo horario debe estar disponible y cumplir RN-04 a RN-09 y RN-18.

🔄 Si la cita está **Confirmada**, se conserva la original, con su especialista y su cupo, hasta que el administrador apruebe la modificación. Mientras tanto el nuevo horario ocupa cupo como una solicitud pendiente. Al aprobarse, el nuevo horario reemplaza al original (con el especialista que elija el administrador) y se libera el cupo original. Si el administrador la rechaza, o vence su plazo, la cita original sigue Confirmada y se libera el cupo del nuevo horario. `[SUPUESTO]` El plazo de revisión vence 30 minutos antes del nuevo inicio o al llegar la hora de inicio de la cita original, lo que ocurra primero (ver P-13).

Si la cita está **Pendiente de aprobación**, `[SUPUESTO]` el cambio se aplica de inmediato y la solicitud sigue pendiente.

### RN-14. Precedencia de la configuración

La configuración que indica el administrador prevalece. Una fecha con horario especial o bloqueo sustituye al horario semanal. Si una fecha tiene a la vez horario especial y bloqueo, rige el último cambio registrado, y el sistema advierte del conflicto al guardar (confirmado por el PO). Cada cambio que afecte reservas activas se notifica por correo a los clientes y marca las citas con "Requiere atención".

### RN-15. Datos personales y verificación

El registro debe validar el formato de los datos, verificar el correo y registrar el consentimiento del titular conforme a la Ley N.º 29733 (fecha, hora y versión del texto aceptado).

### RN-16. Roles de administración

El Owner se crea al registrar el establecimiento. Solo el Owner invita, activa y desactiva administradores. Una cuenta de administrador desactivada no puede iniciar sesión.

### RN-17. Indicador "Requiere atención"

Una cita activa queda con "Requiere atención" cuando un cambio de configuración impide atenderla. Se notifica por correo al administrador y al cliente afectado, y la cita sigue ocupando cupo mientras no se resuelva (confirmado por el PO). 🔄 No tiene plazo: el administrador decide cuándo y cómo resolverla con las opciones de gestión de la cita.

### RN-18. 🆕 Garantía de especialista en todo el rango

Un horario o rango solo puede mostrarse como disponible y seleccionarse si existe una asignación de especialistas en la que todas las reservas activas, los bloqueos vigentes y las solicitudes de modificación pendientes, más la nueva selección, quedan atendidos cada uno por un único especialista durante todo su rango. La validación se repite al enviar la solicitud.

### RN-19. 🆕 Una cuenta por correo

Un mismo correo electrónico solo puede tener una cuenta, ya sea de cliente o de administrador.

### RN-20. 🆕 Identidad del beneficiario

El beneficiario se identifica únicamente por su nombre (sin diferencias de mayúsculas, tildes ni espacios sobrantes). Dos personas con el mismo nombre se consideran la misma a efectos de RN-05 y RN-06. El nombre del titular escrito como tercero equivale a "Yo". `[SUPUESTO]` Limitación aceptada por el PO.

## 7. Ejemplo de disponibilidad de especialistas

El siguiente ejemplo ilustra cómo debe calcularse la disponibilidad de un horario:

| Especialista | Horario de 10:00 a. m. a 11:00 a. m. |
|---|---|
| Especialista 1 | Reservado |
| Especialista 2 | Reservado |
| Especialista 3 | Disponible |

**Resultado:** el horario todavía tiene un cupo disponible y puede recibir una nueva solicitud de reserva.

Cuando los tres especialistas tengan reservas que ocupen ese intervalo, el horario debe mostrarse como no disponible.

### 🆕 Ejemplo con jornadas distintas

| Especialista | Jornada | Cita confirmada |
|---|---|---|
| Ana | 09:00 a 13:00 | — |
| Rosa | 13:00 a 18:00 | — |
| Lucía | 09:00 a 18:00 | 12:00 a 14:00 |

Cada intervalo, visto por separado, todavía tiene un cupo libre (Ana a las 12:00 y Rosa a las 13:00). Sin embargo, una reserva de 12:00 a 14:00 **no puede seleccionarse**: ningún especialista puede atenderla completa. Por eso la disponibilidad no se calcula solo contando cupos por intervalo (RN-18).

## 8. Requerimientos no funcionales

| ID | Requerimiento | Valor indicado por el PO |
|---|---|---|
| RNF-01 | Concurrencia | 5 usuarios simultáneos. |
| RNF-02 | Navegadores soportados | 🔄 Chrome, Edge, Safari e Internet Explorer en su versión LTS. (ver P-09) |
| RNF-03 | Tiempo de respuesta de las APIs | 🔄 El percentil 95 de las peticiones responde en menos de 2 segundos. |
| RNF-04 | Sesión inactiva | 🔄 60 segundos. Cuenta como actividad toda llamada a una API o servicio que el usuario hace dentro de su flujo. `[SUPUESTO]` Incluye el refresco automático de disponibilidad mientras el usuario permanece en el flujo de reserva (ver P-12). |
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

## 10. Pendientes de definición

### 10.1. Confirmados por el PO

| ID | Tema | Estado |
|---|---|---|
| P-01 | Cruce entre beneficiarios con tope de 2 h por cuenta | Confirmado |
| P-02 | Duración mínima configurable por servicio (múltiplo de 30, entre 30 y 120) | Confirmado |
| P-05 | "Requiere atención" sigue ocupando cupo; sin plazo | Confirmado |
| P-06 | "No asistió" lo marca el administrador, sin cierre automático | Confirmado |
| P-10 | Precedencia: rige el último cambio registrado | Confirmado |
| P-07 | Modificación de cita Confirmada | Superado por R-23: se conserva la original |

### 10.2. Abiertos

Se redactó un supuesto y no debe asumirse como decisión cerrada.

| ID | Pendiente | Supuesto aplicado |
|---|---|---|
| P-03 | ¿Un solo centro o varios? ¿Cuánto dura una invitación? | Un solo centro; invitación válida 48 h. |
| P-04 | ¿"Hasta 30 min antes" es el límite exacto de aprobación? | Sí. |
| P-08 | Unicidad del celular y texto legal. | El celular no es único. |
| P-09 | "Internet Explorer en su versión LTS": IE no tiene una versión con ese nombre; ¿se refiere a IE11 en Windows LTSC o al modo Internet Explorer de Edge? Las ventanas de medición de RNF-01, 03 y 05 no están definidas. | Se registra el valor tal como se indicó. |
| P-11 | "Asignar el rol de administrador a otro usuario": ¿solo invitando a un correo sin cuenta, o también a un cliente existente? Con "un correo, una cuenta", convertirlo le quitaría el rol de cliente. | Solo por invitación a un correo sin cuenta. |
| P-12 | ¿El refresco automático de disponibilidad cuenta como actividad? | Sí, mientras el usuario permanece en el flujo de reserva. |
| P-13 | Plazo de revisión de una modificación. | 30 min antes del nuevo inicio o al llegar la hora de inicio de la cita original, lo que ocurra primero. |
| P-14 | ¿Una cita Pendiente que se modifica se actualiza de inmediato? | Sí, sigue pendiente con el nuevo horario. |
| P-15 | ¿La cuenta de un administrador se vincula a un especialista? | No. |

### 10.3. Fuera del alcance del primer entregable

| Tema | Riesgo conocido |
|---|---|
| Protección del registro del establecimiento (R-25) | Quien acceda primero al sistema recién desplegado puede registrarse como Owner. |
| Edición de perfil, derechos ARCO y consentimiento del beneficiario (R-34) | Pendiente de cumplimiento de la Ley N.º 29733 para esos casos. |
| Recuperación de contraseña de administradores y transferencia de propiedad (R-24) | Si el Owner pierde su contraseña, no existe forma de recuperar su acceso. |

### 10.4. Riesgos aceptados por el PO

-   Sesión de 60 segundos: un cliente que tarda más de 60 segundos sin llamar a un servicio dentro de su flujo pierde su sesión y su bloqueo.
-   Identidad del beneficiario solo por nombre: dos personas con el mismo nombre se tratan como la misma.
-   Anticipación de 60 minutos evaluada al seleccionar y al enviar: un intervalo seleccionado justo a 60 minutos de su inicio no se puede enviar un instante después.
-   Durante una modificación, el cliente ocupa temporalmente el cupo del horario original y el del nuevo.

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
