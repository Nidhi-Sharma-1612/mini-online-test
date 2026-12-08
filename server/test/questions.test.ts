import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Question } from '../src/models/Question.js';
import { loginAs } from './helpers/auth.js';

const app = createApp();
const BASE = '/api/admin/questions';
const validQuestion = {
  text: 'What does the M in MERN stand for?',
  options: ['MySQL', 'MongoDB', 'Mocha', 'Markdown'],
  correctIndex: 1,
};

type Agent = Awaited<ReturnType<typeof loginAs>>;

describe('Question model', () => {
  it('never returns correctIndex unless explicitly selected', async () => {
    await Question.create(validQuestion);

    const plain = await Question.findOne().lean();
    expect(plain).not.toHaveProperty('correctIndex');

    const withAnswer = await Question.findOne().select('+correctIndex').lean();
    expect(withAnswer?.correctIndex).toBe(1);
  });
});

describe('admin questions API: access control', () => {
  it('returns 401 without a session', async () => {
    expect((await request(app).get(BASE)).status).toBe(401);
    expect((await request(app).post(BASE).send(validQuestion)).status).toBe(401);
  });

  it('returns 403 for a student on every route, and changes nothing', async () => {
    const student = await loginAs(app, 'student');
    const q = await Question.create(validQuestion);

    const responses = await Promise.all([
      student.get(BASE),
      student.get(`${BASE}/${q.id}`),
      student.post(BASE).send(validQuestion),
      student.put(`${BASE}/${q.id}`).send(validQuestion),
      student.delete(`${BASE}/${q.id}`),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(403);
      expect(JSON.stringify(res.body)).not.toContain('correctIndex');
    }
    expect(await Question.countDocuments()).toBe(1);
  });
});

describe('admin questions API: CRUD', () => {
  let admin: Agent;
  beforeEach(async () => {
    admin = await loginAs(app, 'admin');
  });

  it('creates a question and returns it with the answer', async () => {
    const res = await admin.post(BASE).send({ ...validQuestion, text: '  Padded text?  ' });
    expect(res.status).toBe(201);
    expect(res.body.question).toMatchObject({
      id: expect.any(String),
      text: 'Padded text?',
      options: validQuestion.options,
      correctIndex: 1,
    });
  });

  it('lists questions newest first, including answers', async () => {
    await admin.post(BASE).send(validQuestion);
    await admin.post(BASE).send({ ...validQuestion, text: 'Second question?' });

    const res = await admin.get(BASE);
    expect(res.status).toBe(200);
    expect(res.body.questions).toHaveLength(2);
    expect(res.body.questions[0].text).toBe('Second question?');
    expect(res.body.questions[0].correctIndex).toBe(1);
  });

  it('gets, updates and deletes a question', async () => {
    const { id } = (await admin.post(BASE).send(validQuestion)).body.question;

    expect((await admin.get(`${BASE}/${id}`)).body.question.id).toBe(id);

    const updated = await admin
      .put(`${BASE}/${id}`)
      .send({ ...validQuestion, text: 'Edited question?', correctIndex: 3 });
    expect(updated.status).toBe(200);
    expect(updated.body.question).toMatchObject({ text: 'Edited question?', correctIndex: 3 });

    expect((await admin.delete(`${BASE}/${id}`)).status).toBe(204);
    expect((await admin.get(`${BASE}/${id}`)).status).toBe(404);
    expect((await admin.delete(`${BASE}/${id}`)).status).toBe(404);
  });

  it('returns 404 for an unknown id and 400 for a malformed one', async () => {
    const missing = '0123456789abcdef01234567';
    expect((await admin.get(`${BASE}/${missing}`)).status).toBe(404);
    expect((await admin.put(`${BASE}/${missing}`).send(validQuestion)).status).toBe(404);
    expect((await admin.get(`${BASE}/not-an-id`)).status).toBe(400);
  });

  it.each([
    ['too few options', { ...validQuestion, options: ['A', 'B', 'C'] }],
    ['an empty option', { ...validQuestion, options: ['A', 'B', ' ', 'D'] }],
    ['duplicate options', { ...validQuestion, options: ['A', 'b', 'B', 'C'] }],
    ['correctIndex out of range', { ...validQuestion, correctIndex: 4 }],
    ['correctIndex missing', { text: validQuestion.text, options: validQuestion.options }],
    ['text too short', { ...validQuestion, text: 'Hi' }],
  ])('rejects %s with 400', async (_label, body) => {
    const res = await admin.post(BASE).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.details.length).toBeGreaterThan(0);
    expect(await Question.countDocuments()).toBe(0);
  });
});
