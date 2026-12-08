import type { AttemptResult, AttemptSummary } from '@mot/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockFetch, renderApp, student } from '../../test/utils';

const q = (i: number, selectedIndex: number | null, correctIndex: number) => ({
  id: `q${i}`,
  text: `Question text ${i}?`,
  options: [`A${i}`, `B${i}`, `C${i}`, `D${i}`],
  selectedIndex,
  correctIndex,
  isCorrect: selectedIndex === correctIndex,
});

const result: AttemptResult = {
  id: 'att1',
  score: 2,
  total: 4,
  correctCount: 2,
  wrongCount: 1,
  unansweredCount: 1,
  startedAt: '2026-12-08T10:00:00.000Z',
  submittedAt: '2026-12-08T10:04:05.000Z',
  timeTakenSec: 245,
  timedOut: false,
  questions: [q(0, 1, 1), q(1, 2, 2), q(2, 0, 3), q(3, null, 1)],
};

function serve(routes: Record<string, { status: number; body?: unknown }>) {
  return mockFetch((url) => {
    const path = new URL(url, 'http://x').pathname;
    if (path === '/api/auth/me') return { status: 200, body: { user: student } };
    return (
      routes[path] ?? { status: 404, body: { error: { code: 'NOT_FOUND', message: 'Not found' } } }
    );
  });
}

describe('Result page', () => {
  it('shows the score, right/wrong counts and time taken', async () => {
    serve({ '/api/attempts/att1/result': { status: 200, body: { result } } });
    renderApp('/results/att1');

    expect(await screen.findByRole('heading', { name: 'Your result' })).toBeInTheDocument();
    expect(screen.getByText('2/4')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    const stats = (label: string) => screen.getByText(label, { selector: 'dt' }).nextElementSibling;
    expect(stats('Correct')).toHaveTextContent('2');
    expect(stats('Wrong')).toHaveTextContent('1');
    expect(stats('Unanswered')).toHaveTextContent('1');
    expect(stats('Time taken')).toHaveTextContent('4 min 5 sec');
  });

  it('shows each question with your answer and the correct answer', async () => {
    serve({ '/api/attempts/att1/result': { status: 200, body: { result } } });
    renderApp('/results/att1');
    const items = await screen.findAllByRole('listitem', { name: undefined });
    const review = items.filter((li) => li.classList.contains('review-item'));
    expect(review).toHaveLength(4);

    // Wrong answer: picked A, correct is D.
    const wrong = review[2]!;
    expect(within(wrong).getByText('Wrong')).toBeInTheDocument();
    expect(within(wrong).getByText('A2').parentElement).toHaveTextContent('✗ Your answer');
    expect(within(wrong).getByText('D2').parentElement).toHaveTextContent('✓ Correct answer');

    // Unanswered still reveals the correct answer.
    const unanswered = review[3]!;
    expect(within(unanswered).getByText('Not answered')).toBeInTheDocument();
    expect(within(unanswered).getByText('B3').parentElement).toHaveTextContent('✓ Correct answer');
  });

  it('filters questions by outcome', async () => {
    serve({ '/api/attempts/att1/result': { status: 200, body: { result } } });
    renderApp('/results/att1');
    await userEvent.click(await screen.findByRole('button', { name: 'Wrong (1)' }));
    expect(screen.getByText('Question text 2?')).toBeInTheDocument();
    expect(screen.queryByText('Question text 0?')).not.toBeInTheDocument();
  });

  it('says when the test was submitted automatically', async () => {
    serve({
      '/api/attempts/att1/result': { status: 200, body: { result: { ...result, timedOut: true } } },
    });
    renderApp('/results/att1');
    expect(await screen.findByText(/submitted automatically/)).toBeInTheDocument();
  });

  it('explains that a test in progress has no result yet', async () => {
    serve({
      '/api/attempts/att1/result': {
        status: 409,
        body: { error: { code: 'NOT_SUBMITTED', message: 'Submit the test to see the results' } },
      },
    });
    renderApp('/results/att1');
    expect(
      await screen.findByRole('heading', { name: 'This test is still in progress' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the test' })).toHaveAttribute('href', '/test');
  });

  it('handles an unknown result', async () => {
    serve({});
    renderApp('/results/0123456789abcdef01234567');
    expect(await screen.findByRole('heading', { name: 'Result not found' })).toBeInTheDocument();
  });
});

describe('History page', () => {
  const attempts: AttemptSummary[] = [
    {
      id: 'a2',
      score: 8,
      total: 10,
      startedAt: '2026-12-08T11:00:00Z',
      submittedAt: '2026-12-08T11:06:00Z',
      timeTakenSec: 360,
      timedOut: false,
    },
    {
      id: 'a1',
      score: 4,
      total: 10,
      startedAt: '2026-12-07T09:00:00Z',
      submittedAt: '2026-12-07T09:10:00Z',
      timeTakenSec: 600,
      timedOut: true,
    },
  ];

  it('lists past attempts with score, date and time taken, linking to each result', async () => {
    serve({ '/api/attempts': { status: 200, body: { attempts } } });
    renderApp('/history');

    const list = await screen.findByRole('list', { name: /Past attempts/ });
    const links = within(list).getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute('href', '/results/a2');
    expect(links[0]).toHaveTextContent('Score 8/10');
    expect(links[0]).toHaveTextContent('6 min');
    expect(links[0]).toHaveTextContent('2026');
    expect(links[1]).toHaveTextContent('Time ran out');
  });

  it('shows summary stats', async () => {
    serve({ '/api/attempts': { status: 200, body: { attempts } } });
    renderApp('/history');
    const stat = async (label: string) =>
      (await screen.findByText(label, { selector: 'dt' })).nextElementSibling;
    expect(await stat('Attempts')).toHaveTextContent('2');
    expect(await stat('Best score')).toHaveTextContent('80%');
    expect(await stat('Average')).toHaveTextContent('60%');
  });

  it('has a helpful empty state', async () => {
    serve({ '/api/attempts': { status: 200, body: { attempts: [] } } });
    renderApp('/history');
    expect(await screen.findByRole('heading', { name: 'No attempts yet' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Take your first test' })).toHaveAttribute('href', '/');
  });
});
