import type { ResultQuestion } from '@mot/shared';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ErrorState } from '../../components/ErrorState';
import { Spinner } from '../../components/Spinner';
import { ApiError } from '../../lib/api';
import { formatDateTime, percent } from '../../lib/format';
import { formatDuration } from '../test/time';
import { useResult } from './hooks';
import { ScoreBadge } from './ScoreBadge';

const LETTERS = ['A', 'B', 'C', 'D'];
type Filter = 'all' | 'correct' | 'wrong' | 'unanswered';

const statusOf = (q: ResultQuestion): Exclude<Filter, 'all'> =>
  q.isCorrect ? 'correct' : q.selectedIndex === null ? 'unanswered' : 'wrong';

function verdict(score: number, total: number) {
  const pct = percent(score, total);
  if (pct >= 80) return 'Excellent work!';
  if (pct >= 60) return 'Well done!';
  if (pct >= 40) return 'Good effort';
  return 'Keep practising';
}

export function ResultPage() {
  const { id = '' } = useParams();
  const { data: result, isPending, error, refetch } = useResult(id);
  const [filter, setFilter] = useState<Filter>('all');

  if (isPending) return <Spinner label="Loading your result…" />;

  if (error) {
    if (error instanceof ApiError && error.code === 'NOT_SUBMITTED') {
      return (
        <section className="card center">
          <h1>This test is still in progress</h1>
          <p className="muted">Results are available once the test has been submitted.</p>
          <Link to="/test" className="btn">
            Back to the test
          </Link>
        </section>
      );
    }
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
      return (
        <section className="card center">
          <h1>Result not found</h1>
          <Link to="/history" className="btn">
            View your past attempts
          </Link>
        </section>
      );
    }
    return <ErrorState message={error.message} onRetry={() => refetch()} />;
  }

  const counts = {
    all: result.questions.length,
    correct: result.correctCount,
    wrong: result.wrongCount,
    unanswered: result.unansweredCount,
  };
  const visible = result.questions
    .map((q, i) => ({ q, number: i + 1 }))
    .filter(({ q }) => filter === 'all' || statusOf(q) === filter);

  return (
    <div className="stack">
      <section className="card result-summary" aria-labelledby="result-title">
        <ScoreBadge score={result.score} total={result.total} />
        <div className="result-summary__details">
          <p className="result-summary__eyebrow">{verdict(result.score, result.total)}</p>
          <h1 id="result-title">Your result</h1>
          <p className="muted result-summary__lead">
            You answered {result.score} out of {result.total} questions correctly.
          </p>
          {result.timedOut && (
            <p className="alert alert--warning">
              Time ran out, so your test was submitted automatically.
            </p>
          )}
          <dl className="stats">
            <div className="stat stat--correct">
              <dt>Correct</dt>
              <dd>{result.correctCount}</dd>
            </div>
            <div className="stat stat--wrong">
              <dt>Wrong</dt>
              <dd>{result.wrongCount}</dd>
            </div>
            <div className="stat">
              <dt>Unanswered</dt>
              <dd>{result.unansweredCount}</dd>
            </div>
            <div className="stat">
              <dt>Time taken</dt>
              <dd>{formatDuration(result.timeTakenSec)}</dd>
            </div>
          </dl>
          <p className="muted">Submitted {formatDateTime(result.submittedAt)}</p>
          <div className="row">
            <Link to="/" className="btn">
              Take another test
            </Link>
            <Link to="/history" className="btn btn--secondary">
              All attempts
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="review-title" className="stack">
        <div className="review-header">
          <h2 id="review-title">Review your answers</h2>
          <div className="filters" role="group" aria-label="Filter questions">
            {(Object.keys(counts) as Filter[]).map((f) => (
              <button
                key={f}
                type="button"
                className={`chip ${filter === f ? 'chip--active' : ''}`}
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {f[0]!.toUpperCase() + f.slice(1)} ({counts[f]})
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 && <p className="muted">No questions in this group.</p>}
        <ol className="review-list">
          {visible.map(({ q, number }) => (
            <ReviewItem key={q.id} q={q} number={number} />
          ))}
        </ol>
      </section>
    </div>
  );
}

function ReviewItem({ q, number }: { q: ResultQuestion; number: number }) {
  const status = statusOf(q);
  const label = { correct: 'Correct', wrong: 'Wrong', unanswered: 'Not answered' }[status];

  return (
    <li className={`card review-item review-item--${status}`}>
      <div className="review-item__head">
        <span className="muted">Question {number}</span>
        <span className={`tag tag--${status}`}>{label}</span>
      </div>
      <p className="question-text">{q.text}</p>
      <ul className="review-options">
        {q.options.map((option, i) => {
          const isAnswer = i === q.correctIndex;
          const isPicked = i === q.selectedIndex;
          const cls = isAnswer
            ? 'review-option--answer'
            : isPicked
              ? 'review-option--picked-wrong'
              : '';
          return (
            <li key={i} className={`review-option ${cls}`}>
              <span className="option__letter" aria-hidden="true">
                {LETTERS[i]}
              </span>
              <span className="review-option__text">{option}</span>
              {isAnswer && <span className="review-option__note">✓ Correct answer</span>}
              {isPicked && !isAnswer && <span className="review-option__note">✗ Your answer</span>}
              {isPicked && isAnswer && <span className="visually-hidden">(your answer)</span>}
            </li>
          );
        })}
      </ul>
    </li>
  );
}
