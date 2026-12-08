import { useIsMutating } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ErrorState } from '../../components/ErrorState';
import { Spinner } from '../../components/Spinner';
import type { ClockedAttempt } from './api';
import {
  SAVE_ANSWER_KEY,
  isAttemptClosed,
  useActiveAttempt,
  useSaveAnswer,
  useSubmitAttempt,
} from './hooks';
import { QuestionPalette } from './QuestionPalette';
import { Timer } from './Timer';
import { useCountdown } from './useCountdown';

const LETTERS = ['A', 'B', 'C', 'D'];

export function TestPage() {
  const { data: attempt, isPending, isError, error, refetch } = useActiveAttempt();

  if (isPending) return <Spinner label="Loading your test…" />;
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  if (!attempt) return <Navigate to="/" replace />;
  return <TestRunner key={attempt.id} attempt={attempt} />;
}

/** Remembers the current question per attempt, so a refresh stays on the same question. */
function useCurrentIndex(attemptId: string, total: number) {
  const storageKey = `test:${attemptId}:index`;
  const [index, setIndex] = useState(() => {
    const saved = Number(sessionStorage.getItem(storageKey));
    return Number.isInteger(saved) && saved >= 0 && saved < total ? saved : 0;
  });
  useEffect(() => {
    sessionStorage.setItem(storageKey, String(index));
  }, [storageKey, index]);
  return [index, setIndex] as const;
}

function TestRunner({ attempt }: { attempt: ClockedAttempt }) {
  const total = attempt.questions.length;
  const [index, setIndex] = useCurrentIndex(attempt.id, total);
  // Which way the question slides in: forward from the right, back from the left.
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const goTo = (i: number) => {
    setDirection(i >= index ? 'next' : 'prev');
    setIndex(i);
  };
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [timeUp, setTimeUp] = useState(false);
  const submitStarted = useRef(false);

  const submit = useSubmitAttempt(attempt.id);
  const save = useSaveAnswer(attempt.id, () => void submit.leaveTest());
  const savingCount = useIsMutating({ mutationKey: SAVE_ANSWER_KEY });

  /** Submits at most once from this screen. The server also guarantees it. */
  const finish = useCallback(() => {
    if (submitStarted.current) return;
    submitStarted.current = true;
    submit.mutate(undefined, {
      onError: (err) => {
        // Allow retrying after a network error; a closed attempt navigates away.
        if (!isAttemptClosed(err)) submitStarted.current = false;
      },
    });
  }, [submit]);

  const remainingMs = useCountdown(attempt.expiresAt, attempt.clockOffsetMs, () => {
    setTimeUp(true);
    setConfirmOpen(false);
    finish();
  });

  const question = attempt.questions[index]!;
  const selected = attempt.answers[index] ?? null;
  const answeredCount = attempt.answers.filter((a) => a !== null).length;
  const unanswered = total - answeredCount;
  const locked = timeUp || submit.isPending || submit.isSuccess;

  const choose = (selectedIndex: number | null) => {
    if (locked || selectedIndex === selected) return;
    save.mutate({ questionId: question.id, index, selectedIndex });
  };

  // Move focus to the new question so keyboard and screen-reader users follow along.
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [index]);

  const isLast = index === total - 1;

  return (
    <div className="test-layout">
      <div className="test-bar card">
        <div>
          <strong>
            Question {index + 1} of {total}
          </strong>
          <div className="muted test-bar__answered">
            {answeredCount}/{total} answered ·{' '}
            <SaveStatus saving={savingCount > 0} failed={save.isError} />
          </div>
        </div>
        <Timer remainingMs={remainingMs} />
        <div className="progress test-bar__progress" aria-hidden="true">
          <span style={{ width: `${(answeredCount / total) * 100}%` }} />
        </div>
      </div>

      {/* Overview comes before the question in the DOM so keyboard focus order
          matches the phone layout; on desktop CSS grid places it on the right. */}
      <aside className="card palette-card" aria-label="Question overview">
        <h2 className="palette-card__title">Questions</h2>
        <QuestionPalette answers={attempt.answers} current={index} onSelect={goTo} />
        <button
          type="button"
          className="btn btn--block palette-card__submit"
          onClick={() => setConfirmOpen(true)}
          disabled={locked}
        >
          Submit test
        </button>
      </aside>

      <section className="card question-card" aria-labelledby="question-heading">
        <div key={question.id} className={`question-anim question-anim--${direction}`}>
          <h2 id="question-heading" ref={headingRef} tabIndex={-1} className="question-number">
            Question {index + 1}
          </h2>
          <p className="question-text">{question.text}</p>

          <fieldset className="options" disabled={locked}>
            <legend className="visually-hidden">Choose one answer</legend>
            {question.options.map((option, i) => (
              <label key={i} className={`option ${selected === i ? 'option--selected' : ''}`}>
                <input
                  type="radio"
                  name={`question-${question.id}`}
                  value={i}
                  checked={selected === i}
                  onChange={() => choose(i)}
                />
                <span className="option__letter" aria-hidden="true">
                  {LETTERS[i]}
                </span>
                <span className="option__text">{option}</span>
              </label>
            ))}
          </fieldset>

          {selected !== null && !locked && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => choose(null)}>
              Clear answer
            </button>
          )}
        </div>
      </section>

      <nav className="test-nav" aria-label="Question navigation">
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => goTo(index - 1)}
          disabled={index === 0}
        >
          ← Previous
        </button>
        {isLast ? (
          <button
            type="button"
            className="btn"
            onClick={() => setConfirmOpen(true)}
            disabled={locked}
          >
            Submit test
          </button>
        ) : (
          <button type="button" className="btn" onClick={() => goTo(index + 1)}>
            Next →
          </button>
        )}
      </nav>

      <ConfirmDialog
        open={confirmOpen}
        title="Submit your test?"
        confirmLabel={submit.isPending ? 'Submitting…' : 'Submit test'}
        cancelLabel="Keep working"
        busy={submit.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={finish}
      >
        <p>
          You have answered <strong>{answeredCount}</strong> of {total} questions.
        </p>
        {unanswered > 0 && (
          <p className="alert alert--warning">
            {unanswered} unanswered question{unanswered > 1 ? 's' : ''} will be marked wrong.
          </p>
        )}
        <p className="muted">You can't change your answers after submitting.</p>
      </ConfirmDialog>

      {(timeUp || (submit.isError && !isAttemptClosed(submit.error))) && (
        <div className="dialog-backdrop">
          <div
            className="dialog card center"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="timeup-title"
          >
            {submit.isError ? (
              <>
                <h2 id="timeup-title">Couldn't submit your test</h2>
                <p className="muted">{submit.error.message}</p>
                <button className="btn" onClick={finish}>
                  Try again
                </button>
              </>
            ) : (
              <>
                <h2 id="timeup-title">Time's up!</h2>
                <p className="muted">Submitting your answers…</p>
                <Spinner label="Submitting" />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SaveStatus({ saving, failed }: { saving: boolean; failed: boolean }) {
  return (
    <span aria-live="polite" className={failed && !saving ? 'save-status--error' : undefined}>
      {saving ? 'Saving…' : failed ? 'Last answer not saved' : 'All answers saved'}
    </span>
  );
}
