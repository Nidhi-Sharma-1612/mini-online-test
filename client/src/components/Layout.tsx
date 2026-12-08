import { Link, NavLink, Outlet, ScrollRestoration, useNavigate } from 'react-router';
import { useCurrentUser, useLogout } from '../features/auth/hooks';

export function Layout() {
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();

  const onLogout = () => logout.mutate(undefined, { onSettled: () => navigate('/login') });

  return (
    <>
      <header className="app-header">
        <div className="container app-header__inner">
          <Link to="/" className="brand">
            <img src="/favicon.svg" alt="" width={28} height={28} />
            <span className="brand__name">Mini Online Test</span>
          </Link>
          {user && (
            <nav className="app-nav" aria-label="Main">
              <NavLink to="/" end>
                Home
              </NavLink>
              <NavLink to="/history">History</NavLink>
              {user.role === 'admin' && <NavLink to="/admin/questions">Questions</NavLink>}
              <button
                className="btn btn--ghost btn--sm"
                onClick={onLogout}
                disabled={logout.isPending}
              >
                Log out
              </button>
            </nav>
          )}
        </div>
      </header>
      <main className="container app-main">
        <Outlet />
      </main>
      <ScrollRestoration />
    </>
  );
}
