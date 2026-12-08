import { zodResolver } from '@hookform/resolvers/zod';
import { signupSchema } from '@mot/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { Field } from '../../components/form/Field';
import { PasswordInput } from '../../components/form/PasswordInput';
import { ApiError } from '../../lib/api';
import { applyServerErrors } from '../../lib/formErrors';
import { AuthShell } from './AuthShell';
import { useSignup } from './hooks';

export function SignupPage() {
  const signup = useSignup();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await signup.mutateAsync(values);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError('email', { type: 'server', message: err.message });
        return;
      }
      setFormError(applyServerErrors(err, setError, ['name', 'email', 'password']));
    }
  });

  return (
    <AuthShell>
      <h1>Create an account</h1>
      <p className="muted auth-card__lead">Sign up to take the 10-minute test.</p>

      <form className="stack" onSubmit={onSubmit} noValidate>
        {formError && (
          <div className="alert alert--error" role="alert">
            {formError}
          </div>
        )}

        <Field label="Name" error={errors.name?.message}>
          {({ id, describedBy, invalid }) => (
            <input
              id={id}
              className="input"
              autoComplete="name"
              aria-invalid={invalid}
              aria-describedby={describedBy}
              {...register('name')}
            />
          )}
        </Field>

        <Field label="Email" error={errors.email?.message}>
          {({ id, describedBy, invalid }) => (
            <input
              id={id}
              className="input"
              type="email"
              autoComplete="email"
              inputMode="email"
              aria-invalid={invalid}
              aria-describedby={describedBy}
              {...register('email')}
            />
          )}
        </Field>

        <Field
          label="Password"
          hint="At least 8 characters, with a letter and a number."
          error={errors.password?.message}
        >
          {({ id, describedBy, invalid }) => (
            <PasswordInput
              id={id}
              autoComplete="new-password"
              aria-invalid={invalid}
              aria-describedby={describedBy}
              {...register('password')}
            />
          )}
        </Field>

        <button className="btn btn--block" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Creating account…' : 'Sign up'}
        </button>
      </form>

      <p className="center auth-switch">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthShell>
  );
}
