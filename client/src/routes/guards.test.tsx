import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { admin, mockFetch, renderApp, student } from '../test/utils';

const meReturns = (user: unknown) =>
  mockFetch((url) =>
    url.endsWith('/api/admin/questions')
      ? { status: 200, body: { questions: [] } }
      : url.endsWith('/api/auth/me')
        ? user
          ? { status: 200, body: { user } }
          : {
              status: 401,
              body: { error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
            }
        : { status: 404 },
  );

describe('route guards', () => {
  it('sends a logged-out visitor to the login page', async () => {
    meReturns(null);
    const { router } = renderApp('/history');
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });

  it('sends a logged-in user away from the login page', async () => {
    meReturns(student);
    const { router } = renderApp('/login');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('does not let a student open the admin page', async () => {
    meReturns(student);
    const { router } = renderApp('/admin/questions');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(screen.queryByRole('link', { name: 'Questions' })).not.toBeInTheDocument();
  });

  it('lets an admin open the admin page and shows the admin link', async () => {
    meReturns(admin);
    renderApp('/admin/questions');
    expect(await screen.findByRole('heading', { name: 'Manage questions' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Questions' })).toBeInTheDocument();
  });

  it('shows a retry option when the server is unreachable', async () => {
    mockFetch(() => {
      throw new TypeError('Failed to fetch');
    });
    renderApp('/');
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
