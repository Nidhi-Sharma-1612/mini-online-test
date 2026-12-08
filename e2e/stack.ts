/**
 * Starts a self-contained backend for end-to-end tests: an in-memory MongoDB,
 * seeded with the demo users and questions, and the real API on E2E_API_PORT.
 * No external database or .env file needed (works the same locally and in CI).
 */
import { MongoMemoryServer } from 'mongodb-memory-server';

const port = Number(process.env.E2E_API_PORT ?? 4100);
const mongo = await MongoMemoryServer.create();

// The server validates env at import time, so set it before importing.
Object.assign(process.env, {
  NODE_ENV: 'test',
  LOG_LEVEL: 'warn',
  MONGO_URI: mongo.getUri('e2e'),
  JWT_SECRET: 'e2e-secret-that-is-definitely-at-least-32-chars',
  TEST_DURATION_SEC: '600',
  QUESTIONS_PER_TEST: '10',
  AUTH_RATE_LIMIT: '1000',
});

const { createApp } = await import('../server/src/app.js');
const { connectDb, disconnectDb } = await import('../server/src/db.js');
const { seed } = await import('../server/src/seed/seed.js');

await connectDb();
await seed();
const server = createApp().listen(port, () => {
  process.stdout.write(`E2E API ready on http://localhost:${port}\n`);
});

const shutdown = async () => {
  server.close();
  await disconnectDb();
  await mongo.stop();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
