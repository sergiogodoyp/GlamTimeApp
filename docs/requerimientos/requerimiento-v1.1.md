# Requerimiento funcional

## Aplicación de reservas para un centro de belleza y peluquería

**Versión:** 1.1\
**Fecha:** 9 de diciembre de 2026\
**Nombre:** GlamTime\
**Versión anterior:** 1.0 (8 de diciembre de 2026)

> **Cómo leer esta versión.** Los cambios respecto de la v1.0 se marcan con ✏️ (modificado) y 🆕 (nuevo). Cuando la respuesta del Product Owner dejó un punto sin precisar, se redactó un `[SUPUESTO]` y se registró en la sección 10 para que se confirme. Ningún supuesto debe tomarse como decisión cerrada.

------------------------------------------------------------------------

## 0. 🆕 Control de cambios

| Ref. | Tema | Cambio aplicado | Secciones |
|---|---|---|---|
| R-01 | Regla de 2 horas | Se aplica por **cuenta** y suma las citas Pendiente, Confirmada y Atendida del mismo servicio y día. | 4.3, RN-09 |
| R-02 | Duración del servicio | Cada servicio tiene una **duración mínima** (no menor a 30 min). | 3.4, 4.3, RN-10 |
| R-03 | Administradores | Se registra el establecimiento y se crea una cuenta **Owner**. El Owner invita, activa y desactiva administradores. | 2.1, 3.5, RN-16 |
| R-04 | Reservas presenciales | No existen. Solo el cliente reserva, por la app web. | 2.1, RN-12 |
| R-05 | Plazo de aprobación | Anticipación mínima de 1 h para solicitar. El administrador aprueba hasta 30 min antes del inicio; después, el sistema rechaza. | 4.3, RN-03, RN-11 |
| R-06 | Contraseña | Recuperación de contraseña del cliente entra al MVP. | 4.1 |
| R-07 | Dependencias | Se reordena la entrega para que ninguna historia dependa de una posterior (ver catálogo de HU). | Catálogo de HU |
| R-08 | Bloqueo vencido | Se permite enviar con el bloqueo vencido si el cupo sigue libre. | 4.5, RN-02 |
| R-09 | Anticipación | El cliente solo reserva horarios que inicien al menos 60 min después de la hora actual. | 4.3, RN-04 |
| R-10 | "Requiere atención" | Es un **indicador** (no un estado). Se notifica por correo. | 5, RN-17 |
| R-11 | Reasignación | El administrador elige el especialista y se notifica al cliente por correo. | 3.1, 4.6 |
| R-12 | Inasistencia | Nuevo estado **No asistió**. | 5 |
| R-13 | Horarios | Horario partido, cierre a las 24:00, bloqueos parciales y horarios por especialista. | 3.2, 3.3 |
| R-14 | Precedencia | Prevalece lo que indica el administrador, con aviso por correo. | RN-14 |
| R-15 | Aviso de expiración | El aviso de que venció el bloqueo se envía por correo. | 4.5, 4.6 |
| R-16 | Cruce de horarios | Se permite el cruce entre beneficiarios distintos de una misma cuenta. | RN-05, RN-06 |
| R-17 | Datos y acuerdo | Validación de datos, verificación de correo y consentimiento según la ley peruana. | 4.1, RN-15 |
| R-18 | Modificar cita | Se puede modificar hasta 2 h antes del inicio, validando disponibilidad. | 4.8, RN-13 |
| R-19 | Referencias | Se corrige la referencia a `§8` y se documentan las propuestas `S-01` a `S-10`. | Anexo A |
| R-20 | No funcionales | Concurrencia, navegadores, rendimiento, sesión inactiva y tasa de error. | 8 |

------------------------------------------------------------------------

## 1. Objetivo del proyecto

Desarrollar una aplicación web que permita gestionar y reservar citas para un centro de belleza o peluquería.

