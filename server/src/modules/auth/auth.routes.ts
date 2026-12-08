import { loginSchema, signupSchema } from '@mot/shared';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../../config/env.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as auth from './auth.controller.js';

export function authRouter({
  rateLimit: limit = env.AUTH_RATE_LIMIT,
}: { rateLimit?: number } = {}) {
  const router = Router();

  // Slows down password guessing. Created per app instance so tests stay isolated.
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts, try again later' },
    },
  });

  router.post('/signup', authLimiter, validate({ body: signupSchema }), auth.signup);
  router.post('/login', authLimiter, validate({ body: loginSchema }), auth.login);
  router.post('/logout', auth.logout);
  router.get('/me', requireAuth, auth.me);

  return router;
}
