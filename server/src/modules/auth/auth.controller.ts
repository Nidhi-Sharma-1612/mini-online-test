import type { RequestHandler } from 'express';
import {
  SESSION_COOKIE,
  clearSessionCookie,
  setSessionCookie,
  verifySessionToken,
} from '../../lib/session.js';
import { User } from '../../models/User.js';
import * as authService from './auth.service.js';

export const signup: RequestHandler = async (req, res) => {
  const user = await authService.signup(req.body);
  setSessionCookie(res, user.id);
  res.status(201).json({ user });
};

export const login: RequestHandler = async (req, res) => {
  const user = await authService.login(req.body);
  setSessionCookie(res, user.id);
  res.json({ user });
};

export const logout: RequestHandler = (_req, res) => {
  clearSessionCookie(res);
  res.status(204).end();
};

/**
 * Returns the logged-in user, or { user: null } when there is no valid session.
 * "Not logged in" is a normal answer here, not an error, so the app can check
 * the session on load without a 401 showing up in the browser console.
 */
export const me: RequestHandler = async (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE];
  const userId = verifySessionToken(token);
  const user = userId ? await User.findById(userId) : null;
  if (token && !user) clearSessionCookie(res); // drop a stale or tampered cookie
  res.json({ user: user ? authService.toPublicUser(user) : null });
};
