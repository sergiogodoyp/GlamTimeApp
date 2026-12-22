import { createBdd } from 'playwright-bdd';
import { testE2E } from '../../support/evidencia';
import { AgendaPage, AuditoriaDeDiseno, LoginPage, MisReservasPage, PantallasPublicasPage, PerfilPage, ReservarPage } from '../pages';

/** Estado compartido entre los pasos de un mismo escenario. */
export interface Escenario {
  ancho: number;
  alto: number;
}

/** Cada Page Object se entrega ya construido sobre la `page` del escenario (y con la evidencia de Allure incluida en `testE2E`). */
export const test = testE2E.extend<{
  loginPage: LoginPage;
  reservarPage: ReservarPage;
  misReservasPage: MisReservasPage;
  perfilPage: PerfilPage;
  agendaPage: AgendaPage;
  publicas: PantallasPublicasPage;
  auditoria: AuditoriaDeDiseno;
  escenario: Escenario;
}>({
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  reservarPage: async ({ page }, use) => use(new ReservarPage(page)),
  misReservasPage: async ({ page }, use) => use(new MisReservasPage(page)),
  perfilPage: async ({ page }, use) => use(new PerfilPage(page)),
  agendaPage: async ({ page }, use) => use(new AgendaPage(page)),
  publicas: async ({ page }, use) => use(new PantallasPublicasPage(page)),
  auditoria: async ({ page }, use) => use(new AuditoriaDeDiseno(page)),
  escenario: async ({}, use) => use({ ancho: 0, alto: 0 }),
});

export const { Given, When, Then } = createBdd(test);
export { expect } from '@playwright/test';
