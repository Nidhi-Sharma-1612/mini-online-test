import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Question } from '../src/models/Question.js';
import { User } from '../src/models/User.js';
import { DEMO_USERS, SEED_QUESTIONS } from '../src/seed/data.js';
import { seed } from '../src/seed/seed.js';

const app = createApp();

describe('seed', () => {
  it('creates the demo users and questions', async () => {
    const result = await seed();
    expect(result).toEqual({
      users: 2,
      questionsCreated: SEED_QUESTIONS.length,
      questionsUpdated: 0,
    });
    expect(await User.countDocuments()).toBe(2);
    expect(await Question.countDocuments()).toBe(SEED_QUESTIONS.length);
  });

  it('is idempotent: running it again creates no duplicates', async () => {
    await seed();
    const second = await seed();
    expect(second).toMatchObject({ questionsCreated: 0, questionsUpdated: 0 });
    expect(await User.countDocuments()).toBe(2);
    expect(await Question.countDocuments()).toBe(SEED_QUESTIONS.length);
  });

  it('restores a seeded question that was edited', async () => {
    await seed();
    await Question.updateOne({ text: SEED_QUESTIONS[0]!.text }, { $set: { correctIndex: 3 } });
    expect((await seed()).questionsUpdated).toBe(1);
  });

  it('leaves questions added by an admin untouched', async () => {
    await Question.create({
      text: 'Admin question?',
      options: ['a', 'b', 'c', 'd'],
      correctIndex: 0,
    });
    await seed();
    expect(await Question.countDocuments()).toBe(SEED_QUESTIONS.length + 1);
  });

  it('has enough questions for a test and spreads the correct answers around', () => {
    expect(SEED_QUESTIONS.length).toBeGreaterThanOrEqual(10);
    const positions = new Set(SEED_QUESTIONS.map((q) => q.correctIndex));
    expect(positions.size).toBe(4);
  });

  it.each(DEMO_USERS)('demo login works for $role ($email)', async ({ email, password, role }) => {
    await seed();
    const res = await request(app).post('/api/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe(role);
  });
});
