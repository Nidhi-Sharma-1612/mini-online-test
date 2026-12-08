import type { ActiveAttempt } from '@mot/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Attempt } from '../src/models/Attempt.js';
import { Question } from '../src/models/Question.js';
import { ANSWER_GRACE_MS } from '../src/modules/attempts/attempts.service.js';
import { loginAs } from './helpers/auth.js';
import { correctIndexOf, createQuestions } from './helpers/questions.js';

const app = createApp();
const DURATION_SEC = 600; // from vitest.config.ts
type Agent = Awaited<ReturnType<typeof loginAs>>;

/** Fails if anything that looks like an answer key appears anywhere in a response. */
function expectNoAnswers(res: request.Response) {
  expect(res.text).not.toMatch(/correct/i);
  expect(res.text).not.toMatch(/isCorrect|score/);
}

async function start(agent: Agent): Promise<ActiveAttempt> {
  const res = await agent.post('/api/attempts');
  expect([200, 201]).toContain(res.status);
  return res.body.attempt;
}

/** Moves an attempt's clock back so it looks like `secondsAgo` have passed since it started. */
async function ageAttempt(id: string, secondsAgo: number) {
  const startedAt = new Date(Date.now() - secondsAgo * 1000);
  await Attempt.updateOne(
    { _id: id },
    { $set: { startedAt, expiresAt: new Date(startedAt.getTime() + DURATION_SEC * 1000) } },
  );
}

let student: Agent;
beforeEach(async () => {
  await createQuestions(15);
  student = await loginAs(app, 'student');
});

describe('starting a test', () => {
  it('requires login', async () => {
    expect((await request(app).post('/api/attempts')).status).toBe(401);
  });

  it('is for students only: admins get 403 on every attempts endpoint', async () => {
    const admin = await loginAs(app, 'admin');
    const id = '0123456789abcdef01234567';
    const calls = [
      admin.post('/api/attempts'),
      admin.get('/api/attempts'),
      admin.get('/api/attempts/active'),
      admin.put(`/api/attempts/${id}/answers/${id}`).send({ selectedIndex: 0 }),
      admin.post(`/api/attempts/${id}/submit`),
      admin.get(`/api/attempts/${id}/result`),
    ];
    for (const res of await Promise.all(calls)) {
      expect(res.status).toBe(403);
    }
    expect(await Attempt.countDocuments()).toBe(0);
  });

  it('gives 10 distinct questions, a 10-minute expiry, and no answers', async () => {
    const res = await student.post('/api/attempts');
    expect(res.status).toBe(201);
    expectNoAnswers(res);

    const a: ActiveAttempt = res.body.attempt;
    expect(a.questions).toHaveLength(10);
    expect(new Set(a.questions.map((q) => q.id)).size).toBe(10);
    expect(a.answers).toEqual(Array(10).fill(null));
    expect(a.durationSec).toBe(DURATION_SEC);
    expect(Date.parse(a.expiresAt) - Date.parse(a.startedAt)).toBe(DURATION_SEC * 1000);
    for (const q of a.questions) expect(Object.keys(q).sort()).toEqual(['id', 'options', 'text']);
  });

  it('resumes the same attempt instead of resetting the timer', async () => {
    const first = await start(student);
    await student.put(`/api/attempts/${first.id}/answers/${first.questions[0]!.id}`).send({
      selectedIndex: 2,
    });

    const again = await student.post('/api/attempts');
    expect(again.status).toBe(200);
    const second: ActiveAttempt = again.body.attempt;
    expect(second.id).toBe(first.id);
    expect(second.expiresAt).toBe(first.expiresAt);
    expect(second.questions).toEqual(first.questions);
    expect(second.answers[0]).toBe(2);
  });

  it('creates only one attempt when many start requests race', async () => {
    const results = await Promise.all(
      Array.from({ length: 8 }, () => student.post('/api/attempts')),
    );
    const ids = new Set(results.map((r) => r.body.attempt.id));
    expect(ids.size).toBe(1);
    expect(await Attempt.countDocuments()).toBe(1);
  });

  it('returns 503 when there are not enough questions', async () => {
    await Question.deleteMany({});
    await createQuestions(5);
    const res = await student.post('/api/attempts');
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('NOT_ENOUGH_QUESTIONS');
  });
});

describe('GET /api/attempts/active (what a page refresh calls)', () => {
  it('returns null when no test is running', async () => {
    const res = await student.get('/api/attempts/active');
    expect(res.status).toBe(200);
    expect(res.body.attempt).toBeNull();
  });

  it('returns the running test with saved answers, server time, and no correct answers', async () => {
    const a = await start(student);
    await student
      .put(`/api/attempts/${a.id}/answers/${a.questions[3]!.id}`)
      .send({ selectedIndex: 1 });

    const res = await student.get('/api/attempts/active');
    expectNoAnswers(res);
    expect(res.body.attempt.id).toBe(a.id);
    expect(res.body.attempt.expiresAt).toBe(a.expiresAt);
    expect(res.body.attempt.answers[3]).toBe(1);
    expect(Math.abs(Date.parse(res.body.attempt.serverNow) - Date.now())).toBeLessThan(2000);
  });
});

