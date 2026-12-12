import type { ReactNode } from 'react';
import { Link, Navigate } from 'react-router';
import type { PermissionKey } from '@starter/shared/auth';
import { PageHeader, Panel } from './ui';
import { useAuth, usePermission } from '../module/auth';

export function RequireAuth({ children }: { readonly children: ReactNode }) {
  const { status } = useAuth();
  if (status !== 'authenticated') return <Navigate to="/login" replace />;
  return children;
}

export function RequirePermission({
  children,
  permission,
}: {
  readonly children: ReactNode;
  readonly permission: PermissionKey;
}) {
  const allowed = usePermission(permission);

  if (!allowed) {
    return (
      <div className="space-y-3.5">
        <PageHeader breadcrumb="Access" title="Permission required" />
        <Panel>
          <div className="p-4">
            <p className="max-w-[80ch] text-body text-fg-2">
              This page needs <span className="font-mono text-fg-1">{permission}</span>. Ask an
              admin to add it to one of your roles.
            </p>
            <Link to="/" className="btn btn-secondary mt-3">
              Return to overview
            </Link>
          </div>
        </Panel>
      </div>
    );
  }

  return children;
}
