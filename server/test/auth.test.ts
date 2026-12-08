import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { requireAuth, requireRole } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { SESSION_COOKIE } from '../src/lib/session.js';
import { User } from '../src/models/User.js';
import { TEST_PASSWORD, loginAs } from './helpers/auth.js';

const app = createApp();
const newUser = { name: 'Asha Rao', email: 'Asha@Example.com', password: 'Secret123' };

function sessionCookie(res: request.Response): string | undefined {
  const cookies = res.headers['set-cookie'] as unknown as string[] | undefined;
  return cookies?.find((c) => c.startsWith(`${SESSION_COOKIE}=`));
}

describe('POST /api/auth/signup', () => {
  it('creates a student, sets an httpOnly session cookie and never returns the hash', async () => {
    const res = await request(app).post('/api/auth/signup').send(newUser);

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: 'Asha Rao',
      email: 'asha@example.com',
      role: 'student',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);

    const cookie = sessionCookie(res);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  it('stores a bcrypt hash, not the password', async () => {
    await request(app).post('/api/auth/signup').send(newUser);
    const user = await User.findOne({ email: 'asha@example.com' }).select('+passwordHash');
    expect(user?.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(user?.passwordHash).not.toContain(newUser.password);
  });

  it('ignores a role sent by the client', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ ...newUser, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('student');
  });

  it('rejects a duplicate email regardless of case', async () => {
    await request(app).post('/api/auth/signup').send(newUser);
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ ...newUser, email: 'ASHA@example.com' });
    expect(res.status).toBe(409);
  });

  it.each([
    ['invalid email', { ...newUser, email: 'not-an-email' }],
    ['short password', { ...newUser, password: 'Ab1' }],
    ['password without a number', { ...newUser, password: 'abcdefghij' }],
    ['missing name', { email: newUser.email, password: newUser.password }],
  ])('returns 400 for %s', async (_label, body) => {
    const res = await request(app).post('/api/auth/signup').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.details.length).toBeGreaterThan(0);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials (email is case-insensitive)', async () => {
    await request(app).post('/api/auth/signup').send(newUser);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: ' ASHA@example.com ', password: newUser.password });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('asha@example.com');
    expect(sessionCookie(res)).toBeDefined();
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    await request(app).post('/api/auth/signup').send(newUser);
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: newUser.email, password: 'Wrong1234' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'Wrong1234' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
    expect(sessionCookie(wrongPassword)).toBeUndefined();
  });
});

describe('session', () => {
  it('GET /me returns user null (not an error) without a session', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: null });
  });

  it('GET /me returns the logged-in user', async () => {
    const agent = await loginAs(app, 'student');
    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'student@test.com', role: 'student' });
  });

  it('rejects a tampered token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `${SESSION_COOKIE}=eyJhbGciOiJub25lIn0.eyJzdWIiOiJ4In0.`);
    expect(res.body).toEqual({ user: null });
    expect(sessionCookie(res)).toMatch(/Expires=Thu, 01 Jan 1970/); // stale cookie cleared
  });

  it('rejects the session of a user who no longer exists', async () => {
    const agent = await loginAs(app, 'student');
    await User.deleteMany({});
    expect((await agent.get('/api/auth/me')).body).toEqual({ user: null });
    expect((await agent.get('/api/attempts')).status).toBe(401);
  });

  it('logout clears the cookie', async () => {
    const agent = await loginAs(app, 'student');
    const res = await agent.post('/api/auth/logout');
    expect(res.status).toBe(204);
    expect(sessionCookie(res)).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect((await agent.get('/api/auth/me')).body).toEqual({ user: null });
    expect((await agent.get('/api/attempts')).status).toBe(401);
  });
});

describe('requireRole', () => {
  const guarded = express();
  guarded.use(createApp());
  guarded.get('/admin-only', requireAuth, requireRole('admin'), (_req, res) => {
    res.json({ ok: true });
  });
  guarded.use(errorHandler);

  it('returns 403 for a student', async () => {
    const agent = await loginAs(guarded, 'student');
    expect((await agent.get('/admin-only')).status).toBe(403);
  });

  it('allows an admin', async () => {
    const agent = await loginAs(guarded, 'admin');
    expect((await agent.get('/admin-only')).status).toBe(200);
  });
});

describe('rate limiting', () => {
  it('limits repeated login attempts', async () => {
    const limited = createApp({ authRateLimit: 3 });
    const body = { email: 'x@example.com', password: TEST_PASSWORD };

    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) {
      statuses.push((await request(limited).post('/api/auth/login').send(body)).status);
    }
    expect(statuses).toEqual([401, 401, 401, 429]);
  });
});
