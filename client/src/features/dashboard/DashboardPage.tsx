import { Link, useNavigate } from 'react-router';
import { ErrorState } from '../../components/ErrorState';
import { Spinner } from '../../components/Spinner';
import { useCurrentUser } from '../auth/hooks';
import type { ClockedAttempt } from '../test/api';
import { useActiveAttempt, useStartAttempt } from '../test/hooks';
import { formatClock } from '../test/time';
import { useCountdown } from '../test/useCountdown';

export function DashboardPage() {
  const { data: user } = useCurrentUser();
  const active = useActiveAttempt();

  return (
    <div className="stack">
      <h1>Hi, {user?.name.split(' ')[0]} 👋</h1>
      {active.isPending ? (
        <Spinner />
      ) : active.isError ? (
        <ErrorState message={active.error.message} onRetry={() => active.refetch()} />
      ) : active.data ? (
        <ResumeCard attempt={active.data} onExpired={() => active.refetch()} />
      ) : (
        <StartCard />
      )}

      <div className="row">
        <Link to="/history" className="btn btn--secondary">
          View past attempts
        </Link>
        {user?.role === 'admin' && (
          <Link to="/admin/questions" className="btn btn--secondary">
            Manage questions
          </Link>
        )}
      </div>
    </div>
  );
}

function StartCard() {
  const start = useStartAttempt();
  const navigate = useNavigate();

  return (
    <section className="card">
      <h2>Ready for your test?</h2>
      <ul className="rules">
        <li>10 multiple-choice questions, one per screen.</li>
        <li>
          You have <strong>10 minutes</strong>. The timer keeps running even if you close or refresh
          the page.
        </li>
        <li>Your answers are saved as you go. You can move between questions freely.</li>
        <li>When time runs out, your test is submitted automatically.</li>
        <li>You can submit only once.</li>
      </ul>
      {start.isError && (
        <p className="alert alert--error" role="alert">
          {start.error.message}
        </p>
      )}
      <button
        className="btn"
        onClick={() => start.mutate(undefined, { onSuccess: () => navigate('/test') })}
        disabled={start.isPending}
      >
        {start.isPending ? 'Starting…' : 'Start test'}
      </button>
    </section>
  );
}

function ResumeCard({ attempt, onExpired }: { attempt: ClockedAttempt; onExpired: () => void }) {
  // When time runs out, ask the server again: it finalizes the attempt.
  const remainingMs = useCountdown(attempt.expiresAt, attempt.clockOffsetMs, onExpired);
  const answered = attempt.answers.filter((a) => a !== null).length;

  return (
    <section className="card card--highlight">
      <h2>You have a test in progress</h2>
      <p>
        <strong>{formatClock(remainingMs)}</strong> left · {answered} of {attempt.questions.length}{' '}
        answered
      </p>
      <Link to="/test" className="btn">
        Resume test
      </Link>
    </section>
  );
}
