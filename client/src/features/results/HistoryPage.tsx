import { Link } from 'react-router';
import { ErrorState } from '../../components/ErrorState';
import { Icon } from '../../components/Icon';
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
      <div className="page-header">
        <div>
          <h1>Your attempts</h1>
          <p className="muted">Every test you've submitted, newest first.</p>
        </div>
        <Link to="/" className="btn">
          Take a new test
        </Link>
      </div>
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
                <span className="muted history-item__meta">
                  <span>
                    Score {a.score}/{a.total}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Time taken {formatDuration(a.timeTakenSec)}</span>
                </span>
                {a.timedOut && <span className="tag tag--unanswered">Time ran out</span>}
              </div>
              <Icon name="arrowRight" size={20} className="history-item__arrow" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
