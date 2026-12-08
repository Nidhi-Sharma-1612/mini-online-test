import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <section className="card center">
      <h1>Page not found</h1>
      <p className="muted">The page you're looking for doesn't exist.</p>
      <Link className="btn" to="/">
        Go home
      </Link>
    </section>
  );
}
