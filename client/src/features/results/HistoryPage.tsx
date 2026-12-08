import { Link } from 'react-router';
import { ErrorState } from '../../components/ErrorState';
import { Spinner } from '../../components/Spinner';
import { formatDateTime, percent } from '../../lib/format';
import { formatDuration } from '../test/time';
import { useHistory } from './hooks';
import { ScoreBadge } from './ScoreBadge';

export function HistoryPage() {
  const { data: attempts, isPending, error, refetch } = useHistory();

  if (isPending) return <Spinner label="Loading your attempts…" />;
  if (error) return <ErrorState message={error.message} onRetry={() => refetch()} />;

  if (attempts.length === 0) {
    return (
      <section className="card center">
        <h1>No attempts yet</h1>
        <p className="muted">Your past tests will appear here once you've taken one.</p>
        <Link to="/" className="btn">
          Take your first test
        </Link>
      </section>
    );
  }

  const best = Math.max(...attempts.map((a) => percent(a.score, a.total)));
  const average = Math.round(
    attempts.reduce((sum, a) => sum + percent(a.score, a.total), 0) / attempts.length,
  );

  return (
    <div className="stack">
      <h1>Your attempts</h1>
      <dl className="stats card">
        <div className="stat">
          <dt>Attempts</dt>
          <dd>{attempts.length}</dd>
        </div>
        <div className="stat">
          <dt>Best score</dt>
          <dd>{best}%</dd>
        </div>
        <div className="stat">
          <dt>Average</dt>
          <dd>{average}%</dd>
        </div>
      </dl>

      <ul className="history-list" aria-label="Past attempts, newest first">
        {attempts.map((a) => (
          <li key={a.id}>
            <Link to={`/results/${a.id}`} className="card history-item">
              <ScoreBadge score={a.score} total={a.total} size="sm" />
              <div className="history-item__body">
                <strong>{formatDateTime(a.submittedAt)}</strong>
                <span className="muted">
                  Score {a.score}/{a.total} · Time taken {formatDuration(a.timeTakenSec)}
                </span>
                {a.timedOut && <span className="tag tag--unanswered">Time ran out</span>}
              </div>
              <span className="history-item__arrow" aria-hidden="true">
                ›
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
