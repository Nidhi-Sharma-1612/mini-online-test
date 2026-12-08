import type { RequestHandler } from 'express';
import { clearSessionCookie, setSessionCookie } from '../../lib/session.js';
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

export const me: RequestHandler = (req, res) => {
  res.json({ user: req.user });
};
