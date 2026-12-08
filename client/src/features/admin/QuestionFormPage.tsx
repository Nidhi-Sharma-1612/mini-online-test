import { zodResolver } from '@hookform/resolvers/zod';
import { OPTIONS_PER_QUESTION, type QuestionInput, questionInputSchema } from '@mot/shared';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorState } from '../../components/ErrorState';
import { Spinner } from '../../components/Spinner';
import { ApiError } from '../../lib/api';
import { applyServerErrors } from '../../lib/formErrors';
import { useAdminQuestion, useSaveQuestion } from './hooks';

const LETTERS = ['A', 'B', 'C', 'D'];
const OPTION_FIELDS = ['options.0', 'options.1', 'options.2', 'options.3'] as const;

/** Handles both /admin/questions/new and /admin/questions/:id/edit. */
export function QuestionFormPage() {
  const { id } = useParams();
  const existing = useAdminQuestion(id);

  if (id && existing.isPending) return <Spinner label="Loading question…" />;
  if (id && existing.error) {
    const notFound = existing.error instanceof ApiError && existing.error.status === 404;
    return notFound ? (
      <section className="card center">
        <h1>Question not found</h1>
        <p className="muted">It may have been deleted.</p>
        <Link to="/admin/questions" className="btn">
          Back to questions
        </Link>
      </section>
    ) : (
      <ErrorState message={existing.error.message} onRetry={() => existing.refetch()} />
    );
  }

  const initial: QuestionInput = existing.data
    ? {
        text: existing.data.text,
        options: [...existing.data.options],
        correctIndex: existing.data.correctIndex,
      }
    : { text: '', options: Array(OPTIONS_PER_QUESTION).fill(''), correctIndex: -1 };

  // key: reset the form if we navigate from one question's edit page to another's.
  return <QuestionForm key={id ?? 'new'} id={id} initial={initial} />;
}

function QuestionForm({ id, initial }: { id?: string; initial: QuestionInput }) {
  const save = useSaveQuestion(id);
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(questionInputSchema), defaultValues: initial });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await save.mutateAsync(values);
      await navigate('/admin/questions', {
        state: { flash: id ? 'Question updated.' : 'Question added.' },
      });
    } catch (err) {
      setFormError(
        applyServerErrors(err, setError, ['text', 'options', ...OPTION_FIELDS, 'correctIndex']),
      );
    }
  });

  // An error about the options as a whole (e.g. duplicates), not one option.
  const optionsError = errors.options?.message ?? errors.options?.root?.message;

  return (
    <section className="card question-form">
      <h1>{id ? 'Edit question' : 'Add a question'}</h1>
      <form className="stack" onSubmit={onSubmit} noValidate>
        {formError && (
          <div className="alert alert--error" role="alert">
            {formError}
          </div>
        )}

        <div className="field">
          <label htmlFor="question-text">Question</label>
          <textarea
            id="question-text"
            className="input"
            rows={3}
            aria-invalid={Boolean(errors.text)}
            aria-describedby={errors.text ? 'question-text-error' : undefined}
            {...register('text')}
          />
          {errors.text && (
            <p id="question-text-error" className="field-error" role="alert">
              {errors.text.message}
            </p>
          )}
        </div>

        <fieldset className="option-editor" aria-describedby="options-help">
          <legend>Options</legend>
          <p id="options-help" className="field-hint">
            Write four different options and select the correct one.
          </p>
          <Controller
            control={control}
            name="correctIndex"
            render={({ field }) => (
              <div className="stack option-editor__list">
                {LETTERS.map((letter, i) => {
                  const optionError = errors.options?.[i]?.message;
                  return (
                    <div key={letter} className="option-editor__row">
                      <label className="option-editor__correct">
                        <input
                          type="radio"
                          name="correctIndex"
                          checked={field.value === i}
                          onChange={() => field.onChange(i)}
                          onBlur={field.onBlur}
                          aria-label={`Option ${letter} is correct`}
                        />
                        <span className="option__letter" aria-hidden="true">
                          {letter}
                        </span>
                      </label>
                      <div className="option-editor__input">
                        <input
                          className="input"
                          aria-label={`Option ${letter}`}
                          aria-invalid={Boolean(optionError)}
                          {...register(`options.${i}`)}
                        />
                        {optionError && (
                          <p className="field-error" role="alert">
                            {optionError}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          />
          {optionsError && (
            <p className="field-error" role="alert">
              {optionsError}
            </p>
          )}
          {errors.correctIndex && (
            <p className="field-error" role="alert">
              Choose which option is correct
            </p>
          )}
        </fieldset>

        <div className="row form-actions">
          <Link to="/admin/questions" className="btn btn--secondary">
            Cancel
          </Link>
          <button className="btn" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : id ? 'Save changes' : 'Add question'}
          </button>
        </div>
      </form>
    </section>
  );
}
