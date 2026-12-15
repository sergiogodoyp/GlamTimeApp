import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// API + E2E (Chromium, iPhone 14, Pixel 7) en una sola ejecución y un solo reporte Allure.
//   npm run test:all   -> ejecuta todo y deja los resultados en tests/reports/allure-results/
//   npm run allure     -> genera y abre el reporte Allure (cada proyecto aparece como una suite)
export default defineConfig({
  ...base,
  outputDir: 'reports/playwright-all/artifacts',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/playwright-all/html', open: 'never' }],
    ['allure-playwright', { resultsDir: 'reports/allure-results', detail: true, suiteTitle: false }],
    ['json', { outputFile: 'reports/playwright-all/results.json' }],
  ],
  projects: (base.projects ?? []).filter((p) => p.name !== 'e2e-webkit'),
});
