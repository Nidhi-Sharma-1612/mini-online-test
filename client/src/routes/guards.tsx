import type { Role } from '@mot/shared';
import { Navigate, Outlet, useLocation } from 'react-router';
import { ErrorState } from '../components/ErrorState';
import { Spinner } from '../components/Spinner';
import { useCurrentUser } from '../features/auth/hooks';
import { homeFor } from '../lib/roles';

/**
 * Client-side guards are only for user experience (not showing pages that
 * would fail). Real access control is enforced by the server on every request.
 */
export function RequireAuth({ role }: { role?: Role }) {
  const { data: user, isPending, isError, error, refetch } = useCurrentUser();
  const location = useLocation();

  if (isPending) return <Spinner />;
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}

/** Login/signup pages: send already-logged-in users to where they were going. */
export function GuestOnly() {
  const { data: user, isPending } = useCurrentUser();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  if (isPending) return <Spinner />;
  if (user) return <Navigate to={from ?? homeFor(user.role)} replace />;
  return <Outlet />;
}
