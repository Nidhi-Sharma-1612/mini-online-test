import { OPTIONS_PER_QUESTION } from '@mot/shared';
import { Schema, type Types, model } from 'mongoose';

export const ATTEMPT_STATUSES = ['in_progress', 'submitted'] as const;
export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number];

/**
 * A snapshot of a question taken when the attempt starts. Admins can edit or
 * delete questions later without changing a test in progress or a past result.
 */
export interface AttemptQuestion {
  questionId: Types.ObjectId;
  text: string;
  options: string[];
  /** Excluded from queries by default, exactly like Question.correctIndex. */
  correctIndex?: number;
  selectedIndex: number | null;
}

export interface AttemptAttrs {
  user: Types.ObjectId;
  status: AttemptStatus;
  questions: AttemptQuestion[];
  startedAt: Date;
  /** The single source of truth for the timer. */
  expiresAt: Date;
  submittedAt: Date | null;
  score: number | null;
  total: number;
  timeTakenSec: number | null;
  timedOut: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const attemptQuestionSchema = new Schema<AttemptQuestion>(
  {
    questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
    text: { type: String, required: true },
    options: { type: [String], required: true },
    // SECURITY: never returned unless explicitly selected with
    // .select('+questions.correctIndex'), which only happens once submitted.
    correctIndex: { type: Number, required: true, select: false },
    selectedIndex: { type: Number, min: 0, max: OPTIONS_PER_QUESTION - 1, default: null },
  },
  { _id: false },
);

const attemptSchema = new Schema<AttemptAttrs>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ATTEMPT_STATUSES, default: 'in_progress', required: true },
    questions: { type: [attemptQuestionSchema], required: true },
    startedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    submittedAt: { type: Date, default: null },
    score: { type: Number, default: null },
    total: { type: Number, required: true },
    timeTakenSec: { type: Number, default: null },
    timedOut: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// A user can have at most ONE attempt in progress. This makes concurrent
// "start test" requests safe: the database itself rejects the second one.
attemptSchema.index(
  { user: 1 },
  { unique: true, partialFilterExpression: { status: 'in_progress' }, name: 'one_active_attempt' },
);
// History: a user's submitted attempts, newest first.
attemptSchema.index({ user: 1, submittedAt: -1 });

export const Attempt = model<AttemptAttrs>('Attempt', attemptSchema);