El sistema debe facilitar la administración de las citas, la configuración de los horarios de atención, el control de la disponibilidad de los especialistas y la gestión de las reservas realizadas por los clientes. ✏️ También debe permitir registrar el establecimiento y crear su cuenta principal de administración.

La aplicación debe ofrecer una experiencia sencilla e intuitiva, permitiendo que los usuarios se registren y realicen reservas en la menor cantidad de pasos posible.

## 2. Tipos de usuarios

El sistema debe contemplar dos tipos de usuarios:

### 2.1. Administrador

Puede ser la dueña del centro de belleza o alguno de los especialistas que trabajan en el establecimiento. ✏️ Existen dos niveles:

-   🆕 **Owner:** cuenta creada automáticamente al registrar el establecimiento. Tiene los permisos principales de administración y es la única que gestiona a los demás administradores.
-   🆕 **Administrador invitado:** cuenta creada por invitación del Owner. `[SUPUESTO]` Tiene los mismos permisos operativos que el Owner, salvo la gestión de administradores.

Sus responsabilidades y permisos incluyen:

-   Visualizar y gestionar las citas.
-   Aprobar o rechazar las solicitudes de reserva.
-   ✏️ Marcar las citas como atendidas o como "No asistió".
-   Configurar los horarios y las fechas de atención.
-   Bloquear fechas u horas en las que no se brindará atención.
-   Crear y editar las especialidades o servicios ofrecidos por el establecimiento.
-   Registrar a los especialistas, sus horarios y sus ausencias.
-   🆕 (Owner) Invitar a otros administradores por correo electrónico, activarlos, desactivarlos y gestionar sus accesos.

🆕 El administrador **no** registra citas telefónicas o presenciales: todas las reservas las realiza el cliente desde la aplicación web.

### 2.2. Cliente

Es la persona que recibirá el servicio en el centro de belleza. También puede ser una persona que realiza una reserva en nombre de un familiar o amigo.

Sus funcionalidades incluyen:

-   Registrarse e iniciar sesión.
-   🆕 Recuperar su contraseña.
-   Consultar los servicios disponibles.
-   Consultar fechas y horarios disponibles.
-   Realizar solicitudes de reserva.
-   Consultar el estado y el historial de sus reservas.
-   Cancelar una cita.
-   🆕 Modificar una cita.

## 3. Funcionalidades del administrador

### 3.1. Gestión de citas

El administrador debe poder:

-   Visualizar todas las citas registradas en el sistema.
-   Consultar el detalle de cada cita.
-   Aprobar o rechazar las solicitudes de reserva.
-   ✏️ Elegir el especialista que atenderá cada cita al aprobarla, y cambiarlo después si es necesario. El cliente no elige especialista; se le notifica por correo cuando cambia.
-   Consultar el estado de cada cita.
-   Identificar los horarios reservados y la disponibilidad restante.
-   🆕 Marcar una cita confirmada como **Atendida** o **No asistió** una vez llegada su hora de inicio.

### 3.2. Configuración de horarios de atención

El administrador debe poder:

-   Configurar y modificar las horas de atención del establecimiento.
-   Definir horarios diferentes según el día de la semana.
-   ✏️ Definir **horario partido** en un mismo día (por ejemplo, 09:00–13:00 y 15:00–19:00).
-   ✏️ Definir un cierre a las **24:00**.
-   Modificar los horarios para fechas especiales o feriados. Por ejemplo, establecer una jornada de atención más corta que la habitual.
-   🆕 Definir el horario de cada especialista de forma independiente (por ejemplo, jornada parcial).

### 3.3. Gestión de fechas de atención

El administrador debe poder:

-   Configurar los días en los que el establecimiento brindará atención.
-   Bloquear fechas específicas en las que no se podrá trabajar por algún motivo.
-   ✏️ Bloquear **parte de un día** (un rango de horas de una fecha).
-   Evitar que los clientes realicen reservas en fechas u horas bloqueadas.

### 3.4. Gestión de especialidades o servicios

