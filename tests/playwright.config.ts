import { defineConfig, devices } from '@playwright/test';

// El servidor de QA corre con TEST_MODE=1 (reloj inyectable, buzón de pruebas, datos semilla) y base en memoria.
// Un solo worker: todas las pruebas comparten el servidor y reinician la semilla al empezar.
const PORT = 3100;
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
    { name: 'e2e-chromium', testMatch: /.*\.e2e\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
    { name: 'e2e-edge', testMatch: /.*\.e2e\.spec\.ts/, use: { ...devices['Desktop Edge'], channel: 'msedge' } },
    { name: 'e2e-webkit', testMatch: /.*\.e2e\.spec\.ts/, use: { ...devices['Desktop Safari'] } },
    { name: 'e2e-ios', testMatch: /.*\.e2e\.spec\.ts/, use: { ...devices['iPhone 14'] } },
    { name: 'e2e-android', testMatch: /.*\.e2e\.spec\.ts/, use: { ...devices['Pixel 7'] } },
  ],
});
