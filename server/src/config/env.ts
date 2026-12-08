import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

// The .env file lives at the repository root. In production (Render) variables
// come from the environment and the file simply doesn't exist.
dotenv.config({ path: path.resolve(import.meta.dirname, '../../../.env'), quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN_SEC: z.coerce
    .number()
    .int()
    .positive()
    .default(60 * 60 * 24),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
  AUTH_RATE_LIMIT: z.coerce.number().int().positive().default(20),
  TEST_DURATION_SEC: z.coerce.number().int().positive().default(600),
  QUESTIONS_PER_TEST: z.coerce.number().int().positive().default(10),
  // Run the idempotent seed on every start (demo users + sample questions).
  // Useful on hosts without shell access, e.g. Render's free plan.
  SEED_ON_START: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  // Logger depends on env, so fall back to stderr here. Fail fast: a server with
  // a missing secret must never start.
  process.stderr.write(`Invalid environment configuration:\n${problems.join('\n')}\n`);
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
