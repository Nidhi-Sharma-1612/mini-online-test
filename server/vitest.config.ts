import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./test/setup.ts'],
    // Env is validated at import time; the real DB URI comes from the in-memory server.
    env: {
      NODE_ENV: 'test',
      MONGO_URI: 'mongodb://unused-in-tests',
      JWT_SECRET: 'test-secret-that-is-definitely-at-least-32-chars',
      TEST_DURATION_SEC: '600',
      QUESTIONS_PER_TEST: '10',
      BCRYPT_ROUNDS: '4', // fast hashing in tests
      AUTH_RATE_LIMIT: '1000',
    },
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
