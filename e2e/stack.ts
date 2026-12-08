/**
 * Starts a production-like app for end-to-end tests: an in-memory MongoDB
 * seeded with the demo users and questions, and the real API running with
 * NODE_ENV=production and serving the built React app (client/dist), exactly
 * like the deployed service. No external database or .env file needed.
 */
import path from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';

const port = Number(process.env.E2E_API_PORT ?? 4100);
const mongo = await MongoMemoryServer.create();

// The server validates env at import time, so set it before importing.
Object.assign(process.env, {
  NODE_ENV: 'production', // secure cookies, CSP, static client: same as deployed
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
const clientDistDir = path.resolve(import.meta.dirname, '../client/dist');
const server = createApp({ clientDistDir }).listen(port, () => {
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
