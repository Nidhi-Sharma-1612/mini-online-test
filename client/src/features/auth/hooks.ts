import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { meQueryKey } from '../../lib/queryClient';
import * as authApi from './api';

/** The logged-in user, or null. The server is the source of truth (cookie session). */
export function useCurrentUser() {
  return useQuery({ queryKey: meQueryKey, queryFn: authApi.fetchMe, staleTime: Infinity });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: authApi.login,
    onSuccess: (user) => qc.setQueryData(meQueryKey, user),
  });
}

export function useSignup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: authApi.signup,
    onSuccess: (user) => qc.setQueryData(meQueryKey, user),
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: authApi.logout,
    onSettled: () => {
      // Drop every cached query so the next user never sees this user's data.
      qc.clear();
      qc.setQueryData(meQueryKey, null);
    },
  });
}
