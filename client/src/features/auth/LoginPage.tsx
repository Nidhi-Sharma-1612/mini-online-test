import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema } from '@mot/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { Field } from '../../components/form/Field';
import { PasswordInput } from '../../components/form/PasswordInput';
import { applyServerErrors } from '../../lib/formErrors';
import { AuthShell } from './AuthShell';
import { useLogin } from './hooks';

const DEMO_ACCOUNTS = [
  {
    label: 'Demo student',
    hint: 'Take a test',
    email: 'student@demo.com',
    password: 'Student@123',
  },
  {
    label: 'Demo admin',
    hint: 'Manage questions',
    email: 'admin@demo.com',
    password: 'Admin@123',
  },
] as const;

export function LoginPage() {
  const login = useLogin();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  // On success, the user is put in the query cache and the GuestOnly guard
  // redirects to the page they originally asked for.
  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await login.mutateAsync(values);
    } catch (err) {
      setFormError(applyServerErrors(err, setError, ['email', 'password']));
    }
  });

  const fillDemo = (email: string, password: string) => {
    setValue('email', email, { shouldValidate: true });
    setValue('password', password, { shouldValidate: true });
  };

  return (
    <AuthShell>
      <h1>Log in</h1>
      <p className="muted auth-card__lead">Welcome back! Log in to take your test.</p>

      <form className="stack" onSubmit={onSubmit} noValidate>
        {formError && (
          <div className="alert alert--error" role="alert">
            {formError}
          </div>
        )}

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

        <Field label="Password" error={errors.password?.message}>
          {({ id, describedBy, invalid }) => (
            <PasswordInput
              id={id}
              autoComplete="current-password"
              aria-invalid={invalid}
              aria-describedby={describedBy}
              {...register('password')}
            />
          )}
        </Field>

        <button className="btn btn--block" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <p className="center auth-switch">
        New here? <Link to="/signup">Create an account</Link>
      </p>

      <div className="demo-box">
        <p className="demo-box__title">Reviewing the app? Use a demo account</p>
        <div className="demo-box__grid">
          {DEMO_ACCOUNTS.map((d) => (
            <button
              key={d.email}
              type="button"
              className="demo-account"
              aria-describedby={`demo-${d.email}`}
              onClick={() => fillDemo(d.email, d.password)}
            >
              <span className="demo-account__label">{d.label}</span>
              <span className="demo-account__hint" id={`demo-${d.email}`} aria-hidden="true">
                {d.hint}
              </span>
            </button>
          ))}
        </div>
        <p className="demo-box__note">Fills in the form. Then press Log in.</p>
      </div>
    </AuthShell>
  );
}
