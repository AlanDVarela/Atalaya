import { defineConfig } from 'vitest/config';

// Las pruebas de API usan una base APARTE (licitaia_test) del Postgres de docker compose.
// Desde el host: localhost:5433. Dentro del contenedor: define TEST_DATABASE_URL (host postgres:5432).
const DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://licitaia:licitaia_dev@localhost:5433/licitaia_test';

export default defineConfig({
  test: {
    env: {
      NODE_ENV: 'test',
      DATABASE_URL,
      JWT_SECRET: 'solo-para-pruebas-0000000000000000',
      CORS_ORIGIN: 'http://localhost:5173',
    },
    globalSetup: ['tests/setup/global.ts'],
    // Las pruebas comparten base de datos: un archivo a la vez.
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
