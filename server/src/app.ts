import compression from 'compression';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { isDbConnected } from './db.js';
import { logger } from './lib/logger.js';
import { serveClient } from './lib/serveClient.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { attemptsRouter } from './modules/attempts/attempts.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { adminQuestionsRouter } from './modules/questions/questions.routes.js';

/**
 * Builds the Express app without starting it, so tests can drive it with
 * Supertest and the server entry point can decide how to listen.
 */
export interface AppOptions {
  /** Max login/signup requests per IP per 15 minutes. Defaults to AUTH_RATE_LIMIT. */
  authRateLimit?: number;
  /** Folder with the built React app. When set, it is served from the same origin. */
  clientDistDir?: string;
}

export function createApp(options: AppOptions = {}) {
  const app = express();

  // Render (and most PaaS) terminate TLS at a proxy. Needed for secure cookies
  // and for rate limiting by real client IP.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(compression());
  app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/api/health' } }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    const db = isDbConnected() ? 'up' : 'down';
    res.status(db === 'up' ? 200 : 503).json({ status: db === 'up' ? 'ok' : 'degraded', db });
  });

  app.use('/api/auth', authRouter({ rateLimit: options.authRateLimit }));
  app.use('/api/admin/questions', adminQuestionsRouter());
  app.use('/api/attempts', attemptsRouter());

  app.use('/api', notFound);

  if (options.clientDistDir) serveClient(app, options.clientDistDir);

  app.use(errorHandler);

  return app;
}
