import type { AdminQuestion, QuestionInput } from '@mot/shared';
import { AppError } from '../../lib/AppError.js';
import { Question, type QuestionDoc } from '../../models/Question.js';

export function toAdminQuestion(q: QuestionDoc): AdminQuestion {
  return {
    id: q.id,
    text: q.text,
    options: [...q.options],
    correctIndex: q.correctIndex,
    createdAt: q.createdAt.toISOString(),
    updatedAt: q.updatedAt.toISOString(),
  };
}

export async function listQuestions(): Promise<AdminQuestion[]> {
  const questions = await Question.find().select('+correctIndex').sort({ createdAt: -1 });
  return questions.map(toAdminQuestion);
}

export async function getQuestion(id: string): Promise<AdminQuestion> {
  const question = await Question.findById(id).select('+correctIndex');
  if (!question) throw AppError.notFound('Question not found');
  return toAdminQuestion(question);
}

export async function createQuestion(input: QuestionInput): Promise<AdminQuestion> {
  return toAdminQuestion(await Question.create(input));
}

export async function updateQuestion(id: string, input: QuestionInput): Promise<AdminQuestion> {
  const question = await Question.findByIdAndUpdate(id, input, {
    returnDocument: 'after',
    runValidators: true,
  }).select('+correctIndex');
  if (!question) throw AppError.notFound('Question not found');
  return toAdminQuestion(question);
}

export async function deleteQuestion(id: string): Promise<void> {
  // Hard delete is safe: attempts keep their own snapshot of each question,
  // so tests in progress and past results are unaffected.
  const deleted = await Question.findByIdAndDelete(id);
  if (!deleted) throw AppError.notFound('Question not found');
}
