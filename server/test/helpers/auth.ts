import type { Role } from '@mot/shared';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { hashPassword } from '../../src/lib/password.js';
import { User } from '../../src/models/User.js';

export const TEST_PASSWORD = 'Password123';

/** Creates a user directly in the DB and returns a logged-in Supertest agent. */
export async function loginAs(app: App, role: Role = 'student', email = `${role}@test.com`) {
  await User.create({
    name: `Test ${role}`,
    email,
    passwordHash: await hashPassword(TEST_PASSWORD),
    role,
  });
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password: TEST_PASSWORD });
  if (res.status !== 200) throw new Error(`login failed: ${res.status}`);
  return agent;
}
