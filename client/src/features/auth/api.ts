import type { LoginInput, PublicUser, SignupInput } from '@mot/shared';
import { ApiError, api } from '../../lib/api';

export async function fetchMe(): Promise<PublicUser | null> {
  try {
    return (await api.get<{ user: PublicUser }>('/auth/me')).user;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}

export const login = (input: LoginInput) =>
  api.post<{ user: PublicUser }>('/auth/login', input).then((r) => r.user);

export const signup = (input: SignupInput) =>
  api.post<{ user: PublicUser }>('/auth/signup', input).then((r) => r.user);

export const logout = () => api.post<void>('/auth/logout');
