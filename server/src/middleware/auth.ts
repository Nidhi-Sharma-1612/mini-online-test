import type { Role } from '@mot/shared';
import type { RequestHandler } from 'express';
import { AppError } from '../lib/AppError.js';
import { SESSION_COOKIE, verifySessionToken } from '../lib/session.js';
import { User } from '../models/User.js';
import { toPublicUser } from '../modules/auth/auth.service.js';

/**
 * Verifies the session cookie and loads the user from the database. Loading
 * from the DB (rather than trusting claims in the token) means a deleted user
 * or a changed role takes effect immediately.
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const userId = verifySessionToken(req.cookies?.[SESSION_COOKIE]);
  if (!userId) throw AppError.unauthorized();

  const user = await User.findById(userId);
  if (!user) throw AppError.unauthorized();

  req.user = toPublicUser(user);
  next();
};

/** Must be used after requireAuth. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) throw AppError.unauthorized();
    if (!roles.includes(req.user.role)) throw AppError.forbidden();
    next();
  };
}
