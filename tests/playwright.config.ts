import { defineConfig, devices } from '@playwright/test';
import { defineBddProject } from 'playwright-bdd';

// El servidor de QA corre con TEST_MODE=1 (reloj inyectable, buzón de pruebas, datos semilla) y base en memoria.
// Un solo worker: todas las pruebas comparten el servidor y reinician la semilla al empezar.
const PORT = 3100;

// Pruebas de interfaz: escenarios Gherkin (e2e/features) + pasos (e2e/steps) + Page Objects (e2e/pages).
// `bddgen` convierte cada .feature en pruebas de Playwright dentro de .features-gen/<proyecto>/ antes de ejecutar.
const e2e = (name: string) => defineBddProject({ name, features: 'e2e/features/*.feature', steps: 'e2e/steps/*.ts' });
export default defineConfig({
  testDir: './specs',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  reporter: [['list'], ['html', { open: 'never' }], ['json', { outputFile: 'results/results.json' }]],
  // SLOWMO=700 (ms) enlentece cada acción para verlas con --headed
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure', screenshot: 'only-on-failure', launchOptions: { slowMo: Number(process.env.SLOWMO ?? 0) } },
  webServer: {
    command: 'npm --prefix ../backend run test:server',
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  projects: [
    { name: 'api', testMatch: /.*\.api\.spec\.ts/ },
    { ...e2e('e2e-chromium'), use: { ...devices['Desktop Chrome'] } },
    { ...e2e('e2e-edge'), use: { ...devices['Desktop Edge'], channel: 'msedge' } },
    { ...e2e('e2e-webkit'), use: { ...devices['Desktop Safari'] } },
    { ...e2e('e2e-ios'), use: { ...devices['iPhone 14'] } },
    { ...e2e('e2e-android'), use: { ...devices['Pixel 7'] } },
  ],
});
