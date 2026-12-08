import { randomInt } from 'node:crypto';
import type { ActiveAttempt, AttemptResult, AttemptSummary } from '@mot/shared';
import type { PipelineStage } from 'mongoose';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/AppError.js';
import { Attempt } from '../../models/Attempt.js';
import { Question } from '../../models/Question.js';
import { toActiveAttempt, toAttemptResult, toAttemptSummary } from './attempts.mapper.js';

/** Answers that arrive this long after expiry are still accepted (network latency). */
export const ANSWER_GRACE_MS = 5_000;
/** A submit this close to expiry counts as the timer running out. */
const TIMED_OUT_TOLERANCE_MS = 2_000;

const isDuplicateKey = (err: unknown) =>
  typeof err === 'object' && err !== null && 'code' in err && err.code === 11000;

/**
 * Update pipeline that submits an attempt AND scores it in a single atomic
 * database operation. Scoring happens inside MongoDB from the stored answers,
 * so there is no window where answers change between scoring and submitting.
 */
function finalizePipeline(now: Date): PipelineStage[] {
  return [
    {
      $set: {
        status: 'submitted',
        // Time spent can never exceed the limit, even if submitted late.
        submittedAt: { $min: [now, '$expiresAt'] },
        timedOut: { $gte: [now, { $subtract: ['$expiresAt', TIMED_OUT_TOLERANCE_MS] }] },
        score: {
          $size: {
            $filter: {
              input: '$questions',
              as: 'q',
              cond: {
                $and: [
                  { $ne: ['$$q.selectedIndex', null] },
                  { $eq: ['$$q.selectedIndex', '$$q.correctIndex'] },
                ],
              },
            },
          },
        },
      },
    },
    {
      $set: {
        timeTakenSec: {
          $round: [{ $divide: [{ $subtract: ['$submittedAt', '$startedAt'] }, 1000] }, 0],
        },
      },
    },
  ] as PipelineStage[];
}

/**
 * Submits any of the user's attempts whose time ran out (plus grace). Called
 * lazily whenever the user touches their attempts, so an attempt is finalized
 * even if the browser was closed and never sent a submit.
 */
export async function finalizeExpired(userId: string): Promise<void> {
  const now = new Date();
  await Attempt.updateMany(
    {
      user: userId,
      status: 'in_progress',
      expiresAt: { $lt: new Date(now.getTime() - ANSWER_GRACE_MS) },
    },
    finalizePipeline(now),
    { updatePipeline: true },
  );
}