El administrador debe poder:

-   Crear nuevas especialidades o servicios que ofrece el centro de belleza.
-   Editar las especialidades o servicios existentes.
-   ✏️ Definir la **duración mínima** de cada servicio, que no puede ser menor a 30 minutos.
-   Mantener actualizada la lista de opciones que los clientes pueden seleccionar al realizar una reserva.

### 3.5. 🆕 Registro del establecimiento y gestión de administradores

-   El sistema debe permitir registrar un establecimiento y crear automáticamente la cuenta de Administrador (Owner).
-   El Owner debe poder invitar a otros administradores mediante correo electrónico.
-   El Owner debe poder activar o desactivar cuentas de administradores y gestionar sus accesos.

## 4. Funcionalidades del cliente

### 4.1. Registro e inicio de sesión

-   El sistema debe permitir que el cliente se registre de manera sencilla y en la menor cantidad de pasos posible.
-   ✏️ El registro debe validar los datos ingresados, verificar el correo electrónico y recoger la aceptación de los términos y de la política de protección de datos personales, conforme a la normativa peruana (Ley N.º 29733). `[SUPUESTO]` La aceptación es obligatoria para registrarse y el cliente puede consultar servicios sin verificar su correo, pero no puede reservar hasta verificarlo.
-   El cliente debe poder iniciar sesión para acceder a las funcionalidades de la aplicación.
-   🆕 El cliente debe poder restablecer su contraseña mediante un enlace enviado a su correo.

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
-   El cliente debe poder seleccionar más de un intervalo consecutivo.
-   ✏️ La duración reservada no puede ser menor que la duración mínima del servicio.
-   ✏️ El tiempo máximo de reserva debe ser de 2 horas por especialidad en un mismo día, **por cuenta**. Se suman las citas Pendiente de aprobación, Confirmada y Atendida de esa cuenta para ese servicio y esa fecha.
-   ✏️ Solo se pueden reservar horarios cuyo inicio sea **al menos 60 minutos posterior** a la hora actual.
-   El sistema debe mostrar visualmente los horarios reservados, bloqueados temporalmente o que ya no estén disponibles.

### 4.4. Visualización de disponibilidad

El sistema debe mostrar la disponibilidad de los horarios mediante indicadores visuales, como colores.

Todos los especialistas realizan los mismos servicios. Por tanto, la disponibilidad de cada horario debe calcularse considerando la cantidad total de especialistas disponibles **(activos, dentro de su horario y sin ausencia)** y las reservas que ocupan ese horario.

**Ejemplo:** si el centro de belleza cuenta con tres especialistas y los tres tienen citas reservadas de 10:00 a. m. a 11:00 a. m., ese horario debe mostrarse como no disponible para nuevas reservas.

Si solamente dos especialistas tienen citas en ese horario, debe quedar disponible un cupo para una nueva reserva.

### 4.5. Bloqueo temporal de horarios durante una reserva

Cuando un cliente seleccione un horario disponible, el sistema debe bloquearlo temporalmente durante 10 minutos para evitar que otro cliente reserve el mismo cupo mientras completa el proceso.

Este comportamiento debe ser similar a la selección de asientos al comprar un boleto de bus o de cine: el espacio seleccionado queda temporalmente bloqueado mientras se completa la operación.

Si el cliente no finaliza la solicitud dentro de los 10 minutos, el bloqueo debe liberarse automáticamente y el cupo debe volver a estar disponible.

✏️ Al liberarse el bloqueo por vencimiento, el sistema avisa al cliente **por correo electrónico**. El cliente aún puede enviar la solicitud con ese bloqueo vencido **si el cupo sigue libre** y se cumplen las demás validaciones.

El bloqueo temporal no debe impedir que otros clientes reserven otros cupos disponibles en ese mismo horario, siempre que existan especialistas disponibles.

### 4.6. Consulta y seguimiento de reservas

El cliente debe poder:

