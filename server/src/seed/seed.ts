import { questionInputSchema } from '@mot/shared';
import { hashPassword } from '../lib/password.js';
import { Question } from '../models/Question.js';
import { User } from '../models/User.js';
import { DEMO_USERS, SEED_QUESTIONS } from './data.js';

export interface SeedResult {
  users: number;
  questionsCreated: number;
  questionsUpdated: number;
}

/**
 * Idempotent: safe to run any number of times.
 * - Demo users are upserted by email (their passwords are reset to the demo ones).
 * - Questions are upserted by text, so re-running never creates duplicates and
 *   questions added by an admin are left alone.
 */
export async function seed(): Promise<SeedResult> {
  for (const u of DEMO_USERS) {
    await User.updateOne(
      { email: u.email },
      {
        $set: {
          name: u.name,
          role: u.role,
          passwordHash: await hashPassword(u.password),
        },
      },
      { upsert: true, runValidators: true },
    );
  }

  let questionsCreated = 0;
  let questionsUpdated = 0;
  for (const raw of SEED_QUESTIONS) {
    // Same validation the admin API uses, so seed data can't be malformed.
    const q = questionInputSchema.parse(raw);
    const existing = await Question.findOne({ text: q.text }).select('+correctIndex');
    if (!existing) {
      await Question.create(q);
      questionsCreated++;
    } else if (
      existing.correctIndex !== q.correctIndex ||
      existing.options.join('\u0000') !== q.options.join('\u0000')
    ) {
      existing.set({ options: q.options, correctIndex: q.correctIndex });
      await existing.save();
      questionsUpdated++;
    }
  }

  return { users: DEMO_USERS.length, questionsCreated, questionsUpdated };
}
