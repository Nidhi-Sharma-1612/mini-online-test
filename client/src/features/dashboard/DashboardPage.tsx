import { Link, useNavigate } from 'react-router';
import { ErrorState } from '../../components/ErrorState';
import { Icon, type IconName } from '../../components/Icon';
import { Spinner } from '../../components/Spinner';
import { formatDateTime, percent } from '../../lib/format';
import { useCurrentUser } from '../auth/hooks';
import { useHistory } from '../results/hooks';
import { ScoreBadge } from '../results/ScoreBadge';
import type { ClockedAttempt } from '../test/api';
import { useActiveAttempt, useStartAttempt } from '../test/hooks';
import { formatClock, formatDuration } from '../test/time';
import { useCountdown } from '../test/useCountdown';

const FACTS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'list', title: '10 questions', text: 'Multiple choice, one per screen.' },
  {
    icon: 'clock',
    title: '10 minutes',
    text: 'The timer keeps running even if you close or refresh the page.',
  },
  { icon: 'save', title: 'Saved as you go', text: 'Move between questions freely.' },
  {
    icon: 'lock',
    title: 'One submission',
    text: 'When time runs out, your test is submitted automatically.',
  },
];

export function DashboardPage() {
  const { data: user } = useCurrentUser();
  const active = useActiveAttempt();
  const firstName = user?.name.split(' ')[0];

  return (
    <div className="stack stack--lg">
      <header className="welcome">
        <h1>Hi, {firstName} 👋</h1>
        <p className="muted">
          {user?.role === 'admin'
            ? 'Take a test yourself, or manage the question bank.'
            : 'Ready when you are. Good luck!'}
        </p>
      </header>

      <div className="dashboard-grid">
        <div className="stack">
          {active.isPending ? (
            <Spinner />
          ) : active.isError ? (
            <ErrorState message={active.error.message} onRetry={() => active.refetch()} />
          ) : active.data ? (
            <ResumeCard attempt={active.data} onExpired={() => active.refetch()} />
          ) : (
            <StartCard />
          )}
          {user?.role === 'admin' && (
            <section className="card admin-cta">
              <span className="icon-tile">
                <Icon name="book" />
              </span>
              <div className="admin-cta__body">
                <h2>Question bank</h2>
                <p className="muted">Add, edit or delete the questions students are tested on.</p>
              </div>
              <Link to="/admin/questions" className="btn btn--secondary">
                Manage questions
              </Link>
            </section>
          )}
        </div>
        <ProgressPanel />
      </div>
    </div>
  );
}

function StartCard() {
  const start = useStartAttempt();
  const navigate = useNavigate();

  return (
    <section className="card start-card">
      <div className="start-card__head">
        <h2>Ready for your test?</h2>
        <p className="muted">Here's how it works.</p>
      </div>
      <ul className="facts">
        {FACTS.map((f) => (
          <li key={f.title} className="fact">
            <span className="icon-tile">
              <Icon name={f.icon} />
            </span>
            <span>
              <strong>{f.title}</strong>
              <span className="fact__text">{f.text}</span>
            </span>
          </li>
        ))}
      </ul>
      {start.isError && (
        <p className="alert alert--error" role="alert">
          {start.error.message}
        </p>
      )}
      <button
        className="btn btn--lg"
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
  const total = attempt.questions.length;

  return (
    <section className="card card--highlight resume-card">
      <span className="pill pill--live">In progress</span>
      <h2>You have a test in progress</h2>
      <div className="resume-card__stats">
        <span>
          <Icon name="clock" size={18} />
          <strong>{formatClock(remainingMs)}</strong> left
        </span>
        <span>
          <Icon name="check" size={18} />
          {answered} of {total} answered
        </span>
      </div>
      <div className="progress" aria-hidden="true">
        <span style={{ width: `${percent(answered, total)}%` }} />
      </div>
      <Link to="/test" className="btn btn--lg">
        Resume test
      </Link>
    </section>
  );
}

/** Summary of past attempts. Purely informational, so it stays quiet on errors. */
function ProgressPanel() {
  const { data: attempts, isPending, isError } = useHistory();
  const recent = attempts?.slice(0, 3) ?? [];
  const best = attempts?.length ? Math.max(...attempts.map((a) => percent(a.score, a.total))) : 0;
  const last = attempts?.[0];

  return (
    <aside className="card progress-panel" aria-labelledby="progress-title">
      <h2 id="progress-title">Your progress</h2>
      {isPending ? (
        <Spinner />
      ) : isError || recent.length === 0 ? (
        <div className="progress-panel__empty">
          <span className="icon-tile icon-tile--muted">
            <Icon name="trophy" />
          </span>
          <p className="muted">Your scores will appear here after your first test.</p>
        </div>
      ) : (
        <>
          <dl className="mini-stats">
            <div>
              <dt>Attempts</dt>
              <dd>{attempts!.length}</dd>
            </div>
            <div>
              <dt>Best</dt>
              <dd>{best}%</dd>
            </div>
            <div>
              <dt>Last</dt>
              <dd>{last ? percent(last.score, last.total) : 0}%</dd>
            </div>
          </dl>
          <h3 className="progress-panel__subtitle">Recent attempts</h3>
          <ul className="recent-list">
            {recent.map((a) => (
              <li key={a.id}>
                <Link to={`/results/${a.id}`} className="recent-item">
                  <ScoreBadge score={a.score} total={a.total} size="sm" />
                  <span className="recent-item__body">
                    <strong>{formatDateTime(a.submittedAt)}</strong>
                    <span className="muted">{formatDuration(a.timeTakenSec)}</span>
                  </span>
                  <Icon name="arrowRight" size={18} className="recent-item__arrow" />
                </Link>
              </li>
            ))}
          </ul>
          <Link to="/history" className="btn btn--ghost btn--block">
            See all attempts
          </Link>
        </>
      )}
    </aside>
  );
}
