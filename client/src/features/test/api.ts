import type { ActiveAttempt, AttemptResult } from '@mot/shared';
import { api } from '../../lib/api';

/**
 * An attempt plus the difference between the server's clock and this device's
 * clock. The countdown uses it, so a wrong phone clock can't change the time left.
 */
export type ClockedAttempt = ActiveAttempt & { clockOffsetMs: number };

/** Estimates the clock offset using the midpoint of the request (cancels out latency). */
async function withClock(request: () => Promise<ActiveAttempt | null>) {
  const sentAt = Date.now();
  const attempt = await request();
  const receivedAt = Date.now();
  if (!attempt) return null;
  const clockOffsetMs = Date.parse(attempt.serverNow) - (sentAt + receivedAt) / 2;
  return { ...attempt, clockOffsetMs };
}

export const fetchActiveAttempt = () =>
  withClock(() =>
    api.get<{ attempt: ActiveAttempt | null }>('/attempts/active').then((r) => r.attempt),
  );

export const startAttempt = async (): Promise<ClockedAttempt> =>
  (await withClock(() =>
    api.post<{ attempt: ActiveAttempt }>('/attempts').then((r) => r.attempt),
  ))!;

export const saveAnswer = (attemptId: string, questionId: string, selectedIndex: number | null) =>
  api.put<void>(`/attempts/${attemptId}/answers/${questionId}`, { selectedIndex });

export const submitAttempt = (attemptId: string) =>
  api.post<{ result: AttemptResult }>(`/attempts/${attemptId}/submit`).then((r) => r.result);
