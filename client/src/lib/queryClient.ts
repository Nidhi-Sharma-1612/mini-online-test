import { QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiError } from './api';

export const meQueryKey = ['auth', 'me'] as const;

export function createQueryClient() {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        // Session expired while using the app: mark the user as logged out so
        // the route guards send them to the login page.
        if (error instanceof ApiError && error.status === 401 && query.queryKey !== meQueryKey) {
          client.setQueryData(meQueryKey, null);
        }
      },
    }),
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        // Retry only network/server errors, never 4xx.
        retry: (count, error) =>
          count < 2 && (!(error instanceof ApiError) || error.status === 0 || error.status >= 500),
      },
      mutations: { retry: false },
    },
  });
  return client;
}
