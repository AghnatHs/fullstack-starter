import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import {
  Activity,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth, usePermission } from '../module/auth';
import { Button } from './ui';

export function AppShell() {
  const { logout, user } = useAuth();
  const canReadRoles = usePermission('auth.roles.read');
  const canReadUsers = usePermission('auth.users.read');
  const [signingOut, setSigningOut] = useState(false);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    if (!navOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setNavOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navOpen]);

  async function signOut() {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  }

  function closeNav() {
    setNavOpen(false);
  }

  return (
    <div className="min-h-screen bg-surface-3">
      <a
        href="#main"
        className="absolute left-2 top-2 z-20 -translate-y-[160%] rounded-md border border-brand-70 bg-surface-1 px-3 py-2 text-body-sm text-brand-30 focus:translate-y-0"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 flex h-12 items-center gap-3 border-b border-stroke-2 bg-surface-1 px-3 lg:px-5">
        <button
          type="button"
          className="btn btn-secondary lg:hidden"
          aria-controls="module-nav"
          aria-expanded={navOpen}
          onClick={() => setNavOpen((open) => !open)}
        >
          <Menu className="size-3.5" aria-hidden="true" />
          Menu
        </button>

        <Link to="/" className="flex min-h-8 items-center gap-2">
          <ShieldCheck className="size-4 text-brand-70" aria-hidden="true" />
          <span className="text-body font-semibold">Bun Starter</span>
        </Link>
        <span className="hidden text-body-sm text-fg-3 sm:inline">Access control</span>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden max-w-[18rem] truncate text-body-sm text-fg-3 md:inline">
            {user?.email}
          </span>
          <Button variant="ghost" loading={signingOut} onClick={() => void signOut()}>
            <LogOut className="size-3.5" aria-hidden="true" />
            Sign out
          </Button>
        </div>
      </header>

      {navOpen ? (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-x-0 bottom-0 top-12 z-20 bg-fg-1/30 lg:hidden"
          onClick={closeNav}
        />
      ) : null}

      <div className="lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
        <aside
          id="module-nav"
          className={`${navOpen ? 'block' : 'hidden'} fixed bottom-0 left-0 top-12 z-30 w-[232px] overflow-y-auto border-r border-stroke-2 bg-surface-1 p-3 lg:sticky lg:top-12 lg:block lg:h-[calc(100vh-48px)] lg:self-start`}
        >
          <nav aria-label="Main">
            <p className="nav-heading">Access</p>
            <NavLink to="/" end className="nav-link" onClick={closeNav}>
              <LayoutDashboard className="size-4" aria-hidden="true" />
              Overview
            </NavLink>
            {canReadRoles ? (
              <NavLink to="/roles" className="nav-link" onClick={closeNav}>
                <KeyRound className="size-4" aria-hidden="true" />
                Roles
              </NavLink>
            ) : null}
            {canReadUsers ? (
              <NavLink to="/users" className="nav-link" onClick={closeNav}>
                <Users className="size-4" aria-hidden="true" />
                Users
              </NavLink>
            ) : null}

            <p className="nav-heading">System</p>
            <NavLink to="/status" className="nav-link" onClick={closeNav}>
              <Activity className="size-4" aria-hidden="true" />
              Status
            </NavLink>
          </nav>
        </aside>

        <main id="main" className="mx-auto w-full min-w-0 max-w-[1440px] p-4 lg:px-5 lg:pb-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
