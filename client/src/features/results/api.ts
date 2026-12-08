import type { AttemptResult, AttemptSummary } from '@mot/shared';
import { api } from '../../lib/api';

export const fetchResult = (attemptId: string) =>
  api.get<{ result: AttemptResult }>(`/attempts/${attemptId}/result`).then((r) => r.result);

export const fetchHistory = () =>
  api.get<{ attempts: AttemptSummary[] }>('/attempts').then((r) => r.attempts);
