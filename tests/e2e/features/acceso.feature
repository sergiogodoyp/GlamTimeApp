# language: es
@e2e @acceso
Característica: Acceso a la aplicación
  Como persona usuaria quiero entrar con mi cuenta para llegar a las funciones que me corresponden,
  y la sesión debe cuidar mis datos cuando me ausento.

  Antecedentes:
    Dado que el sistema está en su estado inicial

  @TC-E2E-01
  Escenario: TC-E2E-01 Cliente inicia sesión y llega a reservar
    Cuando ana inicia sesión con sus credenciales
    Entonces llega a la pantalla de reservas
    Y ve la lista de servicios

  @TC-044
  Escenario: TC-044 Sesión de cliente expira por inactividad: aviso M03 y datos del perfil conservados
    Dado que ana inició sesión
    Y que abre la pantalla de perfil
    Cuando transcurren 61 segundos sin actividad
    Y intenta guardar el perfil
    Entonces vuelve a la pantalla de inicio de sesión
    Y ve un aviso de que la sesión expiró

  @TC-215 @accesibilidad
  Escenario: TC-215 Accesibilidad básica: formularios con etiquetas y foco visible
    Dado que abre la pantalla de inicio de sesión
    Entonces los campos "Correo" y "Contraseña" tienen etiqueta visible
    Y al pulsar Tab el foco se ve con contorno
    Y la página declara el idioma "es"
