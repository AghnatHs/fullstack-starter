import { type FormEvent, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { ShieldCheck } from 'lucide-react';
import { Button, ErrorNotice, Field } from '../../components/ui';
import { errorDetails } from './api';
import { useAuth } from './auth-provider';

export function LoginPage() {
  const { login, status } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ message: string; errors?: readonly string[] } | null>(null);

  if (status === 'authenticated') return <Navigate to="/" replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await login({ email, password });
      void navigate('/', { replace: true });
    } catch (nextError) {
      setError(errorDetails(nextError));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface-3">
      <header className="flex h-12 items-center gap-2 border-b border-stroke-2 bg-surface-1 px-3 lg:px-5">
        <ShieldCheck className="size-4 text-brand-70" aria-hidden="true" />
        <span className="text-body font-semibold">Bun Starter</span>
        <span className="text-body-sm text-fg-3">Access control</span>
      </header>

      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-[400px]">
          <section className="panel">
            <div className="border-b border-stroke-2 px-4 py-3">
              <h1 className="text-title">Sign in</h1>
              <p className="mt-1 text-body-sm text-fg-3">
                Use the account from your seed environment.
              </p>
            </div>

            <form onSubmit={submit} className="grid gap-3 p-4">
              {error ? <ErrorNotice message={error.message} errors={error.errors} /> : null}
              <Field
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <Field
                label="Password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <Button type="submit" variant="primary" loading={pending} className="w-full">
                {pending ? 'Signing in...' : 'Sign in'}
              </Button>
            </form>

            <div className="border-t border-stroke-2 px-4 py-3 text-caption text-fg-3">
              Access tokens last 15 minutes. Refresh tokens last 7 days. Permissions apply on the
              next request.
            </div>
          </section>

          <p className="mt-3 text-caption text-fg-3">
            The seed command creates the first admin from SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD.
          </p>
        </div>
      </main>
    </div>
  );
}