-   Consultar el estado de sus citas.
-   ✏️ Recibir **por correo y dentro de la app** una notificación cuando su solicitud sea confirmada o rechazada, cuando cambie su especialista, cuando la cita sea cancelada por el centro, cuando una cita quede marcada como "Requiere atención" y cuando venza su bloqueo temporal.
-   Recibir el motivo del rechazo, cuando corresponda. Por ejemplo, falta de disponibilidad de especialistas.
-   Consultar el historial de sus reservas y los estados correspondientes.

### 4.7. Cancelación de citas

-   El cliente debe poder cancelar una cita previamente reservada.
-   Al cancelar una cita, el cupo correspondiente debe volver a estar disponible para otros clientes, de acuerdo con las reglas de disponibilidad.

### 4.8. 🆕 Modificación de citas

-   El cliente debe poder modificar una cita hasta **2 horas antes de su hora de inicio**.
-   La modificación solo se acepta si el nuevo horario está disponible y cumple todas las reglas de reserva.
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
| 🆕 No asistió | El cliente no se presentó a su cita confirmada. |

La solicitud debe registrarse inicialmente con el estado **Pendiente de aprobación**. Cuando el administrador la apruebe, el estado debe cambiar a **Confirmada**. Si la rechaza, debe cambiar a **Rechazada** y registrar el motivo correspondiente.

🆕 **Indicador "Requiere atención":** no es un estado. Es una marca que el sistema coloca sobre una cita activa cuando un cambio de configuración (horario, fecha bloqueada, ausencia o desactivación de un especialista) la deja sin poder atenderse. La cita conserva su estado hasta que el administrador la resuelva. Se notifica por correo.

## 6. Reglas de negocio

### RN-01. Disponibilidad de especialistas

Todos los especialistas del centro de belleza pueden realizar las mismas especialidades o servicios. El sistema debe considerar la cantidad de especialistas disponibles para determinar cuántas reservas pueden aceptarse en un mismo horario.

### RN-02. Bloqueo temporal de horarios

Cuando un cliente seleccione un horario disponible, el sistema debe bloquear temporalmente el cupo durante 10 minutos.

Si el cliente no completa la solicitud dentro de ese tiempo, el bloqueo debe liberarse automáticamente.

El bloqueo debe aplicarse únicamente al cupo seleccionado y no debe impedir que otros clientes utilicen los demás cupos disponibles del mismo horario.

✏️ Con el bloqueo vencido, el cliente puede enviar la solicitud si el cupo sigue libre; el sistema lo vuelve a tomar de forma atómica al enviar.

### RN-03. Aprobación de reservas

Toda solicitud de reserva debe registrarse inicialmente con el estado **Pendiente de aprobación**.

El administrador debe revisar la disponibilidad y aprobar o rechazar la solicitud:

-   Si la aprueba, el estado cambia a **Confirmada**.
-   Si la rechaza, el estado cambia a **Rechazada** y se debe registrar el motivo.
-   ✏️ El administrador puede aprobar **hasta 30 minutos antes de la hora de inicio**. Pasado ese límite sin respuesta, el sistema la considera rechazada.

### RN-04. Restricción de fechas y horarios pasados

El sistema no debe permitir reservas para fechas u horarios anteriores a la fecha y hora actual.

✏️ Además, solo se pueden reservar horarios cuyo inicio sea **al menos 60 minutos posterior** a la hora actual, siempre que exista disponibilidad.

**Ejemplo:** si el cliente ingresa a la aplicación a las 10:00 a. m., puede reservar para las 11:00 a. m. (inicio exacto a 60 minutos), siempre que ese horario esté disponible. No puede reservar para las 10:30 a. m.

### RN-05. Restricción de reservas duplicadas

✏️ Una misma persona (beneficiario) no puede tener dos reservas activas que coincidan en el mismo horario. Una cuenta sí puede tener reservas simultáneas para beneficiarios distintos. `[SUPUESTO]` (ver P-01)

