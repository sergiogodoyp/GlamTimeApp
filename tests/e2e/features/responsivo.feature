# language: es
# AUDIT_TEXT=200 prueba con el texto al 200 %.
@e2e @responsivo
Característica: Diseño responsivo
  Como persona usuaria quiero que ninguna pantalla se desborde horizontalmente en celular, tablet o escritorio.

  Antecedentes:
    Dado que el sistema está en su estado inicial
    Y que la prueba corre en un navegador de escritorio

  @RESP-01
  Esquema del escenario: RESP-01 Sin desbordes horizontales a <ancho>x<alto>
    Dado que la pantalla mide <ancho> por <alto> píxeles
    Y que existe una solicitud pendiente
    Cuando revisa las pantallas sin sesión
    Y ana inicia sesión con sus credenciales
    Y revisa el resumen de una reserva de la clienta
    Y revisa las pantallas de la clienta
    Y cierra sesión
    Y marta inicia sesión con sus credenciales
    Y revisa las pantallas de la administradora
    Y revisa el detalle y la vista del día de la agenda
    Entonces ninguna pantalla se desborda horizontalmente

    Ejemplos:
      | ancho | alto |
      | 320   | 640  |
      | 375   | 812  |
      | 412   | 915  |
      | 600   | 900  |
      | 768   | 1024 |
      | 1024  | 768  |
      | 1280  | 800  |
