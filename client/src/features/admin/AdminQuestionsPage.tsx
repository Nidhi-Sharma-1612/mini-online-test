import type { AdminQuestion } from '@mot/shared';
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Icon } from '../../components/Icon';
import { ErrorState } from '../../components/ErrorState';
import { Spinner } from '../../components/Spinner';
import { useAdminQuestions, useDeleteQuestion } from './hooks';

const LETTERS = ['A', 'B', 'C', 'D'];
/** Matches the server's default QUESTIONS_PER_TEST. Used only for a warning. */
const QUESTIONS_PER_TEST = 10;

export function AdminQuestionsPage() {
  const { data: questions, isPending, error, refetch } = useAdminQuestions();
  const remove = useDeleteQuestion();
  const [search, setSearch] = useState('');
  const [toDelete, setToDelete] = useState<AdminQuestion | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const flash = (location.state as { flash?: string } | null)?.flash;

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!questions || !term) return questions ?? [];
    return questions.filter(
      (q) =>
        q.text.toLowerCase().includes(term) ||
        q.options.some((o) => o.toLowerCase().includes(term)),
    );
  }, [questions, search]);

  if (isPending) return <Spinner label="Loading questions…" />;
  if (error) return <ErrorState message={error.message} onRetry={() => refetch()} />;

  const confirmDelete = () => {
    if (!toDelete) return;
    remove.mutate(toDelete.id, {
      onSuccess: () => {
        setToDelete(null);
        // Replace the flash message without adding a history entry.
        void navigate('.', { replace: true, state: { flash: 'Question deleted.' } });
      },
    });
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>Manage questions</h1>
          <p className="muted">
            {questions.length} question{questions.length === 1 ? '' : 's'} in the bank. Each test
            picks {QUESTIONS_PER_TEST} at random.
          </p>
        </div>
        <Link to="/admin/questions/new" className="btn">
          <Icon name="plus" size={18} />
          Add question
        </Link>
      </div>

      {flash && (
        <p className="alert alert--info" role="status">
          {flash}
        </p>
      )}
      {questions.length < QUESTIONS_PER_TEST && (
        <p className="alert alert--warning" role="alert">
          Students can't start a test until there are at least {QUESTIONS_PER_TEST} questions.
        </p>
      )}

      {questions.length > 0 && (
        <div className="field">
          <label htmlFor="question-search">Search questions</label>
          <input
            id="question-search"
            className="input"
            type="search"
            placeholder="Search by question or option"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}

      {questions.length === 0 ? (
        <section className="card center">
          <h2>No questions yet</h2>
          <p className="muted">Add your first question to get started.</p>
        </section>
      ) : filtered.length === 0 ? (
        <p className="muted">No questions match “{search}”.</p>
      ) : (
        <ul className="admin-list" aria-label="Questions">
          {filtered.map((q) => (
            <li key={q.id} className="card admin-item">
              <span className="admin-item__number">Question {questions.indexOf(q) + 1}</span>
              <p className="question-text">{q.text}</p>
              <ul className="admin-options">
                {q.options.map((option, i) => (
                  <li
                    key={i}
                    className={
                      i === q.correctIndex ? 'admin-option admin-option--correct' : 'admin-option'
                    }
                  >
                    <span className="option__letter" aria-hidden="true">
                      {LETTERS[i]}
                    </span>
                    <span className="admin-option__text">{option}</span>
                    {i === q.correctIndex && <span className="review-option__note">✓ Correct</span>}
                  </li>
                ))}
              </ul>
              <div className="row admin-item__actions">
                <Link
                  to={`/admin/questions/${q.id}/edit`}
                  className="btn btn--secondary btn--sm"
                  aria-label={`Edit: ${q.text}`}
                >
                  <Icon name="pencil" size={16} />
                  Edit
                </Link>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm admin-item__delete"
                  onClick={() => setToDelete(q)}
                  aria-label={`Delete: ${q.text}`}
                >
                  <Icon name="trash" size={16} />
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete this question?"
        confirmLabel={remove.isPending ? 'Deleting…' : 'Delete'}
        tone="danger"
        busy={remove.isPending}
        onCancel={() => {
          setToDelete(null);
          remove.reset();
        }}
        onConfirm={confirmDelete}
      >
        <p>
          <strong>{toDelete?.text}</strong>
        </p>
        <p className="muted">
          It won't appear in new tests. Tests already in progress and past results keep their own
          copy, so they aren't affected.
        </p>
        {remove.isError && (
          <p className="alert alert--error" role="alert">
            {remove.error.message}
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}
