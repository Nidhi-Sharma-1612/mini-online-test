import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { fakeTestServer } from '../../test/fakeServer';
import { renderApp } from '../../test/utils';

beforeEach(() => sessionStorage.clear());

const timerText = () => screen.getByRole('timer').textContent;

describe('Dashboard', () => {
  it('starts a new test and opens it', async () => {
    fakeTestServer();
    const { router } = renderApp('/');
    await userEvent.click(await screen.findByRole('button', { name: 'Start test' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/test'));
    expect(await screen.findByText('What is question 1?')).toBeInTheDocument();
  });

  it('offers to resume a test in progress with the time left', async () => {
    fakeTestServer({
      active: true,
      expiresInMs: 4 * 60_000,
      answers: [1, 2, null, null, null, null, null, null, null, null],
    });
    renderApp('/');
    expect(await screen.findByText('You have a test in progress')).toBeInTheDocument();
    expect(screen.getByText(/2 of 10/)).toBeInTheDocument();
    expect(screen.getByText(/0[34]:[0-9]{2}/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Resume test' })).toHaveAttribute('href', '/test');
  });
});

describe('Test page', () => {
  it('redirects home when no test is in progress', async () => {
    fakeTestServer();
    const { router } = renderApp('/test');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('shows one question at a time with Previous/Next', async () => {
    fakeTestServer({ active: true });
    renderApp('/test');
    expect(await screen.findByText('What is question 1?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '← Previous' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Next →' }));
    expect(screen.getByText('What is question 2?')).toBeInTheDocument();
    expect(screen.queryByText('What is question 1?')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '← Previous' }));
    expect(screen.getByText('What is question 1?')).toBeInTheDocument();
  });

  it('saves an answer right away and marks it answered in the panel', async () => {
    const { state } = fakeTestServer({ active: true });
    renderApp('/test');
    await userEvent.click(await screen.findByRole('radio', { name: /Option C0/ }));

    expect(screen.getByRole('radio', { name: /Option C0/ })).toBeChecked();
    await waitFor(() => expect(state.saves).toEqual([{ questionId: 'q0', selectedIndex: 2 }]));
    expect(screen.getByRole('button', { name: 'Question 1, answered' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Question 2, not answered' })).toBeInTheDocument();
    expect(await screen.findByText(/1\/10 answered/)).toBeInTheDocument();
  });

  it('can clear an answer', async () => {
    const { state } = fakeTestServer({ active: true });
    renderApp('/test');
    await userEvent.click(await screen.findByRole('radio', { name: /Option A0/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Clear answer' }));
    await waitFor(() =>
      expect(state.saves.at(-1)).toEqual({ questionId: 'q0', selectedIndex: null }),
    );
    expect(screen.getByRole('button', { name: 'Question 1, not answered' })).toBeInTheDocument();
  });

  it('jumps to a question from the panel', async () => {
    fakeTestServer({ active: true });
    renderApp('/test');
    const panel = await screen.findByRole('list', { name: 'Questions' });
    await userEvent.click(within(panel).getByRole('button', { name: 'Question 7, not answered' }));
    expect(screen.getByText('What is question 7?')).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: 'Question 7, not answered' })).toHaveAttribute(
      'aria-current',
      'step',
    );
  });

  it('restores answers, the current question and the remaining time after a refresh', async () => {
    const { state } = fakeTestServer({ active: true, expiresInMs: 3 * 60_000 });
    const first = renderApp('/test');
    await userEvent.click(await screen.findByRole('radio', { name: /Option B0/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Next →' }));
    await userEvent.click(screen.getByRole('button', { name: 'Next →' }));
    await waitFor(() => expect(state.saves).toHaveLength(1));

    // "Refresh": throw away all client state and render again.
    first.router.dispose();
    document.body.innerHTML = '';
    renderApp('/test');

    expect(await screen.findByText('What is question 3?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Question 1, answered' })).toBeInTheDocument();
    expect(timerText()).toMatch(/^0[23]:[0-9]{2}$/); // not reset to 10:00
  });

  it("uses the server's clock, not the device's", async () => {
    // The device clock is 2 minutes behind the server. The server says 5 minutes
    // are left; trusting the device clock would wrongly show 7 minutes.
    fakeTestServer({ active: true, expiresInMs: 5 * 60_000, serverClockAheadMs: 2 * 60_000 });
    renderApp('/test');
    expect(await screen.findByRole('timer')).toBeInTheDocument();
    expect(timerText()).toMatch(/^0[45]:[0-9]{2}$/);
  });

  it('asks for confirmation, warns about unanswered questions, then submits once', async () => {
    const { state } = fakeTestServer({ active: true });
    const { router } = renderApp('/test');
    await userEvent.click(await screen.findByRole('radio', { name: /Option A0/ }));

    const panel = screen.getByRole('complementary', { name: 'Question overview' });
    await userEvent.click(within(panel).getByRole('button', { name: 'Submit test' }));

    const dialog = screen.getByRole('dialog', { name: 'Submit your test?' });
    expect(
      within(dialog).getByText(/9 unanswered questions will be marked wrong/),
    ).toBeInTheDocument();

    // Two clicks in the same tick, before React can re-render and disable the
    // button (like a fast double-tap on a phone).
    const confirm = within(dialog).getByRole('button', { name: 'Submit test' });
    fireEvent.click(confirm);
    fireEvent.click(confirm);

    await waitFor(() => expect(router.state.location.pathname).toBe('/results/att1'));
    expect(state.submitCalls).toBe(1);
  });

  it('can cancel the confirmation and keep working', async () => {
    const { state } = fakeTestServer({ active: true });
    renderApp('/test');
    const panel = await screen.findByRole('complementary', { name: 'Question overview' });
    await userEvent.click(within(panel).getByRole('button', { name: 'Submit test' }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(state.submitCalls).toBe(0);
  });

  it('submits automatically when the timer reaches zero', async () => {
    const { state } = fakeTestServer({ active: true, expiresInMs: 1200 });
    const { router } = renderApp('/test');
    expect(await screen.findByText('What is question 1?')).toBeInTheDocument();

    await waitFor(() => expect(router.state.location.pathname).toBe('/results/att1'), {
      timeout: 4000,
    });
    expect(state.submitCalls).toBe(1);
  });

  it('goes to the result if the test was already submitted elsewhere', async () => {
    const { state } = fakeTestServer({ active: true });
    const { router } = renderApp('/test');
    await screen.findByText('What is question 1?');
    state.submitted = true; // e.g. submitted from another tab

    await userEvent.click(screen.getByRole('radio', { name: /Option A0/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/results/att1'));
  });

  it('never shows a correct answer during the test', async () => {
    const { fetchSpy } = fakeTestServer({ active: true });
    renderApp('/test');
    await screen.findByText('What is question 1?');
    expect(document.body.textContent).not.toMatch(/correct/i);
    expect(fetchSpy).toHaveBeenCalled();
  });
});