describe('saving answers', () => {
  let a: ActiveAttempt;
  beforeEach(async () => {
    a = await start(student);
  });
  const answerUrl = (qid: string, id = a.id) => `/api/attempts/${id}/answers/${qid}`;

  it('saves, changes and clears an answer', async () => {
    const qid = a.questions[0]!.id;
    const saved = await student.put(answerUrl(qid)).send({ selectedIndex: 3 });
    expect(saved.status).toBe(204);
    expectNoAnswers(saved);

    await student.put(answerUrl(qid)).send({ selectedIndex: 0 });
    expect((await student.get('/api/attempts/active')).body.attempt.answers[0]).toBe(0);

    await student.put(answerUrl(qid)).send({ selectedIndex: null });
    expect((await student.get('/api/attempts/active')).body.attempt.answers[0]).toBeNull();
  });

  it.each([[-1], [4], [1.5], ['2']])('rejects selectedIndex %j with 400', async (selectedIndex) => {
    const res = await student.put(answerUrl(a.questions[0]!.id)).send({ selectedIndex });
    expect(res.status).toBe(400);
  });

  it('returns 404 for a question that is not in this test', async () => {
    const inTest = new Set(a.questions.map((q) => q.id));
    const other = (await Question.find().lean()).find((q) => !inTest.has(q._id.toString()))!;
    const res = await student.put(answerUrl(other._id.toString())).send({ selectedIndex: 0 });
    expect(res.status).toBe(404);
  });

  it("cannot touch another student's attempt (404, not 403, to avoid leaking ids)", async () => {
    const other = await loginAs(app, 'student', 'other@test.com');
    const res = await other.put(answerUrl(a.questions[0]!.id)).send({ selectedIndex: 0 });
    expect(res.status).toBe(404);
    expect((await other.post(`/api/attempts/${a.id}/submit`)).status).toBe(404);
    expect((await other.get(`/api/attempts/${a.id}/result`)).status).toBe(404);
  });

  it('still accepts an answer within the grace period after expiry', async () => {
    await ageAttempt(a.id, DURATION_SEC + 2);
    const res = await student.put(answerUrl(a.questions[0]!.id)).send({ selectedIndex: 1 });
    expect(res.status).toBe(204);
  });

  it('rejects answers after time is up and submits the test automatically', async () => {
    await ageAttempt(a.id, DURATION_SEC + ANSWER_GRACE_MS / 1000 + 1);
    const res = await student.put(answerUrl(a.questions[0]!.id)).send({ selectedIndex: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('TIME_UP');
    expect((await Attempt.findById(a.id))!.status).toBe('submitted');
  });
});

describe('results are hidden until submitted', () => {
  it('returns 409 for the result of a test still in progress, without answers', async () => {
    const a = await start(student);
    const res = await student.get(`/api/attempts/${a.id}/result`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_SUBMITTED');
    expectNoAnswers(res);
  });

  it('does not list a test in progress in history', async () => {
    await start(student);
    const res = await student.get('/api/attempts');
    expect(res.body.attempts).toEqual([]);
  });
});

describe('submitting', () => {
  it('scores on the server and returns right, wrong and correct answers', async () => {
    const a = await start(student);
    // Answer 0-3 correctly, 4-5 wrongly, leave 6-9 unanswered.
    for (const [i, q] of a.questions.slice(0, 6).entries()) {
      const correct = await correctIndexOf(q.id);
      const selectedIndex = i < 4 ? correct : (correct + 1) % 4;
      await student.put(`/api/attempts/${a.id}/answers/${q.id}`).send({ selectedIndex });
    }

    const res = await student.post(`/api/attempts/${a.id}/submit`);
    expect(res.status).toBe(200);
    const r = res.body.result;
    expect(r).toMatchObject({
      id: a.id,
      score: 4,
      total: 10,
      correctCount: 4,
      wrongCount: 2,
      unansweredCount: 4,
      timedOut: false,
    });
    expect(r.timeTakenSec).toBeGreaterThanOrEqual(0);
    expect(r.timeTakenSec).toBeLessThan(5);
    expect(r.questions).toHaveLength(10);
    expect(r.questions[0]).toMatchObject({ isCorrect: true, correctIndex: expect.any(Number) });
    expect(r.questions[4].isCorrect).toBe(false);
    expect(r.questions[9]).toMatchObject({ selectedIndex: null, isCorrect: false });

    // The result page can be reloaded later.
    const again = await student.get(`/api/attempts/${a.id}/result`);
    expect(again.body.result).toEqual(r);
  });

  it('cannot be submitted twice', async () => {
    const a = await start(student);
    expect((await student.post(`/api/attempts/${a.id}/submit`)).status).toBe(200);

    const second = await student.post(`/api/attempts/${a.id}/submit`);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('ALREADY_SUBMITTED');
  });

  it('only one of many simultaneous submits succeeds', async () => {
    const a = await start(student);
    const results = await Promise.all(
      Array.from({ length: 10 }, () => student.post(`/api/attempts/${a.id}/submit`)),
    );
    const statuses = results.map((r) => r.status).sort();
    expect(statuses.filter((s) => s === 200)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(9);
  });

  it('rejects answers after submitting', async () => {
    const a = await start(student);
    await student.post(`/api/attempts/${a.id}/submit`);
    const res = await student
      .put(`/api/attempts/${a.id}/answers/${a.questions[0]!.id}`)
      .send({ selectedIndex: 0 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ALREADY_SUBMITTED');
  });

  it('starting again after submitting creates a new test', async () => {
    const first = await start(student);
    await student.post(`/api/attempts/${first.id}/submit`);
    const second = await student.post('/api/attempts');
    expect(second.status).toBe(201);
    expect(second.body.attempt.id).not.toBe(first.id);
  });

  it('caps time taken at the limit and marks a late submit as timed out', async () => {
    const a = await start(student);
    await ageAttempt(a.id, DURATION_SEC + 2); // expired, but within grace
    const res = await student.post(`/api/attempts/${a.id}/submit`);
    expect(res.status).toBe(200);
    expect(res.body.result.timedOut).toBe(true);
    expect(res.body.result.timeTakenSec).toBe(DURATION_SEC);
  });
});

describe('auto-submit when the browser was closed', () => {
  it('finalizes an expired test the next time the student opens the app', async () => {
    const a = await start(student);
    const q = a.questions[0]!;
    await student
      .put(`/api/attempts/${a.id}/answers/${q.id}`)
      .send({ selectedIndex: await correctIndexOf(q.id) });
    await ageAttempt(a.id, DURATION_SEC + 60);

    const active = await student.get('/api/attempts/active');
    expect(active.body.attempt).toBeNull();

    const result = await student.get(`/api/attempts/${a.id}/result`);
    expect(result.status).toBe(200);
    expect(result.body.result).toMatchObject({
      score: 1,
      timedOut: true,
      timeTakenSec: DURATION_SEC,
    });
  });
});

describe('history', () => {
  it('lists only my submitted tests, newest first, with score, date and time taken', async () => {
    const first = await start(student);
    await student.post(`/api/attempts/${first.id}/submit`);
    const second = await start(student);
    await student.post(`/api/attempts/${second.id}/submit`);

    const other = await loginAs(app, 'student', 'other@test.com');
    const otherAttempt = await start(other);
    await other.post(`/api/attempts/${otherAttempt.id}/submit`);

    const res = await student.get('/api/attempts');
    expect(res.status).toBe(200);
    expect(res.body.attempts.map((x: { id: string }) => x.id)).toEqual([second.id, first.id]);
    expect(res.body.attempts[0]).toEqual({
      id: second.id,
      score: 0,
      total: 10,
      startedAt: expect.any(String),
      submittedAt: expect.any(String),
      timeTakenSec: expect.any(Number),
      timedOut: false,
    });
  });
});

describe('question snapshots', () => {
  it('admin edits and deletes do not change a test in progress or a past result', async () => {
    const a = await start(student);
    const q = a.questions[0]!;
    const original = await correctIndexOf(q.id);
    await student.put(`/api/attempts/${a.id}/answers/${q.id}`).send({ selectedIndex: original });

    await Question.updateOne(
      { _id: q.id },
      { $set: { text: 'Edited!', correctIndex: (original + 1) % 4 } },
    );
    expect((await student.get('/api/attempts/active')).body.attempt.questions[0].text).toBe(q.text);

    const submitted = await student.post(`/api/attempts/${a.id}/submit`);
    expect(submitted.body.result.questions[0]).toMatchObject({ text: q.text, isCorrect: true });

    await Question.deleteMany({});
    const later = await student.get(`/api/attempts/${a.id}/result`);
    expect(later.status).toBe(200);
    expect(later.body.result.questions).toHaveLength(10);
  });
});

describe('Attempt model', () => {
  it('excludes correct answers from queries by default', async () => {
    const a = await start(student);
    const plain = await Attempt.findById(a.id).lean();
    expect(plain!.questions[0]).not.toHaveProperty('correctIndex');
    const full = await Attempt.findById(a.id).select('+questions.correctIndex').lean();
    expect(full!.questions[0]!.correctIndex).toEqual(expect.any(Number));
  });
});
