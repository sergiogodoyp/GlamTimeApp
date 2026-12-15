import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Pruebas de API con su propio reporte HTML, separado del de las pruebas de interfaz.
//   npm run test:api      -> ejecuta y deja el reporte en tests/reports/playwright-api/
//   npm run report:api    -> abre el reporte HTML de Playwright
//   npm run allure        -> genera y abre el reporte Allure (tests/reports/allure-report/)
export default defineConfig({
  ...base,
  outputDir: 'reports/playwright-api/artifacts',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/playwright-api/html', open: 'never' }],
    ['allure-playwright', { resultsDir: 'reports/allure-results', detail: true, suiteTitle: false }],
    ['json', { outputFile: 'reports/playwright-api/results.json' }],
  ],
  projects: (base.projects ?? []).filter((p) => p.name === 'api'),
});
