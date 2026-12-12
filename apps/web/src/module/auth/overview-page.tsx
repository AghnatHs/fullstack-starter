import { PERMISSIONS } from '@starter/shared/auth';
import { Link } from 'react-router';
import { KeyRound, Users } from 'lucide-react';
import {
  Badge,
  EmptyState,
  PageHeader,
  Panel,
  SummaryCell,
  SummaryGrid,
  Tag,
} from '../../components/ui';
import { formatDate } from '../../lib/format';
import { useAuth, usePermission } from './auth-provider';

export function OverviewPage() {
  const { user } = useAuth();
  const canReadRoles = usePermission('auth.roles.read');
  const canReadUsers = usePermission('auth.users.read');

  if (!user) return null;

  return (
    <div className="space-y-3.5">
      <PageHeader
        breadcrumb="Access"
        title="Overview"
        meta={
          <Badge tone={user.isActive ? 'success' : 'danger'}>
            {user.isActive ? 'Active' : 'Disabled'}
          </Badge>
        }
        description="The roles and permissions that apply to this account now."
        actions={
          <>
            {canReadRoles ? (
              <Link to="/roles" className="btn btn-secondary">
                <KeyRound className="size-3.5" aria-hidden="true" />
                Manage roles
              </Link>
            ) : null}
            {canReadUsers ? (
              <Link to="/users" className="btn btn-secondary">
                <Users className="size-3.5" aria-hidden="true" />
                Manage users
              </Link>
            ) : null}
          </>
        }
      />

      <SummaryGrid>
        <SummaryCell label="Account" value={<span className="break-all">{user.email}</span>} />
        <SummaryCell
          label="Status"
          value={
            <Badge tone={user.isActive ? 'success' : 'danger'}>
              {user.isActive ? 'Active' : 'Disabled'}
            </Badge>
          }
        />
        <SummaryCell label="Roles" value={user.roles.length} />
        <SummaryCell label="Permissions" value={user.permissions.length} />
      </SummaryGrid>

      <Panel
        title="Roles"
        description="A role grants the union of its permissions."
        actions={<span className="text-body-sm text-fg-3">{user.roles.length} assigned</span>}
      >
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Role</th>
                <th scope="col">Type</th>
                <th scope="col" className="text-right">
                  Permissions
                </th>
                <th scope="col">Updated</th>
              </tr>
            </thead>
            <tbody>
              {user.roles.length > 0 ? (
                user.roles.map((role) => (
                  <tr key={role.id}>
                    <td>
                      <span className="font-mono text-body-sm">{role.name}</span>
                    </td>
                    <td>{role.isSystem ? <Tag>System</Tag> : <Tag>Custom</Tag>}</td>
                    <td className="text-right font-mono tabular-nums">{role.permissions.length}</td>
                    <td className="font-mono text-body-sm tabular-nums">
                      {formatDate(role.updatedAt)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4}>
                    <EmptyState>No roles are assigned to this account.</EmptyState>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel
        title="Effective permissions"
        description="Access is read from the database on every request."
      >
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Permission</th>
                <th scope="col">Description</th>
                <th scope="col">State</th>
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map((permission) => {
                const granted = user.permissions.includes(permission.key);
                return (
                  <tr key={permission.key}>
                    <td>
                      <span className="font-mono text-body-sm">{permission.key}</span>
                    </td>
                    <td>{permission.description}</td>
                    <td>
                      <Badge tone={granted ? 'success' : 'neutral'}>
                        {granted ? 'Granted' : 'Not granted'}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
