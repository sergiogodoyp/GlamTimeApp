import { ivs, login } from '../../support/api';
import { Given, When, Then, expect } from './fixtures';

const aMinutos = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

When('elige el servicio número {int}', async ({ reservarPage }, id: number) => {
  await reservarPage.elegirServicio(id);
});

When('elige el día {string}', async ({ reservarPage }, iso: string) => {
  await reservarPage.elegirFecha(iso);
});

When('elige el horario de las {string}', async ({ reservarPage }, hhmm: string) => {
  await reservarPage.elegirHorario(aMinutos(hhmm));
});

When('envía la solicitud', async ({ reservarPage }) => {
  await reservarPage.enviar();
});

When('abre sus reservas', async ({ misReservasPage }) => {
  await misReservasPage.abrir();
});

Then('ve los horarios disponibles', async ({ reservarPage }) => {
  await expect(reservarPage.horarios).toBeVisible();
});

Then('ve la cuenta regresiva que retiene el horario', async ({ reservarPage }) => {
  await expect(reservarPage.cuentaRegresiva).toBeVisible();
});

Then('ve la confirmación con un código de reserva {string}', async ({ reservarPage }, prefijo: string) => {
  await expect(reservarPage.exito).toBeVisible();
  await expect(reservarPage.codigo).toContainText(new RegExp(prefijo));
});

Then('su reserva figura como pendiente', async ({ misReservasPage }) => {
  await expect(misReservasPage.primeraPendiente).toBeVisible();
});

// ---- Horario partido (HU-009 CA-02) ----
Given(
  'que la administradora define el horario de {string} a {string} y de {string} a {string} de lunes a sábado',
  async ({ request }, a1: string, b1: string, a2: string, b2: string) => {
    const marta = await login(request, 'marta');
    const dias = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ dow: d, open: d !== 0, spans: d !== 0 ? [[aMinutos(a1), aMinutos(b1)], [aMinutos(a2), aMinutos(b2)]] : [] }));
    expect((await marta.put('/admin/hours/weekly', { days: dias })).status).toBe(200);
  },
);

Then(
  'solo se ofrecen intervalos de {string} a {string} y de {string} a {string}',
  async ({ reservarPage }, a1: string, b1: string, a2: string, b2: string) => {
    const esperados = [...ivs(aMinutos(a1), aMinutos(b1)), ...ivs(aMinutos(a2), aMinutos(b2))];
    expect(await reservarPage.iniciosOfrecidos()).toEqual(esperados);
  },
);

Then('no se ofrece ningún intervalo a las {string}', async ({ reservarPage }, hhmm: string) => {
  await expect(reservarPage.horario(aMinutos(hhmm))).toHaveCount(0);
});

