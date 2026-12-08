import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { ApiError } from '../../lib/api';
import { queryKeys } from '../../lib/queryKeys';
import * as testApi from './api';
import type { ClockedAttempt } from './api';

export const SAVE_ANSWER_KEY = ['saveAnswer'] as const;

/** The server says this attempt can no longer change (already submitted / time up). */
export const isAttemptClosed = (err: unknown) =>
  err instanceof ApiError &&
  err.status === 409 &&
  (err.code === 'ALREADY_SUBMITTED' || err.code === 'TIME_UP');

const isRetryable = (err: unknown) =>
  !(err instanceof ApiError) || err.status === 0 || err.status >= 500;

export function useActiveAttempt() {
  return useQuery({
    queryKey: queryKeys.activeAttempt,
    queryFn: testApi.fetchActiveAttempt,
    // Always ask the server when the page mounts: it owns the timer and answers.
    staleTime: 0,
  });
}

export function useStartAttempt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: testApi.startAttempt,
    onSuccess: (attempt) => qc.setQueryData(queryKeys.activeAttempt, attempt),
  });
}

interface SaveVars {
  questionId: string;
  index: number;
  selectedIndex: number | null;
}

/**
 * Saves an answer to the server immediately, updating the UI optimistically.
 * All saves for one attempt share a scope, so they run strictly in order:
 * quickly clicking A then B can never end with A saved.
 */
export function useSaveAnswer(attemptId: string, onClosed: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: SAVE_ANSWER_KEY,
    scope: { id: `answers-${attemptId}` },
    mutationFn: ({ questionId, selectedIndex }: SaveVars) =>
      testApi.saveAnswer(attemptId, questionId, selectedIndex),
    onMutate: async ({ index, selectedIndex }) => {
      await qc.cancelQueries({ queryKey: queryKeys.activeAttempt });
      qc.setQueryData<ClockedAttempt | null>(queryKeys.activeAttempt, (prev) =>
        prev
          ? { ...prev, answers: prev.answers.map((a, i) => (i === index ? selectedIndex : a)) }
          : prev,
      );
    },
    onError: (err) => {
      if (isAttemptClosed(err)) onClosed();
      // Otherwise re-sync with the server so the screen shows what was really saved.
      else void qc.invalidateQueries({ queryKey: queryKeys.activeAttempt });
    },
    retry: (count, err) => count < 3 && isRetryable(err),
    retryDelay: (attempt) => 500 * 2 ** attempt,
  });
}

/** Resolves once no answer saves are in flight (or after a timeout). */
function waitForPendingSaves(qc: QueryClient, timeoutMs = 8000): Promise<void> {
  if (qc.isMutating({ mutationKey: SAVE_ANSWER_KEY }) === 0) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      unsubscribe();
      resolve();
    };
    const timer = setTimeout(done, timeoutMs);
    const unsubscribe = qc.getMutationCache().subscribe(() => {
      if (qc.isMutating({ mutationKey: SAVE_ANSWER_KEY }) === 0) done();
    });
  });
}

/**
 * Submits the attempt and opens the result page. A 409 (already submitted or
 * time up) also goes to the result page: the attempt is finished either way.
 */
export function useSubmitAttempt(attemptId: string) {
  const qc = useQueryClient();
  const navigate = useNavigate();

  const leaveTest = async () => {
    await navigate(`/results/${attemptId}`, { replace: true });
    qc.removeQueries({ queryKey: queryKeys.activeAttempt });
    void qc.invalidateQueries({ queryKey: queryKeys.history });
  };

  const mutation = useMutation({
    mutationKey: ['submitAttempt', attemptId],
    mutationFn: async () => {
      // Make sure the last answer clicked before submitting reaches the server.
      await waitForPendingSaves(qc);
      return testApi.submitAttempt(attemptId);
    },
    onSuccess: (result) => {
      qc.setQueryData(queryKeys.result(attemptId), result);
      return leaveTest();
    },
    onError: (err) => {
      if (isAttemptClosed(err)) return leaveTest();
    },
    retry: (count, err) => count < 2 && isRetryable(err),
  });

  return { ...mutation, leaveTest };
}
