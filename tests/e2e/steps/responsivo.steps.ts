import { PantallasPublicasPage } from '../pages';
import { test, Given, When, Then, expect } from './fixtures';

Given('que la prueba corre en un navegador de escritorio', async ({ isMobile }) => {
  test.skip(isMobile, 'La prueba ya recorre tamaños de celular y tablet');
});

Given('que la pantalla mide {int} por {int} píxeles', async ({ page, auditoria, escenario }, ancho: number, alto: number) => {
  await auditoria.prepararTextoAmpliado();
  await page.setViewportSize({ width: ancho, height: alto });
  Object.assign(escenario, { ancho, alto });
});

When('revisa las pantallas sin sesión', async ({ publicas, auditoria, escenario }) => {
  for (const ruta of PantallasPublicasPage.rutas) {
    await publicas.abrirRuta(ruta);
    await auditoria.revisar(ruta, escenario.ancho, escenario.alto, 150);
  }
});

When('revisa el resumen de una reserva de la clienta', async ({ reservarPage, auditoria, escenario }) => {
  await reservarPage.elegirServicio(1);
  await reservarPage.elegirFecha('2026-12-16');
  await reservarPage.elegirHorario(600);
  await auditoria.revisar('reservar(resumen)', escenario.ancho, escenario.alto);
});

When('revisa las pantallas de la clienta', async ({ publicas, auditoria, escenario }) => {
  for (const ruta of ['/cliente/mis-reservas', '/cliente/perfil', '/notificaciones']) {
    await publicas.abrirRuta(ruta);
    await auditoria.revisar(ruta, escenario.ancho, escenario.alto);
  }
});

When('revisa las pantallas de la administradora', async ({ publicas, auditoria, escenario }) => {
  for (const ruta of ['/admin/agenda', '/admin/servicios', '/admin/horarios', '/admin/especialistas', '/admin/administradores', '/notificaciones']) {
    await publicas.abrirRuta(ruta);
    await auditoria.revisar(ruta, escenario.ancho, escenario.alto);
  }
});

When('revisa el detalle y la vista del día de la agenda', async ({ publicas, agendaPage, auditoria, escenario }) => {
  await publicas.abrirRuta('/admin/agenda');
  await agendaPage.abrirPrimeraReserva();
  await auditoria.revisar('agenda(detalle)', escenario.ancho, escenario.alto);
  await agendaPage.cerrarDetalle.click();
  await agendaPage.verDia();
  await auditoria.revisar('agenda(día)', escenario.ancho, escenario.alto);
});

Then('ninguna pantalla se desborda horizontalmente', async ({ auditoria }) => {
  expect(auditoria.problemas, auditoria.problemas.join('\n')).toEqual([]);
});
