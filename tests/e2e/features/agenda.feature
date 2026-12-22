# language: es
@e2e @agenda
Característica: Agenda de administración
  Como administradora quiero revisar y aprobar las solicitudes y ver el día con sus cupos libres.

  Antecedentes:
    Dado que el sistema está en su estado inicial

  @TC-E2E-03
  Escenario: TC-E2E-03 Admin ve la solicitud pendiente y la aprueba
    Dado que existe una solicitud pendiente "RES-E2E00001" de 600 a 630 minutos
    Cuando rosa inicia sesión con sus credenciales
    Entonces llega a la agenda de administración
    Cuando abre la solicitud "RES-E2E00001"
    Entonces ve el detalle de la solicitud
    Cuando asigna un especialista y la aprueba
    Entonces la solicitud queda "Confirmada"

  @TC-081
  Escenario: TC-081 Administrador ve la agenda del día con cupos libres
    Dado que la fecha y hora actuales son "2026-12-15 08:00:00"
    Y que marta inició sesión
    Cuando cambia a la vista del día
    Entonces ve la tabla del día con los cupos libres
