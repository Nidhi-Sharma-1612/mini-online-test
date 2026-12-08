import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { createQueryClient } from '../lib/queryClient';
import { createRoutes } from '../routes/routes';

type Handler = (url: string, init?: RequestInit) => { status: number; body?: unknown };

/** Replaces fetch with a handler: (url, init) => { status, body }. */
export function mockFetch(handler: Handler) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const { status, body } = handler(String(input), init);
    return new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

/** Renders the real app routes at a given URL. */
export function renderApp(url: string) {
  const router = createMemoryRouter(createRoutes(), { initialEntries: [url] });
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retry: false },
  });
  const { unmount } = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, queryClient, unmount };
}

export const student = { id: 's1', name: 'Sam Student', email: 's@x.com', role: 'student' };
export const admin = { id: 'a1', name: 'Ada Admin', email: 'a@x.com', role: 'admin' };
