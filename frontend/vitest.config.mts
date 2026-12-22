import { defineConfig } from 'vitest/config';

// Pruebas unitarias de lógica pura (sin Angular ni navegador): `npm run test:unit`.
export default defineConfig({ test: { include: ['src/**/*.test.ts'], environment: 'node' } });
