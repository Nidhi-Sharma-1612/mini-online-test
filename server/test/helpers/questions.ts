import { Question } from '../../src/models/Question.js';

/** Creates n questions. Question i has text "Question i?" and correctIndex i % 4. */
export async function createQuestions(n: number) {
  return Question.insertMany(
    Array.from({ length: n }, (_, i) => ({
      text: `Question ${i}?`,
      options: [`A${i}`, `B${i}`, `C${i}`, `D${i}`],
      correctIndex: i % 4,
    })),
  );
}

/** Looks up the real correct answer for a question id (test-only, server-side). */
export async function correctIndexOf(questionId: string): Promise<number> {
  const q = await Question.findById(questionId).select('+correctIndex').lean();
  return q!.correctIndex;
}