### RN-06. Restricción de cruce de horarios

✏️ Una misma persona (beneficiario) no puede tener reservas cuyos rangos horarios se superpongan, incluso si corresponden a diferentes especialidades o servicios. Se permite el cruce entre beneficiarios distintos de una misma cuenta. `[SUPUESTO]` (ver P-01)

### RN-07. Control de disponibilidad

Para calcular la disponibilidad, el sistema debe considerar:

-   La cantidad de especialistas que pueden atender.
-   Las reservas pendientes de aprobación.
-   Las reservas confirmadas.
-   Los bloqueos temporales vigentes.
-   Los horarios y las fechas configurados por el administrador.
-   🆕 El horario individual y las ausencias de cada especialista.

La cantidad de reservas activas y bloqueos temporales para un mismo intervalo no debe superar la cantidad de especialistas disponibles.

### RN-08. Respeto de horarios y fechas configurados

El sistema no debe permitir reservas fuera del horario de atención configurado ni en fechas u horas bloqueadas por el administrador.

### RN-09. Duración máxima de la reserva

✏️ Una reserva no puede superar las 2 horas por especialidad en un mismo día, **por cuenta**. El cálculo suma las citas en estado Pendiente de aprobación, Confirmada y Atendida de esa cuenta para ese servicio y esa fecha, más la selección actual. La selección debe realizarse utilizando intervalos de 30 minutos. `[SUPUESTO]` Las citas "No asistió" no suman al tope.

### RN-10. 🆕 Duración mínima del servicio

Cada servicio tiene una duración mínima, en múltiplos de 30 minutos y no menor a 30 minutos. Una reserva no puede ser más corta que esa duración. `[SUPUESTO]` La duración mínima de un servicio no puede superar las 2 horas (ver P-02).

### RN-11. 🆕 Plazo de revisión de solicitudes

Una solicitud solo puede enviarse con al menos 60 minutos de anticipación. El administrador dispone hasta 30 minutos antes de la hora de inicio para aprobarla. Si ese límite pasa y la solicitud sigue pendiente, el sistema la rechaza con el motivo "No fue revisada a tiempo" y libera el cupo.

### RN-12. 🆕 Origen de las reservas

Solo el cliente puede crear reservas, desde la aplicación web. El administrador no registra citas telefónicas ni presenciales.

### RN-13. 🆕 Modificación de citas

El cliente puede modificar una cita hasta 2 horas antes de su hora de inicio. El nuevo horario debe estar disponible y cumplir RN-04 a RN-09. `[SUPUESTO]` Si se modifica una cita Confirmada, vuelve a **Pendiente de aprobación** y pierde el especialista asignado (ver P-07).

### RN-14. 🆕 Precedencia de la configuración

La configuración que indica el administrador prevalece. Una fecha con horario especial o bloqueo sustituye al horario semanal. `[SUPUESTO]` Si una fecha tiene a la vez horario especial y bloqueo, rige el último cambio registrado, y el sistema advierte del conflicto al guardar (ver P-10). Cada cambio que afecte reservas activas se notifica por correo a los clientes y marca las citas con "Requiere atención".

### RN-15. 🆕 Datos personales y verificación

El registro debe validar el formato de los datos, verificar el correo y registrar el consentimiento del titular conforme a la Ley N.º 29733 (fecha, hora y versión del texto aceptado).

### RN-16. 🆕 Roles de administración

El Owner se crea al registrar el establecimiento. Solo el Owner invita, activa y desactiva administradores. Una cuenta de administrador desactivada no puede iniciar sesión.

### RN-17. 🆕 Indicador "Requiere atención"

Una cita activa queda con "Requiere atención" cuando un cambio de configuración impide atenderla. Se notifica por correo al administrador y al cliente afectado `[SUPUESTO]`. La cita sigue ocupando cupo mientras no se resuelva `[SUPUESTO]` (ver P-05).

## 7. Ejemplo de disponibilidad de especialistas

