import type { AdminQuestion } from '@mot/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { admin, mockFetch, renderApp } from '../../test/utils';

const make = (i: number, correctIndex = 1): AdminQuestion => ({
  id: `id${i}`,
  text: `Admin question ${i}?`,
  options: [`Opt A${i}`, `Opt B${i}`, `Opt C${i}`, `Opt D${i}`],
  correctIndex,
  createdAt: '2026-12-08T10:00:00Z',
  updatedAt: '2026-12-08T10:00:00Z',
});

/** In-memory admin questions API. */
function fakeAdminApi(initial: AdminQuestion[]) {
  const db = [...initial];
  const calls: { method: string; path: string; body?: unknown }[] = [];
  mockFetch((url, init) => {
    const method = init?.method ?? 'GET';
    const path = new URL(url, 'http://x').pathname;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body });

    if (path === '/api/auth/me') return { status: 200, body: { user: admin } };
    if (path === '/api/admin/questions' && method === 'GET')
      return { status: 200, body: { questions: db } };
    if (path === '/api/admin/questions' && method === 'POST') {
      const q = { ...make(db.length + 100), ...body };
      db.unshift(q);
      return { status: 201, body: { question: q } };
    }
    const m = path.match(/^\/api\/admin\/questions\/(\w+)$/);
    const idx = m ? db.findIndex((q) => q.id === m[1]) : -1;
    if (m && idx === -1)
      return { status: 404, body: { error: { code: 'NOT_FOUND', message: 'Question not found' } } };
    if (m && method === 'GET') return { status: 200, body: { question: db[idx] } };
    if (m && method === 'PUT') {
      db[idx] = { ...db[idx]!, ...body };
      return { status: 200, body: { question: db[idx] } };
    }
    if (m && method === 'DELETE') {
      db.splice(idx, 1);
      return { status: 204 };
    }
    return { status: 404 };
  });
  return { db, calls };
}

describe('Admin question list', () => {
  it('lists questions with the correct answer marked', async () => {
    fakeAdminApi([make(1, 2), make(2, 0)]);
    renderApp('/admin/questions');
    const list = await screen.findByRole('list', { name: 'Questions' });
    const items = within(list)
      .getAllByRole('listitem')
      .filter((li) => li.classList.contains('admin-item'));
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByText('Opt C1').closest('li')).toHaveTextContent('✓ Correct');
    expect(within(items[0]!).getByText('Opt A1').closest('li')).not.toHaveTextContent('✓ Correct');
  });

  it('warns when there are too few questions for a test', async () => {
    fakeAdminApi([make(1)]);
    renderApp('/admin/questions');
    expect(
      await screen.findByText(/can't start a test until there are at least 10/),
    ).toBeInTheDocument();
  });

  it('searches questions and options', async () => {
    fakeAdminApi([make(1), make(2)]);
    renderApp('/admin/questions');
    await userEvent.type(await screen.findByLabelText('Search questions'), 'Opt D2');
    expect(screen.getByText('Admin question 2?')).toBeInTheDocument();
    expect(screen.queryByText('Admin question 1?')).not.toBeInTheDocument();
  });

  it('deletes a question after confirmation', async () => {
    const { db, calls } = fakeAdminApi([make(1), make(2)]);
    renderApp('/admin/questions');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete: Admin question 1?' }));

    const dialog = screen.getByRole('dialog', { name: 'Delete this question?' });
    expect(within(dialog).getByText(/past results keep their own copy/i)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Question deleted.')).toBeInTheDocument();
    expect(screen.queryByText('Admin question 1?')).not.toBeInTheDocument();
    expect(calls.filter((c) => c.method === 'DELETE')).toEqual([
      { method: 'DELETE', path: '/api/admin/questions/id1', body: undefined },
    ]);
    expect(db).toHaveLength(1);
  });

  it('does nothing if deletion is cancelled', async () => {
    const { calls } = fakeAdminApi([make(1)]);
    renderApp('/admin/questions');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete: Admin question 1?' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
  });
});

describe('Question form', () => {
  async function fillForm(options = ['Paris', 'London', 'Rome', 'Berlin'], correct = 'A') {
    await userEvent.type(
      await screen.findByLabelText('Question'),
      '  What is the capital of France?  ',
    );
    for (const [i, value] of options.entries()) {
      await userEvent.type(screen.getByLabelText(`Option ${'ABCD'[i]}`), value);
    }
    if (correct) await userEvent.click(screen.getByLabelText(`Option ${correct} is correct`));
  }

  it('validates before saving', async () => {
    const { calls } = fakeAdminApi([]);
    renderApp('/admin/questions/new');
    await userEvent.click(await screen.findByRole('button', { name: 'Add question' }));

    expect(await screen.findByText('Question must be at least 5 characters')).toBeInTheDocument();
    expect(screen.getAllByText('Option cannot be empty')).toHaveLength(4);
    expect(screen.getByText('Choose which option is correct')).toBeInTheDocument();
    // Blank options are "empty", not "duplicates".
    expect(screen.queryByText('Options must be different from each other')).not.toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('rejects duplicate options', async () => {
    fakeAdminApi([]);
    renderApp('/admin/questions/new');
    await fillForm(['Paris', 'paris', 'Rome', 'Berlin']);
    await userEvent.click(screen.getByRole('button', { name: 'Add question' }));
    expect(
      await screen.findByText('Options must be different from each other'),
    ).toBeInTheDocument();
  });

  it('adds a question and returns to the list', async () => {
    const { calls } = fakeAdminApi([]);
    const { router } = renderApp('/admin/questions/new');
    await fillForm(undefined, 'C');
    await userEvent.click(screen.getByRole('button', { name: 'Add question' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/questions'));
    expect(await screen.findByText('Question added.')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({
      text: 'What is the capital of France?',
      options: ['Paris', 'London', 'Rome', 'Berlin'],
      correctIndex: 2,
    });
  });

  it('edits an existing question', async () => {
    const { calls } = fakeAdminApi([make(1, 1)]);
    const { router } = renderApp('/admin/questions/id1/edit');

    const text = await screen.findByLabelText('Question');
    expect(text).toHaveValue('Admin question 1?');
    expect(screen.getByLabelText('Option B is correct')).toBeChecked();

    await userEvent.clear(text);
    await userEvent.type(text, 'Edited question?');
    await userEvent.click(screen.getByLabelText('Option D is correct'));
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/questions'));
    expect(calls.find((c) => c.method === 'PUT')).toMatchObject({
      path: '/api/admin/questions/id1',
      body: { text: 'Edited question?', correctIndex: 3 },
    });
  });

  it('shows a not-found message for a deleted question', async () => {
    fakeAdminApi([]);
    renderApp('/admin/questions/missing/edit');
    expect(await screen.findByRole('heading', { name: 'Question not found' })).toBeInTheDocument();
  });
});
