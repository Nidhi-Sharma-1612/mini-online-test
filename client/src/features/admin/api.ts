import type { AdminQuestion, QuestionInput } from '@mot/shared';
import { api } from '../../lib/api';

const BASE = '/admin/questions';

export const listQuestions = () =>
  api.get<{ questions: AdminQuestion[] }>(BASE).then((r) => r.questions);

export const getQuestion = (id: string) =>
  api.get<{ question: AdminQuestion }>(`${BASE}/${id}`).then((r) => r.question);

export const createQuestion = (input: QuestionInput) =>
  api.post<{ question: AdminQuestion }>(BASE, input).then((r) => r.question);

export const updateQuestion = (id: string, input: QuestionInput) =>
  api.put<{ question: AdminQuestion }>(`${BASE}/${id}`, input).then((r) => r.question);

export const deleteQuestion = (id: string) => api.delete<void>(`${BASE}/${id}`);
