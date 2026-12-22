# language: es
@e2e @reserva
Característica: Reserva de un servicio
  Como clienta quiero elegir servicio, día y horario para enviar mi solicitud de reserva,
  viendo solo los horarios que el centro realmente atiende.

  Antecedentes:
    Dado que el sistema está en su estado inicial

  @TC-E2E-02
  Escenario: TC-E2E-02 Reserva completa: elegir servicio, horario con cuenta regresiva y enviar
    Dado que ana inició sesión
    Cuando elige el servicio número 1
    Y elige el día "2026-12-16"
    Entonces ve los horarios disponibles
    Cuando elige el horario de las "10:00"
    Entonces ve la cuenta regresiva que retiene el horario
    Cuando envía la solicitud
    Entonces ve la confirmación con un código de reserva "RES-"

  # RNF-02: el flujo completo debe funcionar igual en cada navegador soportado. Se ejecuta en cada proyecto E2E:
  # Chrome, Edge, Safari de escritorio (WebKit), Safari iOS (iPhone 14) y Chrome Android (Pixel 7).
  # Internet Explorer 11 quedó fuera del alcance (decisión del 15/12/2026, RNF-02 / P-21).
  @TC-212 @navegadores
  Escenario: TC-212 Flujo de reserva completo en el navegador del proyecto
    Dado que ana inició sesión
    Cuando elige el servicio número 1
    Y elige el día "2026-12-16"
    Y elige el horario de las "10:00"
    Y envía la solicitud
    Entonces ve la confirmación con un código de reserva "RES-"
    Cuando abre sus reservas
    Entonces su reserva figura como pendiente

  # HU-009 CA-02: con horario partido, la pantalla solo ofrece intervalos dentro de los tramos.
  @TC-084
  Escenario: TC-084 La pantalla muestra intervalos de 09:00 a 13:00 y de 15:00 a 19:00, ninguno entre 13:00 y 15:00
    Dado que la administradora define el horario de "09:00" a "13:00" y de "15:00" a "19:00" de lunes a sábado
    Y que ana inició sesión
    Cuando elige el servicio número 1
    Y elige el día "2026-12-15"
    Entonces ve los horarios disponibles
    Y solo se ofrecen intervalos de "09:00" a "13:00" y de "15:00" a "19:00"
    Y no se ofrece ningún intervalo a las "13:00"
    Y no se ofrece ningún intervalo a las "14:00"
