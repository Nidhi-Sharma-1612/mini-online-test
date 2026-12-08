import type { CookieOptions, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env, isProd } from '../config/env.js';

export const SESSION_COOKIE = 'mot_session';

interface SessionPayload {
  sub: string;
}

const cookieOptions: CookieOptions = {
  httpOnly: true, // not readable from JavaScript, so XSS can't steal it
  secure: isProd, // HTTPS only in production
  sameSite: 'lax', // not sent on cross-site POSTs (CSRF protection)
  path: '/',
};

export function signSessionToken(userId: string): string {
  return jwt.sign({}, env.JWT_SECRET, {
    subject: userId,
    expiresIn: env.JWT_EXPIRES_IN_SEC,
    algorithm: 'HS256',
  });
}

/** Returns the user id, or null if the token is missing, invalid or expired. */
export function verifySessionToken(token: string | undefined): string | null {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    return typeof payload === 'object' && typeof (payload as SessionPayload).sub === 'string'
      ? (payload as SessionPayload).sub
      : null;
  } catch {
    return null;
  }
}

export function setSessionCookie(res: Response, userId: string): void {
  res.cookie(SESSION_COOKIE, signSessionToken(userId), {
    ...cookieOptions,
    maxAge: env.JWT_EXPIRES_IN_SEC * 1000,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, cookieOptions);
}
