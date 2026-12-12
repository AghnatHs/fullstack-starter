import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import type { Role, UserSummary } from '@starter/shared/auth';
import {
  Badge,
  Button,
  EmptyState,
  ErrorNotice,
  Field,
  PageHeader,
  Panel,
  SummaryCell,
  SummaryGrid,
  TableSkeleton,
  Tag,
} from '../../components/ui';
import { formatDate, pluralize } from '../../lib/format';
import { authKeys, createUser, errorDetails, fetchRoles, fetchUsers, setUserRoles } from './api';
import { usePermission } from './auth-provider';

type Notice = { readonly message: string; readonly errors?: readonly string[] };

export function UsersPage() {
  const canManage = usePermission('auth.users.manage');
  const canReadRoles = usePermission('auth.roles.read');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const detailRef = useRef<HTMLDivElement>(null);
  const usersQuery = useQuery({ queryKey: authKeys.users, queryFn: fetchUsers });
  const rolesQuery = useQuery({
    queryKey: authKeys.roles,
    queryFn: fetchRoles,
    enabled: canReadRoles,
  });
  const users = usersQuery.data ?? [];
  const selectedUser = users.find((user) => user.id === selectedId);

  useEffect(() => {
    if (selectedId) detailRef.current?.scrollIntoView({ block: 'start' });
  }, [selectedId]);

  const actions =
    canManage && !showCreate && !selectedUser ? (
      <Button
        variant="primary"
        onClick={() => {
          setShowCreate(true);
          setSelectedId(null);
        }}
      >
        <Plus className="size-3.5" aria-hidden="true" />
        New user
      </Button>
    ) : null;

  return (
    <div className="space-y-3.5">
      <PageHeader
        breadcrumb="Access"
        title="Users"
        description="A user gets the union of the permissions from every assigned role. Select a user to change roles."
        actions={actions}
      />

      {showCreate && canManage ? <CreateUserForm onCancel={() => setShowCreate(false)} /> : null}

      <Panel
        title="Users"
        description="Assign roles here. The backend rejects removal of the last admin."
        actions={
          <span className="text-body-sm text-fg-3">
            {usersQuery.isPending ? 'Loading' : pluralize(users.length, 'user')}
          </span>
        }
      >
        {usersQuery.isPending ? <TableSkeleton columns={5} label="Loading users..." /> : null}

        {usersQuery.isError ? (
          <div className="space-y-2 p-3">
            <ErrorNotice message={errorDetails(usersQuery.error).message} />
            <Button variant="secondary" onClick={() => void usersQuery.refetch()}>
              Try again
            </Button>
          </div>
        ) : null}

        {usersQuery.data ? (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">Status</th>
                  <th scope="col">Roles</th>
                  <th scope="col">Updated</th>
                </tr>
              </thead>
              <tbody>
                {users.length > 0 ? (
                  users.map((user) => (
                    <tr
                      key={user.id}
                      className={user.id === selectedId ? 'bg-surface-selected' : undefined}
                    >
                      <td>
                        <button
                          type="button"
                          className="inline-flex min-h-8 items-center text-left font-semibold text-brand-70 hover:underline max-lg:min-h-11"
                          aria-pressed={user.id === selectedId}
                          onClick={() => {
                            setSelectedId(user.id);
                            setShowCreate(false);
                          }}
                        >
                          {user.name}
                        </button>
                      </td>
                      <td className="break-all">{user.email}</td>
                      <td>
                        <Badge tone={user.isActive ? 'success' : 'danger'}>
                          {user.isActive ? 'Active' : 'Disabled'}
                        </Badge>
                      </td>
                      <td>
                        {user.roles.length > 0 ? (
                          <span className="flex flex-wrap gap-1">
                            {user.roles.map((role) => (
                              <Tag key={role.id}>{role.name}</Tag>
                            ))}
                          </span>
                        ) : (
                          <span className="text-body-sm text-fg-3">No roles</span>
                        )}
                      </td>
                      <td className="font-mono text-body-sm tabular-nums">
                        {formatDate(user.updatedAt)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5}>
                      <EmptyState>
                        No users yet. Run the seed command to create the first admin.
                      </EmptyState>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : null}
      </Panel>

      {selectedUser ? (
        <div ref={detailRef} className="scroll-mt-16">
          <UserDetail
            key={`${selectedUser.id}:${selectedUser.updatedAt}`}
            user={selectedUser}
            roles={rolesQuery.data}
            canManage={canManage}
            canReadRoles={canReadRoles}
            onClose={() => setSelectedId(null)}
          />
        </div>
      ) : null}
    </div>
  );
}

function CreateUserForm({ onCancel }: { readonly onCancel: () => void }) {
  const queryClient = useQueryClient();
  const canReadRoles = usePermission('auth.roles.read');
  const rolesQuery = useQuery({
    queryKey: authKeys.roles,
    queryFn: fetchRoles,
    enabled: canReadRoles,
  });
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<Notice | null>(null);

  const mutation = useMutation({
    mutationFn: createUser,
    onSuccess: async () => {
      setName('');
      setEmail('');
      setPassword('');
      setRoleIds([]);
      setNotice(null);
      await queryClient.invalidateQueries({ queryKey: authKeys.users });
    },
  });

  function toggleRole(roleId: string) {
    setRoleIds((current) =>
      current.includes(roleId)
        ? current.filter((currentRoleId) => currentRoleId !== roleId)
        : [...current, roleId],
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    try {
      await mutation.mutateAsync({ name, email, password, roleIds });
      onCancel();
    } catch (error) {
      setNotice(errorDetails(error));
    }
  }

  return (
    <Panel
      title="New user"
      description="Leave every role unchecked to assign the system member role."
    >
      <form onSubmit={submit} className="grid gap-3 p-3">
        {notice ? <ErrorNotice message={notice.message} errors={notice.errors} /> : null}
        <Field
          label="Name"
          name="name"
          required
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Field
          label="Email"
          name="email"
          type="email"
          required
          autoComplete="off"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          required
          minLength={12}
          maxLength={200}
          autoComplete="new-password"
          hint="At least 12 characters."
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        {canReadRoles && rolesQuery.data ? (
          <fieldset className="grid max-w-[560px] gap-1">
            <legend className="text-label font-semibold">Roles</legend>
            <div className="rounded-md border border-stroke-2">
              {rolesQuery.data.map((role) => (
                <label
                  key={role.id}
                  className="flex min-h-8 items-center gap-2 border-b border-stroke-3 px-2 py-1 text-body last:border-b-0 max-lg:min-h-11"
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-brand-70 max-lg:size-5"
                    checked={roleIds.includes(role.id)}
                    onChange={() => toggleRole(role.id)}
                  />
                  <span className="font-mono text-body-sm">{role.name}</span>
                  {role.isSystem ? <Tag>System</Tag> : null}
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}

        <div className="flex flex-wrap gap-2 border-t border-stroke-2 pt-3">
          <Button type="submit" variant="primary" loading={mutation.isPending}>
            {mutation.isPending ? 'Creating...' : 'Create user'}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function UserDetail({
  canManage,
  canReadRoles,
  onClose,
  roles,
  user,
}: {
  readonly canManage: boolean;
  readonly canReadRoles: boolean;
  readonly onClose: () => void;
  readonly roles: readonly Role[] | undefined;
  readonly user: UserSummary;
}) {
  return (
    <Panel
      title={`User: ${user.name}`}
      actions={
        <>
          <Badge tone={user.isActive ? 'success' : 'danger'}>
            {user.isActive ? 'Active' : 'Disabled'}
          </Badge>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      <div className="space-y-3 p-3">
        <SummaryGrid>
          <SummaryCell label="Email" value={<span className="break-all">{user.email}</span>} />
          <SummaryCell
            label="Status"
            value={
              <Badge tone={user.isActive ? 'success' : 'danger'}>
                {user.isActive ? 'Active' : 'Disabled'}
              </Badge>
            }
          />
          <SummaryCell label="Roles" value={user.roles.length} />
          <SummaryCell
            label="Updated"
            value={
              <span className="font-mono text-body tabular-nums">{formatDate(user.updatedAt)}</span>
            }
          />
        </SummaryGrid>

        {canManage && canReadRoles && roles ? (
          <RoleAssignmentForm user={user} roles={roles} />
        ) : (
          <p className="border-t border-stroke-2 pt-3 text-body-sm text-fg-3">
            {canManage
              ? 'Role assignment needs the auth.roles.read permission.'
              : 'Read-only. Management needs the auth.users.manage permission.'}
          </p>
        )}
      </div>
    </Panel>
  );
}

function RoleAssignmentForm({
  roles,
  user,
}: {
  readonly roles: readonly Role[];
  readonly user: UserSummary;
}) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string[]>(user.roles.map((role) => role.id));
  const [notice, setNotice] = useState<Notice | null>(null);

  const mutation = useMutation({
    mutationFn: (roleIds: string[]) => setUserRoles(user.id, { roleIds }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authKeys.users });
      setNotice(null);
    },
  });

  function toggleRole(roleId: string) {
    setSelected((current) =>
      current.includes(roleId)
        ? current.filter((currentRoleId) => currentRoleId !== roleId)
        : [...current, roleId],
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    try {
      await mutation.mutateAsync(selected);
    } catch (error) {
      setNotice(errorDetails(error));
    }
  }

  return (
    <form onSubmit={submit} className="border-t border-stroke-2 pt-3">
      {notice ? (
        <div className="mb-3">
          <ErrorNotice message={notice.message} errors={notice.errors} />
        </div>
      ) : null}
      <div className="flex items-center justify-between gap-3 pb-2">
        <div>
          <h3 className="text-section font-semibold">Assigned roles</h3>
          <p className="mt-0.5 text-body-sm text-fg-3">
            The backend checks this rule on every save.
          </p>
        </div>
        <Badge tone="info">{selected.length} selected</Badge>
      </div>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col" className="w-10">
                On
              </th>
              <th scope="col">Role</th>
              <th scope="col">Type</th>
              <th scope="col" className="text-right">
                Permissions
              </th>
            </tr>
          </thead>
          <tbody>
            {roles.map((role) => (
              <tr key={role.id}>
                <td>
                  <label className="flex min-h-8 cursor-pointer items-center max-lg:min-h-11">
                    <input
                      type="checkbox"
                      className="size-4 accent-brand-70 max-lg:size-5"
                      aria-label={role.name}
                      checked={selected.includes(role.id)}
                      disabled={mutation.isPending}
                      onChange={() => toggleRole(role.id)}
                    />
                  </label>
                </td>
                <td>
                  <span className="font-mono text-body-sm">{role.name}</span>
                </td>
                <td>{role.isSystem ? <Tag>System</Tag> : <Tag>Custom</Tag>}</td>
                <td className="text-right font-mono tabular-nums">{role.permissions.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 border-t border-stroke-2 pt-3">
        <Button type="submit" variant="primary" loading={mutation.isPending}>
          {mutation.isPending ? 'Saving...' : 'Save roles'}
        </Button>
      </div>
    </form>
  );
}
