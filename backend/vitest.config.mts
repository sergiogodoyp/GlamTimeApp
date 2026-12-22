import { defineConfig } from 'vitest/config';

// Pruebas unitarias: solo lógica pura, sin base de datos ni red. Se ejecutan con `npm run test:unit`.
export default defineConfig({
  // Vite define BASE_URL='/' en el entorno; la app usa esa variable para otra cosa, así que se vacía
  test: { include: ['src/**/*.test.ts'], environment: 'node', env: { BASE_URL: '' } },
});
