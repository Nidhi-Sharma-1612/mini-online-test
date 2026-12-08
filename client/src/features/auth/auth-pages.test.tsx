import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockFetch, renderApp, student } from '../../test/utils';

const unauthorized = { status: 401, body: { error: { code: 'UNAUTHORIZED', message: 'x' } } };

/** Logged-out user; `routes` maps "METHOD /path" to a response. */
function server(routes: Record<string, { status: number; body?: unknown }>) {
  return mockFetch((url, init) => {
    const key = `${init?.method ?? 'GET'} ${new URL(url, 'http://x').pathname}`;
    if (key === 'GET /api/auth/me') return unauthorized;
    return routes[key] ?? { status: 404 };
  });
}

describe('LoginPage', () => {
  it('validates on the client before calling the server', async () => {
    const fetchSpy = server({});
    renderApp('/login');
    await userEvent.click(await screen.findByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('/auth/login'))).toBe(false);
  });

  it('logs in and goes to the dashboard', async () => {
    const fetchSpy = server({ 'POST /api/auth/login': { status: 200, body: { user: student } } });
    const { router } = renderApp('/login');

    await userEvent.type(await screen.findByLabelText('Email'), '  S@X.com ');
    await userEvent.type(screen.getByLabelText('Password'), 'Password123');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    const call = fetchSpy.mock.calls.find(([u]) => String(u).endsWith('/auth/login'))!;
    // The shared schema normalizes the email before it is sent.
    expect(JSON.parse(String(call[1]!.body))).toEqual({
      email: 's@x.com',
      password: 'Password123',
    });
  });

  it('returns the user to the page they originally asked for', async () => {
    server({ 'POST /api/auth/login': { status: 200, body: { user: student } } });
    const { router } = renderApp('/history');
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));

    await userEvent.click(await screen.findByRole('button', { name: 'Demo student' }));
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/history'));
  });

  it('shows the server message for wrong credentials', async () => {
    server({
      'POST /api/auth/login': {
        status: 401,
        body: { error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } },
      },
    });
    renderApp('/login');
    await userEvent.type(await screen.findByLabelText('Email'), 's@x.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
  });

  it('fills the form from the demo buttons', async () => {
    server({});
    renderApp('/login');
    await userEvent.click(await screen.findByRole('button', { name: 'Demo admin' }));
    expect(screen.getByLabelText('Email')).toHaveValue('admin@demo.com');
    expect(screen.getByLabelText('Password')).toHaveValue('Admin@123');
  });

  it('can show and hide the password', async () => {
    server({});
    renderApp('/login');
    const input = await screen.findByLabelText('Password');
    expect(input).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input).toHaveAttribute('type', 'text');
  });
});

describe('SignupPage', () => {
  async function fillSignup(password = 'Secret123') {
    await userEvent.type(await screen.findByLabelText('Name'), 'Asha Rao');
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), password);
    await userEvent.click(screen.getByRole('button', { name: 'Sign up' }));
  }

  it('enforces the same password rules as the server', async () => {
    server({});
    renderApp('/signup');
    await fillSignup('abcdefgh');
    expect(await screen.findByText('Password must contain a number')).toBeInTheDocument();
  });

  it('shows a duplicate email error on the email field', async () => {
    server({
      'POST /api/auth/signup': {
        status: 409,
        body: { error: { code: 'CONFLICT', message: 'An account with this email already exists' } },
      },
    });
    renderApp('/signup');
    await fillSignup();
    const msg = await screen.findByText('An account with this email already exists');
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Email').getAttribute('aria-describedby')).toContain(msg.id);
  });

  it('signs up and goes to the dashboard', async () => {
    server({ 'POST /api/auth/signup': { status: 201, body: { user: student } } });
    const { router } = renderApp('/signup');
    await fillSignup();
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });
});
