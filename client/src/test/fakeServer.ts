import type { ActiveAttempt } from '@mot/shared';
import { mockFetch, student } from './utils';

interface Options {
  /** Milliseconds until the attempt expires (from "now"). */
  expiresInMs?: number;
  /** Start with an attempt already in progress. */
  active?: boolean;
  answers?: (number | null)[];
  /** Pretend the server's clock is this far ahead of the device's clock. */
  serverClockAheadMs?: number;
}

/** A small in-memory stand-in for the attempts API, faithful to its rules. */
export function fakeTestServer(opts: Options = {}) {
  const now = () => Date.now() + (opts.serverClockAheadMs ?? 0);
  const questions = Array.from({ length: 10 }, (_, i) => ({
    id: `q${i}`,
    text: `What is question ${i + 1}?`,
    options: [`Option A${i}`, `Option B${i}`, `Option C${i}`, `Option D${i}`],
  }));

  const state = {
    attempt: null as null | Omit<ActiveAttempt, 'serverNow'>,
    submitted: false,
    submitCalls: 0,
    saves: [] as { questionId: string; selectedIndex: number | null }[],
  };

  const create = () => {
    const startedAt = now();
    state.attempt = {
      id: 'att1',
      startedAt: new Date(startedAt).toISOString(),
      expiresAt: new Date(startedAt + (opts.expiresInMs ?? 600_000)).toISOString(),
      durationSec: 600,
      questions,
      answers: opts.answers ?? Array(10).fill(null),
    };
  };
  if (opts.active) create();

  const conflict = (code: string) => ({ status: 409, body: { error: { code, message: code } } });
  const view = () =>
    state.attempt ? { ...state.attempt, serverNow: new Date(now()).toISOString() } : null;

  const fetchSpy = mockFetch((url, init) => {
    const method = init?.method ?? 'GET';
    const path = new URL(url, 'http://x').pathname;

    if (path === '/api/auth/me') return { status: 200, body: { user: student } };
    if (method === 'GET' && path === '/api/attempts/active') {
      return { status: 200, body: { attempt: state.submitted ? null : view() } };
    }
    if (method === 'POST' && path === '/api/attempts') {
      if (!state.attempt || state.submitted) {
        state.submitted = false;
        create();
        return { status: 201, body: { attempt: view() } };
      }
      return { status: 200, body: { attempt: view() } };
    }
    const answer = path.match(/^\/api\/attempts\/att1\/answers\/(q\d+)$/);
    if (method === 'PUT' && answer) {
      if (state.submitted) return conflict('ALREADY_SUBMITTED');
      const { selectedIndex } = JSON.parse(String(init!.body));
      state.saves.push({ questionId: answer[1]!, selectedIndex });
      state.attempt!.answers[Number(answer[1]!.slice(1))] = selectedIndex;
      return { status: 204 };
    }
    if (method === 'POST' && path === '/api/attempts/att1/submit') {
      state.submitCalls++;
      if (state.submitted) return conflict('ALREADY_SUBMITTED');
      state.submitted = true;
      return { status: 200, body: { result: { id: 'att1', score: 1, total: 10, questions: [] } } };
    }
    if (method === 'GET' && path === '/api/attempts/att1/result') {
      return { status: 200, body: { result: { id: 'att1', score: 1, total: 10, questions: [] } } };
    }
    return { status: 404, body: { error: { code: 'NOT_FOUND', message: path } } };
  });

  return { state, fetchSpy };
}
