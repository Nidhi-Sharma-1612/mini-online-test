import type { ActiveAttempt, AttemptResult, AttemptSummary } from '@mot/shared';
import type { Types } from 'mongoose';
import type { AttemptAttrs } from '../../models/Attempt.js';

type AttemptLean = AttemptAttrs & { _id: Types.ObjectId };

/**
 * Builds the response field by field. correctIndex is never copied, so even if
 * a query accidentally loaded it, it could not reach the student.
 */
export function toActiveAttempt(a: AttemptLean): ActiveAttempt {
  return {
    id: a._id.toString(),
    startedAt: a.startedAt.toISOString(),
    expiresAt: a.expiresAt.toISOString(),
    serverNow: new Date().toISOString(),
    durationSec: Math.round((a.expiresAt.getTime() - a.startedAt.getTime()) / 1000),
    questions: a.questions.map((q) => ({
      id: q.questionId.toString(),
      text: q.text,
      options: [...q.options],
    })),
    answers: a.questions.map((q) => q.selectedIndex ?? null),
  };
}

export function toAttemptSummary(a: AttemptLean): AttemptSummary {
  return {
    id: a._id.toString(),
    score: a.score ?? 0,
    total: a.total,
    startedAt: a.startedAt.toISOString(),
    submittedAt: (a.submittedAt ?? a.expiresAt).toISOString(),
    timeTakenSec: a.timeTakenSec ?? 0,
    timedOut: a.timedOut,
  };
}

/** Only call this for a SUBMITTED attempt loaded with +questions.correctIndex. */
export function toAttemptResult(a: AttemptLean): AttemptResult {
  const questions = a.questions.map((q) => {
    if (q.correctIndex === undefined) throw new Error('correctIndex was not loaded');
    const selectedIndex = q.selectedIndex ?? null;
    return {
      id: q.questionId.toString(),
      text: q.text,
      options: [...q.options],
      selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect: selectedIndex === q.correctIndex,
    };
  });
  const correctCount = questions.filter((q) => q.isCorrect).length;
  const unansweredCount = questions.filter((q) => q.selectedIndex === null).length;

  return {
    ...toAttemptSummary(a),
    correctCount,
    wrongCount: questions.length - correctCount - unansweredCount,
    unansweredCount,
    questions,
  };
}
