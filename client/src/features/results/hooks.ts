import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../lib/queryKeys';
import { fetchHistory, fetchResult } from './api';

export function useResult(attemptId: string) {
  // A submitted result never changes, so it can be cached forever.
  return useQuery({
    queryKey: queryKeys.result(attemptId),
    queryFn: () => fetchResult(attemptId),
    staleTime: Infinity,
  });
}

export function useHistory() {
  return useQuery({ queryKey: queryKeys.history, queryFn: fetchHistory });
}
