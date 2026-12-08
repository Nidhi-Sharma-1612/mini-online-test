import path from 'node:path';
import { createApp } from './app.js';
import { env, isProd } from './config/env.js';
import { connectDb, disconnectDb } from './db.js';
import { logger } from './lib/logger.js';
import { seed } from './seed/seed.js';

async function main() {
  await connectDb();
  if (env.SEED_ON_START) logger.info(await seed(), 'Demo data seeded');

  // In production the API also serves the built React app (one service, one origin).
  // In development, Vite serves the client and proxies /api here instead.
  const clientDistDir = path.resolve(import.meta.dirname, '../../client/dist');
  const app = createApp({ clientDistDir: isProd ? clientDistDir : undefined });

  const server = app.listen(env.PORT, () => {
    logger.info(`Server listening on http://localhost:${env.PORT}`);
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down');
    server.close(async () => {
      await disconnectDb();
      process.exit(0);
    });
    // Force exit if connections don't drain in time.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  logger.fatal({ err }, 'Failed to start server');
  process.exit(1);
});
