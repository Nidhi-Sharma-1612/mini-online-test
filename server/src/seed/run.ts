import { connectDb, disconnectDb } from '../db.js';
import { logger } from '../lib/logger.js';
import { seed } from './seed.js';

try {
  await connectDb();
  const result = await seed();
  logger.info(result, 'Seed complete');
} catch (err) {
  logger.fatal({ err }, 'Seed failed');
  process.exitCode = 1;
} finally {
  await disconnectDb();
}
