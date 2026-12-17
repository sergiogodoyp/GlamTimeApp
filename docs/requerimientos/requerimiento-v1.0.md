# Requerimiento funcional

## Aplicación de reservas para un centro de belleza y peluquería

**Versión:** 1.0\
**Fecha:** 8 de diciembre de 2026
**Nombre:** GlamTime

------------------------------------------------------------------------

## 1. Objetivo del proyecto

Desarrollar una aplicación web que permita gestionar y reservar
citas para un centro de belleza o peluquería.

El sistema debe facilitar la administración de las citas, la
configuración de los horarios de atención, el control de la
disponibilidad de los especialistas y la gestión de las reservas
realizadas por los clientes.

La aplicación debe ofrecer una experiencia sencilla e intuitiva,
permitiendo que los usuarios se registren y realicen reservas en la
menor cantidad de pasos posible.

## 2. Tipos de usuarios

El sistema debe contemplar dos tipos de usuarios:

### 2.1. Administrador

Puede ser la dueña del centro de belleza o alguno de los especialistas
que trabajan en el establecimiento.

Sus responsabilidades y permisos incluyen:

-   Visualizar y gestionar las citas.
-   Aprobar o rechazar las solicitudes de reserva.
-   Configurar los horarios y las fechas de atención.
-   Bloquear fechas en las que no se brindará atención.
-   Crear y editar las especialidades o servicios ofrecidos por el
    establecimiento.

### 2.2. Cliente

Es la persona que recibirá el servicio en el centro de belleza. También
puede ser una persona que realiza una reserva en nombre de un familiar o
amigo.

Sus funcionalidades incluyen:

-   Registrarse e iniciar sesión.
-   Consultar los servicios disponibles.
-   Consultar fechas y horarios disponibles.
-   Realizar solicitudes de reserva.
-   Consultar el estado y el historial de sus reservas.
-   Cancelar una cita.

## 3. Funcionalidades del administrador

### 3.1. Gestión de citas

El administrador debe poder:

-   Visualizar todas las citas registradas en el sistema.
-   Consultar el detalle de cada cita.
-   Aprobar o rechazar las solicitudes de reserva.
-   Consultar el estado de cada cita.
-   Identificar los horarios reservados y la disponibilidad restante.

### 3.2. Configuración de horarios de atención

El administrador debe poder:

-   Configurar y modificar las horas de atención del establecimiento.
-   Definir horarios diferentes según el día de la semana.
-   Modificar los horarios para fechas especiales o feriados. Por
    ejemplo, establecer una jornada de atención más corta que la
    habitual.

### 3.3. Gestión de fechas de atención

El administrador debe poder:

-   Configurar los días en los que el establecimiento brindará atención.
-   Bloquear fechas específicas en las que no se podrá trabajar por
    algún motivo.
-   Evitar que los clientes realicen reservas en fechas bloqueadas.

### 3.4. Gestión de especialidades o servicios

El administrador debe poder:

-   Crear nuevas especialidades o servicios que ofrece el centro de
    belleza.
-   Editar las especialidades o servicios existentes.
-   Mantener actualizada la lista de opciones que los clientes pueden
    seleccionar al realizar una reserva.

## 4. Funcionalidades del cliente

### 4.1. Registro e inicio de sesión

-   El sistema debe permitir que el cliente se registre de manera
    sencilla y en la menor cantidad de pasos posible.
-   El cliente debe poder iniciar sesión para acceder a las
    funcionalidades de la aplicación.

### 4.2. Consulta de servicios y disponibilidad

-   El cliente debe poder consultar las especialidades o servicios
    disponibles.
-   Después de seleccionar un servicio, debe poder consultar las fechas
    y los horarios disponibles.
-   Los horarios mostrados deben respetar la configuración realizada por
    el administrador.
-   La disponibilidad debe reflejar la cantidad de especialistas que
    pueden atender en cada horario.

### 4.3. Reserva de citas

El cliente debe poder realizar una reserva mediante el siguiente flujo:

1.  Seleccionar la especialidad o servicio que desea recibir.
2.  Seleccionar la fecha de la cita.
3.  Visualizar los horarios disponibles para la fecha seleccionada.
4.  Seleccionar uno o varios intervalos de tiempo, según la duración que
    necesite la reserva.
5.  Enviar la solicitud de reserva para su revisión y aprobación por
    parte del administrador.

**Reglas para la selección de horarios:**

-   Los horarios deben mostrarse en intervalos de 30 minutos.
-   El cliente debe poder seleccionar más de un intervalo consecutivo.
-   El tiempo máximo de reserva debe ser de 2 horas por especialidad en
    un mismo día.
-   El sistema debe mostrar visualmente los horarios reservados,
    bloqueados temporalmente o que ya no estén disponibles.

### 4.4. Visualización de disponibilidad

El sistema debe mostrar la disponibilidad de los horarios mediante
indicadores visuales, como colores.

Todos los especialistas realizan los mismos servicios. Por tanto, la
disponibilidad de cada horario debe calcularse considerando la cantidad
total de especialistas disponibles y las reservas que ocupan ese
horario.

**Ejemplo:** si el centro de belleza cuenta con tres especialistas y los
tres tienen citas reservadas de 10:00 a. m. a 11:00 a. m., ese horario
debe mostrarse como no disponible para nuevas reservas.

Si solamente dos especialistas tienen citas en ese horario, debe quedar
disponible un cupo para una nueva reserva.

### 4.5. Bloqueo temporal de horarios durante una reserva

Cuando un cliente seleccione un horario disponible, el sistema debe
bloquearlo temporalmente durante 10 minutos para evitar que otro cliente
reserve el mismo cupo mientras completa el proceso.

