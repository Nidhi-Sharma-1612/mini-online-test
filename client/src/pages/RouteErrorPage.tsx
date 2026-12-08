import { Link, useRouteError } from 'react-router';

/** Shown if a page crashes while rendering, instead of a blank screen. */
export function RouteErrorPage() {
  const error = useRouteError();
  // eslint-disable-next-line no-console -- surface crashes while developing
  if (import.meta.env.DEV) console.error(error);
  return (
    <main className="container app-main">
      <section className="card center" role="alert">
        <h1>Something went wrong</h1>
        <p className="muted">An unexpected error occurred. Please try again.</p>
        <Link className="btn" to="/" reloadDocument>
          Reload the app
        </Link>
      </section>
    </main>
  );
}
