import type { PublicUser } from '@mot/shared';

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth. Loaded fresh from the DB on every request. */
      user?: PublicUser;
    }
  }
}

export {};
