import { z } from 'zod';
import { OPTIONS_PER_QUESTION } from './constants.js';
import type { StudentQuestion } from './questions.js';

export const saveAnswerSchema = z.object({
  /** null clears the answer. */
  selectedIndex: z
    .number()
    .int()
    .min(0)
    .max(OPTIONS_PER_QUESTION - 1)
    .nullable(),
});
export type SaveAnswerInput = z.infer<typeof saveAnswerSchema>;

/**
 * An attempt in progress, as the student sees it. Contains NO correct answers.
 * The countdown is derived from expiresAt and serverNow, never from a client timer.
 */
export interface ActiveAttempt {
  id: string;
  startedAt: string;
  expiresAt: string;
  /** Server clock at response time, so the client can correct for clock skew. */
  serverNow: string;
  durationSec: number;
  questions: StudentQuestion[];
  /** Selected option per question (same order as questions), null if unanswered. */
  answers: (number | null)[];
}

export interface ResultQuestion extends StudentQuestion {
  selectedIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
}

export interface AttemptSummary {
  id: string;
  score: number;
  total: number;
  startedAt: string;
  submittedAt: string;
  timeTakenSec: number;
  /** True if the attempt was finalized because time ran out. */
  timedOut: boolean;
}

/** Only available after the attempt has been submitted. */
export interface AttemptResult extends AttemptSummary {
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  questions: ResultQuestion[];
}
