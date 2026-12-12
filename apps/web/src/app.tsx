import { Link, Route, Routes } from 'react-router';
import { ShieldCheck } from 'lucide-react';
import { AppShell } from './components/app-shell';
import { RequireAuth, RequirePermission } from './components/guard';
import { Skeleton } from './components/ui';
import { LoginPage, OverviewPage, RolesPage, UsersPage, useAuth } from './module/auth';
import { StatusPage } from './module/status';

export function App() {
  const { status } = useAuth();

  if (status === 'checking') {
    return (
      <div className="flex min-h-screen flex-col bg-surface-3">
        <header className="flex h-12 items-center gap-2 border-b border-stroke-2 bg-surface-1 px-3 lg:px-5">
          <ShieldCheck className="size-4 text-brand-70" aria-hidden="true" />
          <span className="text-body font-semibold">Bun Starter</span>
          <span className="text-body-sm text-fg-3">Access control</span>
        </header>
        <main className="flex flex-1 items-center justify-center p-4">
          <div role="status" className="panel w-full max-w-[400px] space-y-3 p-4">
            <span className="visually-hidden">Checking your session...</span>
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-52" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-24" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={<OverviewPage />} />
        <Route
          path="roles"
          element={
            <RequirePermission permission="auth.roles.read">
              <RolesPage />
            </RequirePermission>
          }
        />
        <Route
          path="users"
          element={
            <RequirePermission permission="auth.users.read">
              <UsersPage />
            </RequirePermission>
          }
        />
        <Route path="status" element={<StatusPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-[560px] flex-col justify-center p-4">
      <div className="panel p-4">
        <p className="font-mono text-body-sm text-fg-3">404</p>
        <h1 className="mt-1 text-title">This page does not exist.</h1>
        <p className="mt-1 text-body text-fg-2">Use the link below to return to a real page.</p>
        <Link to="/" className="btn btn-secondary mt-3 w-fit">
          Return to the console
        </Link>
      </div>
    </main>
  );
}
