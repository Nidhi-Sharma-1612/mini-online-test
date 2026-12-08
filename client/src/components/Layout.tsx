import { Link, NavLink, Outlet, ScrollRestoration, useNavigate } from 'react-router';
import { useCurrentUser, useLogout } from '../features/auth/hooks';
import { homeFor } from '../lib/roles';
import { Icon, type IconName } from './Icon';

const NAV: Record<'student' | 'admin', { to: string; label: string; icon: IconName }[]> = {
  student: [
    { to: '/', label: 'Home', icon: 'home' },
    { to: '/history', label: 'History', icon: 'history' },
  ],
  admin: [{ to: '/admin/questions', label: 'Questions', icon: 'book' }],
};

export function Layout() {
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();

  const onLogout = () => logout.mutate(undefined, { onSettled: () => navigate('/login') });

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="container app-header__inner">
          <Link to={user ? homeFor(user.role) : '/'} className="brand">
            <img src="/favicon.svg" alt="" width={30} height={30} />
            <span className="brand__name">Mini Online Test</span>
          </Link>
          {user && (
            <nav className="app-nav" aria-label="Main">
              {NAV[user.role].map((item) => (
                <NavLink key={item.to} to={item.to} end={item.to === '/'}>
                  <Icon name={item.icon} size={18} />
                  <span>{item.label}</span>
                </NavLink>
              ))}
              <span className="user-chip" title={user.email}>
                <span className="avatar" aria-hidden="true">
                  {initials(user.name)}
                </span>
                <span className="user-chip__name">{user.name}</span>
                {user.role === 'admin' && <span className="role-badge">Admin</span>}
              </span>
              <button
                className="btn btn--ghost btn--sm app-nav__logout"
                onClick={onLogout}
                disabled={logout.isPending}
              >
                <Icon name="logout" size={18} />
                <span className="app-nav__logout-text">Log out</span>
              </button>
            </nav>
          )}
        </div>
      </header>
      <main className="container app-main">
        <Outlet />
      </main>
      <footer className="app-footer">
        <p className="container app-footer__inner">
          Mini Online Test · Built with MongoDB, Express, React and Node.js
        </p>
      </footer>
      <ScrollRestoration />
    </div>
  );
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')
  ).toUpperCase();
}