El siguiente ejemplo ilustra cómo debe calcularse la disponibilidad de un horario:

| Especialista | Horario de 10:00 a. m. a 11:00 a. m. |
|---|---|
| Especialista 1 | Reservado |
| Especialista 2 | Reservado |
| Especialista 3 | Disponible |

**Resultado:** el horario todavía tiene un cupo disponible y puede recibir una nueva solicitud de reserva.

Cuando los tres especialistas tengan reservas que ocupen ese intervalo, el horario debe mostrarse como no disponible.

## 8. 🆕 Requerimientos no funcionales

| ID | Requerimiento | Valor indicado por el PO |
|---|---|---|
| RNF-01 | Concurrencia | 5 usuarios simultáneos. |
| RNF-02 | Navegadores soportados | Chrome, Edge, Internet Explorer y Safari. (ver P-09) |
| RNF-03 | Tiempo de respuesta de las APIs | Menor a 2 segundos. |
| RNF-04 | Sesión inactiva | 60 segundos. (ver P-09) |
| RNF-05 | Tasa de error | Menor a 5 %. |
| RNF-06 | Reintentos de correo | `[SUPUESTO]` 3 reintentos antes de registrar el envío como fallido. |

## 9. Decisiones de negocio vigentes

| ID | Tema | Decisión |
|---|---|---|
| D-01 | Asignación del especialista | El administrador lo selecciona al aprobar la reserva. |
| D-02 | Cruce de horarios | ✏️ Se valida **por beneficiario**; una cuenta puede reservar a la vez para personas distintas. `[SUPUESTO]` |
| D-03 | Cancelación del cliente | Sin anticipación mínima: puede cancelar antes de la hora de inicio. |
| D-04 | Notificaciones | Dentro de la app y por correo. |

## 10. 🆕 Pendientes de definición

Los puntos siguientes no están acordados. Se redactó un supuesto y no debe asumirse como decisión cerrada.

| ID | Pendiente | Supuesto aplicado |
|---|---|---|
| P-01 | Cruce entre beneficiarios (R-16). La respuesta fue ambigua. Además, el tope de 2 h por cuenta (R-01) limita a una familia a 2 h por servicio y día entre todos sus beneficiarios. | Se permite el cruce entre beneficiarios; el tope sigue por cuenta. |
| P-02 | Duración del servicio (R-02): ¿es un valor configurable por servicio o un mínimo global de 30 min? | Configurable por servicio, múltiplo de 30 min, entre 30 y 120. |
| P-03 | Establecimiento (R-03): ¿un solo centro o varios? ¿Cómo recupera su contraseña un administrador? ¿Cuánto dura una invitación? | Un solo centro. Invitación válida 48 h. Recuperación de administradores sin definir. |
| P-04 | Plazo de aprobación (R-05): ¿"hasta 30 min antes" es el límite exacto? | Sí. |
| P-05 | "Requiere atención" (R-10): plazo para resolverla, efecto sobre la capacidad y destinatarios del correo. | Sin plazo; sigue ocupando cupo; correo a administrador y cliente. |
| P-06 | Inasistencia (R-12): quién la marca, cuándo, y si hay cierre automático. | El administrador, desde la hora de inicio, sin cierre automático. |
| P-07 | Modificación (R-18): estado tras modificar una cita Confirmada. | Vuelve a Pendiente de aprobación. |
| P-08 | Datos (R-17): unicidad del celular y texto legal. | El celular no es único. |
| P-09 | No funcionales (R-20): Internet Explorer 11 dejó de tener soporte de Microsoft en junio de 2022. La sesión de 60 segundos choca con el bloqueo de 10 minutos. | Se registran los valores tal como se indicaron. |
| P-10 | Precedencia (R-14): bloqueo frente a horario especial en una misma fecha. | Rige el último cambio registrado. |

## Anexo A. 🆕 Propuestas `S-01` a `S-10` del catálogo de HU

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
