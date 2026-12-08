import { z } from 'zod';
import { OPTIONS_PER_QUESTION } from './constants.js';

export const questionInputSchema = z
  .object({
    text: z
      .string()
      .trim()
      .min(5, 'Question must be at least 5 characters')
      .max(500, 'Question must be at most 500 characters'),
    options: z
      .array(
        z
          .string()
          .trim()
          .min(1, 'Option cannot be empty')
          .max(200, 'Option must be at most 200 characters'),
      )
      .length(OPTIONS_PER_QUESTION, `Exactly ${OPTIONS_PER_QUESTION} options are required`),
    correctIndex: z
      .number()
      .int()
      .min(0)
      .max(OPTIONS_PER_QUESTION - 1, 'Choose which option is correct'),
  })
  .refine((q) => new Set(q.options.map((o) => o.toLowerCase())).size === q.options.length, {
    path: ['options'],
    message: 'Options must be different from each other',
  });

export type QuestionInput = z.infer<typeof questionInputSchema>;

/** What a student sees during a test. Deliberately has no correctIndex. */
export interface StudentQuestion {
  id: string;
  text: string;
  options: string[];
}

/** What an admin sees. Only ever sent by admin-only routes. */
export interface AdminQuestion extends StudentQuestion {
  correctIndex: number;
  createdAt: string;
  updatedAt: string;
}