Este comportamiento debe ser similar a la selección de asientos al
comprar un boleto de bus o de cine: el espacio seleccionado queda
temporalmente bloqueado mientras se completa la operación.

Si el cliente no finaliza la solicitud dentro de los 10 minutos, el
bloqueo debe liberarse automáticamente y el cupo debe volver a estar
disponible.

El bloqueo temporal no debe impedir que otros clientes reserven otros
cupos disponibles en ese mismo horario, siempre que existan
especialistas disponibles.

### 4.6. Consulta y seguimiento de reservas

El cliente debe poder:

-   Consultar el estado de sus citas.
-   Recibir una notificación cuando su solicitud sea confirmada o
    rechazada.
-   Recibir el motivo del rechazo, cuando corresponda. Por ejemplo,
    falta de disponibilidad de especialistas.
-   Consultar el historial de sus reservas y los estados
    correspondientes.

### 4.7. Cancelación de citas

-   El cliente debe poder cancelar una cita previamente reservada.
-   Al cancelar una cita, el cupo correspondiente debe volver a estar
    disponible para otros clientes, de acuerdo con las reglas de
    disponibilidad.

## 5. Estados de las citas

Se proponen los siguientes estados para identificar la situación de cada
reserva:

  -----------------------------------------------------------------------
  Estado                              Descripción
  ----------------------------------- -----------------------------------
  Pendiente de aprobación             El cliente envió la solicitud y
                                      está esperando que el administrador
                                      la revise.

  Confirmada                          El administrador aprobó la
                                      solicitud de reserva.

  Rechazada                           El administrador rechazó la
                                      solicitud y debe indicar el motivo.

  Cancelada                           La cita fue cancelada por el
                                      cliente o por el administrador.

  Atendida                            El cliente recibió el servicio.
  -----------------------------------------------------------------------

La solicitud debe registrarse inicialmente con el estado **Pendiente de
aprobación**. Cuando el administrador la apruebe, el estado debe cambiar
a **Confirmada**. Si la rechaza, debe cambiar a **Rechazada** y
registrar el motivo correspondiente.

## 6. Reglas de negocio

### RN-01. Disponibilidad de especialistas

Todos los especialistas del centro de belleza pueden realizar las mismas
especialidades o servicios. El sistema debe considerar la cantidad de
especialistas disponibles para determinar cuántas reservas pueden
aceptarse en un mismo horario.

### RN-02. Bloqueo temporal de horarios

Cuando un cliente seleccione un horario disponible, el sistema debe
bloquear temporalmente el cupo durante 10 minutos.

Si el cliente no completa la solicitud dentro de ese tiempo, el bloqueo
debe liberarse automáticamente.

El bloqueo debe aplicarse únicamente al cupo seleccionado y no debe
impedir que otros clientes utilicen los demás cupos disponibles del
mismo horario.

### RN-03. Aprobación de reservas

Toda solicitud de reserva debe registrarse inicialmente con el estado
**Pendiente de aprobación**.

El administrador debe revisar la disponibilidad y aprobar o rechazar la
solicitud:

-   Si la aprueba, el estado cambia a **Confirmada**.
-   Si la rechaza, el estado cambia a **Rechazada** y se debe registrar
    el motivo.

### RN-04. Restricción de fechas y horarios pasados

El sistema no debe permitir reservas para fechas u horarios anteriores a
la fecha y hora actual.

Sí debe permitir reservas para horarios posteriores a la hora actual,
incluso si corresponden al mismo día, siempre que exista disponibilidad.

**Ejemplo:** si el cliente ingresa a la aplicación a las 10:00 a. m.,
puede reservar para las 11:00 a. m., siempre que ese horario esté
disponible.

### RN-05. Restricción de reservas duplicadas

Un cliente no puede registrar dos reservas que coincidan en el mismo
horario.

### RN-06. Restricción de cruce de horarios

Un cliente no puede registrar reservas cuyos rangos horarios se
superpongan, incluso si corresponden a diferentes especialidades o
servicios.

### RN-07. Control de disponibilidad

Para calcular la disponibilidad, el sistema debe considerar:

-   La cantidad de especialistas que pueden atender.
-   Las reservas pendientes de aprobación.
-   Las reservas confirmadas.
-   Los bloqueos temporales vigentes.
-   Los horarios y las fechas configurados por el administrador.

La cantidad de reservas activas y bloqueos temporales para un mismo
intervalo no debe superar la cantidad de especialistas disponibles.

### RN-08. Respeto de horarios y fechas configurados

El sistema no debe permitir reservas fuera del horario de atención
configurado ni en fechas bloqueadas por el administrador.

### RN-09. Duración máxima de la reserva

Una reserva no puede superar las 2 horas por especialidad en un mismo
día. La selección debe realizarse utilizando intervalos de 30 minutos.

## 7. Ejemplo de disponibilidad de especialistas

El siguiente ejemplo ilustra cómo debe calcularse la disponibilidad de
un horario:

  Especialista     Horario de 10:00 a. m. a 11:00 a. m.
  ---------------- --------------------------------------
  Especialista 1   Reservado
  Especialista 2   Reservado
  Especialista 3   Disponible

**Resultado:** el horario todavía tiene un cupo disponible y puede
recibir una nueva solicitud de reserva.

Cuando los tres especialistas tengan reservas que ocupen ese intervalo,
el horario debe mostrarse como no disponible.

------------------------------------------------------------------------

**Nota:** Este documento consolida los requerimientos y las reglas de
negocio definidos hasta el momento. Los aspectos que todavía no han sido
acordados se identifican como pendientes de definición, sin asumir un
comportamiento.