/** Unbiased random sample using a cryptographic RNG (partial Fisher–Yates). */
function sample<T>(items: T[], n: number): T[] {
  const arr = [...items];
  for (let i = 0; i < n; i++) {
    const j = i + randomInt(arr.length - i);
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr.slice(0, n);
}

async function pickQuestions(count: number) {
  const ids = await Question.find({}, { _id: 1 }).lean();
  if (ids.length < count) {
    throw new AppError(
      503,
      'NOT_ENOUGH_QUESTIONS',
      `The test needs ${count} questions but only ${ids.length} exist. Ask an admin to add more.`,
    );
  }
  const chosen = sample(ids, count).map((q) => q._id);
  const docs = await Question.find({ _id: { $in: chosen } })
    .select('+correctIndex')
    .lean();
  const byId = new Map(docs.map((d) => [d._id.toString(), d]));
  const ordered = chosen.map((id) => byId.get(id.toString())).filter((d) => d !== undefined);
  if (ordered.length < count) {
    // A question was deleted between the two queries. Extremely rare; let the client retry.
    throw new AppError(503, 'QUESTIONS_CHANGED', 'Questions changed, please try again');
  }
  return ordered;
}

async function findActive(userId: string) {
  return Attempt.findOne({ user: userId, status: 'in_progress' }).lean();
}

/**
 * Starts a test, or resumes the one already in progress. Resuming returns the
 * same questions, answers and expiresAt, so a refresh never resets the timer.
 */
export async function startOrResume(
  userId: string,
): Promise<{ attempt: ActiveAttempt; created: boolean }> {
  await finalizeExpired(userId);

  const existing = await findActive(userId);
  if (existing) return { attempt: toActiveAttempt(existing), created: false };

  const questions = await pickQuestions(env.QUESTIONS_PER_TEST);
  const startedAt = new Date();
  try {
    await Attempt.create({
      user: userId,
      startedAt,
      expiresAt: new Date(startedAt.getTime() + env.TEST_DURATION_SEC * 1000),
      total: questions.length,
      questions: questions.map((q) => ({
        questionId: q._id,
        text: q.text,
        options: q.options,
        correctIndex: q.correctIndex,
        selectedIndex: null,
      })),
    });
  } catch (err) {
    // Another request started a test at the same moment and won the race on
    // the one_active_attempt index. Resume that one instead of failing.
    if (!isDuplicateKey(err)) throw err;
  }

  const active = await findActive(userId);
  if (!active) throw new Error('Attempt missing right after creation');
  return { attempt: toActiveAttempt(active), created: true };
}

export async function getActive(userId: string): Promise<ActiveAttempt | null> {
  await finalizeExpired(userId);
  const active = await findActive(userId);
  return active ? toActiveAttempt(active) : null;
}

export async function saveAnswer(
  userId: string,
  attemptId: string,
  questionId: string,
  selectedIndex: number | null,
): Promise<void> {
  const now = Date.now();
  // One atomic, conditional update: it only succeeds if the attempt belongs to
  // this user, is still in progress, hasn't expired and contains the question.
  const res = await Attempt.updateOne(
    {
      _id: attemptId,
      user: userId,
      status: 'in_progress',
      expiresAt: { $gt: new Date(now - ANSWER_GRACE_MS) },
      'questions.questionId': questionId,
    },
    { $set: { 'questions.$.selectedIndex': selectedIndex } },
  );
  if (res.matchedCount === 1) return;

  // The update didn't apply. Work out why, to give a useful error.
  const attempt = await Attempt.findOne({ _id: attemptId, user: userId }).lean();
  if (!attempt) throw AppError.notFound('Attempt not found');
  if (attempt.status === 'submitted') {
    throw AppError.conflict('This test has already been submitted', 'ALREADY_SUBMITTED');
  }
  if (attempt.expiresAt.getTime() <= now - ANSWER_GRACE_MS) {
    await finalizeExpired(userId);
    throw AppError.conflict('Time is up. Your test has been submitted.', 'TIME_UP');
  }
  throw AppError.notFound('Question is not part of this test');
}

/**
 * Submits an attempt exactly once. The filter only matches an attempt that is
 * still in_progress, and MongoDB applies the update atomically, so if two
 * submits race, exactly one matches and the other gets a 409.
 */
export async function submit(userId: string, attemptId: string): Promise<AttemptResult> {
  const submitted = await Attempt.findOneAndUpdate(
    { _id: attemptId, user: userId, status: 'in_progress' },
    finalizePipeline(new Date()),
    { returnDocument: 'after', updatePipeline: true },
  )
    .select('+questions.correctIndex')
    .lean();

  if (submitted) return toAttemptResult(submitted);

  if (await Attempt.exists({ _id: attemptId, user: userId })) {
    throw AppError.conflict('This test has already been submitted', 'ALREADY_SUBMITTED');
  }
  throw AppError.notFound('Attempt not found');
}

export async function getResult(userId: string, attemptId: string): Promise<AttemptResult> {
  await finalizeExpired(userId);

  // status: 'submitted' is part of the query itself, so answers can only ever
  // be loaded for a finished attempt.
  const attempt = await Attempt.findOne({ _id: attemptId, user: userId, status: 'submitted' })
    .select('+questions.correctIndex')
    .lean();
  if (attempt) return toAttemptResult(attempt);

  if (await Attempt.exists({ _id: attemptId, user: userId })) {
    throw AppError.conflict('Submit the test to see the results', 'NOT_SUBMITTED');
  }
  throw AppError.notFound('Attempt not found');
}

export async function getHistory(userId: string): Promise<AttemptSummary[]> {
  await finalizeExpired(userId);
  const attempts = await Attempt.find({ user: userId, status: 'submitted' })
    .sort({ submittedAt: -1 })
    .limit(100)
    .lean();
  return attempts.map(toAttemptSummary);
}
