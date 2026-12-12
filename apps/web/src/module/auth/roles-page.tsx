import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { PERMISSIONS, type Permission, type PermissionKey, type Role } from '@starter/shared/auth';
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
  TextAreaField,
} from '../../components/ui';
import { formatDate, pluralize } from '../../lib/format';
import {
  authKeys,
  createRole,
  deleteRole,
  errorDetails,
  fetchPermissions,
  fetchRoles,
  setRolePermissions,
  updateRole,
} from './api';
import { usePermission } from './auth-provider';

type Notice = { readonly message: string; readonly errors?: readonly string[] };

export function RolesPage() {
  const canManage = usePermission('auth.roles.manage');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const detailRef = useRef<HTMLDivElement>(null);
  const rolesQuery = useQuery({ queryKey: authKeys.roles, queryFn: fetchRoles });
  const permissionsQuery = useQuery({
    queryKey: authKeys.permissions,
    queryFn: fetchPermissions,
  });
  const roles = rolesQuery.data ?? [];
  const selectedRole = roles.find((role) => role.id === selectedId);

  useEffect(() => {
    if (selectedId) detailRef.current?.scrollIntoView({ block: 'start' });
  }, [selectedId]);

  const actions =
    canManage && !showCreate && !selectedRole ? (
      <Button
        variant="primary"
        onClick={() => {
          setShowCreate(true);
          setSelectedId(null);
        }}
      >
        <Plus className="size-3.5" aria-hidden="true" />
        New role
      </Button>
    ) : null;

  return (
    <div className="space-y-3.5">
      <PageHeader
        breadcrumb="Access"
        title="Roles"
        description="A role groups permissions. A user gets the union of the permissions from every assigned role. Keep at least one admin role with auth.roles.manage."
        actions={actions}
      />

      {showCreate && canManage ? <CreateRoleForm onCancel={() => setShowCreate(false)} /> : null}

      <Panel
        title="Roles"
        description="Select a role to change its permissions, name, or description."
        actions={
          <span className="text-body-sm text-fg-3">
            {rolesQuery.isPending ? 'Loading' : pluralize(roles.length, 'role')}
          </span>
        }
      >
        {rolesQuery.isPending ? <TableSkeleton columns={4} label="Loading roles..." /> : null}

        {rolesQuery.isError ? (
          <div className="space-y-2 p-3">
            <ErrorNotice message={errorDetails(rolesQuery.error).message} />
            <Button variant="secondary" onClick={() => void rolesQuery.refetch()}>
              Try again
            </Button>
          </div>
        ) : null}

        {rolesQuery.data ? (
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
                {roles.length > 0 ? (
                  roles.map((role) => (
                    <tr
                      key={role.id}
                      className={role.id === selectedId ? 'bg-surface-selected' : undefined}
                    >
                      <td>
                        <button
                          type="button"
                          className="inline-flex min-h-8 items-center text-left font-semibold text-brand-70 hover:underline max-lg:min-h-11"
                          aria-pressed={role.id === selectedId}
                          onClick={() => {
                            setSelectedId(role.id);
                            setShowCreate(false);
                          }}
                        >
                          {role.name}
                        </button>
                      </td>
                      <td>{role.isSystem ? <Tag>System</Tag> : <Tag>Custom</Tag>}</td>
                      <td className="text-right font-mono tabular-nums">
                        {role.permissions.length}
                      </td>
                      <td className="font-mono text-body-sm tabular-nums">
                        {formatDate(role.updatedAt)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4}>
                      <EmptyState
                        action={
                          canManage ? (
                            <Button variant="secondary" onClick={() => setShowCreate(true)}>
                              Create the first role
                            </Button>
                          ) : undefined
                        }
                      >
                        No roles yet.
                      </EmptyState>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : null}
      </Panel>

      {selectedRole ? (
        <div ref={detailRef} className="scroll-mt-16">
          <RoleDetail
            key={`${selectedRole.id}:${selectedRole.updatedAt}`}
            role={selectedRole}
            permissions={permissionsQuery.data ?? PERMISSIONS}
            canManage={canManage}
            onClose={() => setSelectedId(null)}
          />
        </div>
      ) : null}
    </div>
  );
}

function CreateRoleForm({ onCancel }: { readonly onCancel: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);

  const mutation = useMutation({
    mutationFn: createRole,
    onSuccess: async () => {
      setName('');
      setDescription('');
      setNotice(null);
      await queryClient.invalidateQueries({ queryKey: authKeys.roles });
    },
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    try {
      await mutation.mutateAsync({
        name,
        permissions: [],
        ...(description.trim() ? { description: description.trim() } : {}),
      });
      onCancel();
    } catch (error) {
      setNotice(errorDetails(error));
    }
  }

  return (
    <Panel
      title="New role"
      description="The name is a stable key. Use lowercase letters, digits, and hyphens."
    >
      <form onSubmit={submit} className="grid gap-3 p-3">
        {notice ? <ErrorNotice message={notice.message} errors={notice.errors} /> : null}
        <Field
          label="Name"
          name="name"
          required
          minLength={2}
          maxLength={50}
          pattern="[a-z][a-z0-9]*(?:-[a-z0-9]+)*"
          hint="Example: content-editor"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Field
          label="Description"
          name="description"
          maxLength={240}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        <div className="flex flex-wrap gap-2 border-t border-stroke-2 pt-3">
          <Button type="submit" variant="primary" loading={mutation.isPending}>
            {mutation.isPending ? 'Creating...' : 'Create role'}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function RoleDetail({
  canManage,
  onClose,
  permissions,
  role,
}: {
  readonly canManage: boolean;
  readonly onClose: () => void;
  readonly permissions: readonly Permission[];
  readonly role: Role;
}) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<PermissionKey[]>([...role.permissions]);
  const [name, setName] = useState(role.name);
  const [description, setDescription] = useState(role.description ?? '');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const savePermissions = useMutation({
    mutationFn: (keys: PermissionKey[]) => setRolePermissions(role.id, { permissions: keys }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authKeys.roles });
    },
  });

  const saveDetails = useMutation({
    mutationFn: () =>
      updateRole(role.id, {
        ...(role.isSystem ? {} : { name: name.trim() }),
        description: description.trim() ? description.trim() : null,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authKeys.roles });
    },
  });

  const remove = useMutation({
    mutationFn: () => deleteRole(role.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authKeys.roles });
    },
  });

  function toggle(permission: PermissionKey) {
    setSelected((current) =>
      current.includes(permission)
        ? current.filter((currentPermission) => currentPermission !== permission)
        : [...current, permission],
    );
  }

  async function submitPermissions(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    try {
      await savePermissions.mutateAsync(selected);
    } catch (error) {
      setNotice(errorDetails(error));
    }
  }

  async function submitDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    try {
      await saveDetails.mutateAsync();
    } catch (error) {
      setNotice(errorDetails(error));
    }
  }

  async function confirmRemove() {
    setNotice(null);
    try {
      await remove.mutateAsync();
      onClose();
    } catch (error) {
      setNotice(errorDetails(error));
    }
  }

  return (
    <Panel
      title={`Role: ${role.name}`}
      actions={
        <>
          {role.isSystem ? <Tag>System</Tag> : <Tag>Custom</Tag>}
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      <div className="space-y-3 p-3">
        {notice ? <ErrorNotice message={notice.message} errors={notice.errors} /> : null}

        <SummaryGrid>
          <SummaryCell label="Type" value={role.isSystem ? 'System' : 'Custom'} />
          <SummaryCell label="Permissions" value={role.permissions.length} />
          <SummaryCell
            label="Created"
            value={
              <span className="font-mono text-body tabular-nums">{formatDate(role.createdAt)}</span>
            }
          />
          <SummaryCell
            label="Updated"
            value={
              <span className="font-mono text-body tabular-nums">{formatDate(role.updatedAt)}</span>
            }
          />
        </SummaryGrid>

        <form onSubmit={submitPermissions}>
          <div className="flex items-center justify-between gap-3 border-b border-stroke-2 pb-2">
            <div>
              <h3 className="text-section font-semibold">Permissions</h3>
              <p className="mt-0.5 text-body-sm text-fg-3">
                A change applies to the next request from each affected user.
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
                  <th scope="col">Permission</th>
                  <th scope="col">Description</th>
                </tr>
              </thead>
              <tbody>
                {permissions.map((permission) => (
                  <tr key={permission.key}>
                    <td>
                      <label className="flex min-h-8 cursor-pointer items-center max-lg:min-h-11">
                        <input
                          type="checkbox"
                          className="size-4 accent-brand-70 max-lg:size-5"
                          aria-label={permission.key}
                          checked={selected.includes(permission.key)}
                          disabled={!canManage || savePermissions.isPending}
                          onChange={() => toggle(permission.key)}
                        />
                      </label>
                    </td>
                    <td>
                      <span className="font-mono text-body-sm">{permission.key}</span>
                    </td>
                    <td>
                      {permission.label}. {permission.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {canManage ? (
            <div className="flex flex-wrap gap-2 border-t border-stroke-2 pt-3">
              <Button type="submit" variant="primary" loading={savePermissions.isPending}>
                {savePermissions.isPending ? 'Saving...' : 'Save permissions'}
              </Button>
            </div>
          ) : (
            <p className="border-t border-stroke-2 pt-3 text-body-sm text-fg-3">
              Read-only. Management needs the auth.roles.manage permission.
            </p>
          )}
        </form>

        {canManage ? (
          <form onSubmit={submitDetails} className="grid gap-3 border-t border-stroke-2 pt-3">
            <h3 className="text-section font-semibold">Role details</h3>
            <Field
              label="Name"
              name={`role-name-${role.id}`}
              value={name}
              disabled={role.isSystem}
              minLength={2}
              maxLength={50}
              pattern="[a-z][a-z0-9]*(?:-[a-z0-9]+)*"
              hint={role.isSystem ? 'System role names are fixed.' : undefined}
              onChange={(event) => setName(event.target.value)}
            />
            <TextAreaField
              label="Description"
              name={`role-description-${role.id}`}
              value={description}
              maxLength={240}
              onChange={(event) => setDescription(event.target.value)}
            />
            <div>
              <Button type="submit" variant="secondary" loading={saveDetails.isPending}>
                {saveDetails.isPending ? 'Saving...' : 'Save details'}
              </Button>
            </div>
          </form>
        ) : null}

        {canManage ? (
          <div className="border-t border-stroke-2 pt-3">
            {role.isSystem ? (
              <p className="text-body-sm text-fg-3">
                This is a system role. It cannot be renamed or deleted.
              </p>
            ) : confirmDelete ? (
              <div className="rounded-md border border-danger-bd bg-danger-bg p-3">
                <p className="text-body-sm text-danger-fg">
                  Delete <span className="font-mono">{role.name}</span>? This removes it from every
                  user.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    variant="danger"
                    loading={remove.isPending}
                    onClick={() => void confirmRemove()}
                  >
                    {remove.isPending ? 'Deleting...' : 'Delete role'}
                  </Button>
                  <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <Button variant="danger-outline" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-3.5" aria-hidden="true" />
                Delete role
              </Button>
            )}
          </div>
        ) : null}
      </div>
    </Panel>
  );
}
