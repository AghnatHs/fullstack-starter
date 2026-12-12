import { z } from 'zod';
import { type DataResponse, DataResponseSchema } from '../http';

export const PERMISSION_KEYS = [
  'auth.roles.read',
  'auth.roles.manage',
  'auth.users.read',
  'auth.users.manage',
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export const PermissionKeySchema = z.enum(PERMISSION_KEYS);

export type Permission = {
  readonly key: PermissionKey;
  readonly label: string;
  readonly description: string;
};

export const PERMISSIONS: readonly Permission[] = [
  {
    key: 'auth.roles.read',
    label: 'Read roles',
    description: 'View roles and their permissions.',
  },
  {
    key: 'auth.roles.manage',
    label: 'Manage roles',
    description: 'Create, update, and delete roles. Change role permissions.',
  },
  {
    key: 'auth.users.read',
    label: 'Read users',
    description: 'View users and their assigned roles.',
  },
  {
    key: 'auth.users.manage',
    label: 'Manage users',
    description: 'Create users and change their assigned roles.',
  },
];

export const PermissionSchema = z.object({
  key: PermissionKeySchema,
  label: z.string(),
  description: z.string(),
});

export const RoleSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  isSystem: z.boolean(),
});

export const RoleSchema = RoleSummarySchema.extend({
  permissions: z.array(PermissionKeySchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const UserSummarySchema = z.object({
  id: z.uuid(),
  email: z.email(),
  name: z.string(),
  isActive: z.boolean(),
  roles: z.array(RoleSummarySchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const AuthenticatedUserSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  name: z.string(),
  isActive: z.boolean(),
  roles: z.array(RoleSchema),
  permissions: z.array(PermissionKeySchema),
});

const EmailSchema = z.string().trim().toLowerCase().pipe(z.email());

export const LoginSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1).max(200),
});

export const RefreshSchema = z.object({
  refreshToken: z.string().min(20).max(500).optional(),
});

export const LogoutSchema = z.object({
  refreshToken: z.string().min(20).max(500).optional(),
});

export const RoleNameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(50)
  .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/, 'Use lowercase letters, digits, and hyphens.');

export const CreateRoleSchema = z.object({
  name: RoleNameSchema,
  description: z.string().trim().max(240).optional(),
  permissions: z.array(PermissionKeySchema).max(PERMISSION_KEYS.length).default([]),
});

export const UpdateRoleSchema = z
  .object({
    name: RoleNameSchema.optional(),
    description: z.string().trim().max(240).nullable().optional(),
  })
  .refine((value) => value.name !== undefined || value.description !== undefined, {
    message: 'Provide a name or a description.',
  });

export const SetRolePermissionsSchema = z.object({
  permissions: z
    .array(PermissionKeySchema)
    .max(PERMISSION_KEYS.length)
    .refine((keys) => new Set(keys).size === keys.length, 'Permissions must be unique.'),
});

export const CreateUserSchema = z.object({
  email: EmailSchema,
  name: z.string().trim().min(1).max(100),
  password: z.string().min(12).max(200),
  roleIds: z.array(z.uuid()).max(20).default([]),
});

export const SetUserRolesSchema = z.object({
  roleIds: z.array(z.uuid()).max(20),
});

export const AuthSessionSchema = z.object({
  accessToken: z.string(),
  accessTokenExpiresAt: z.string(),
  refreshToken: z.string(),
  refreshTokenExpiresAt: z.string(),
  user: AuthenticatedUserSchema,
});

export type RoleSummary = z.infer<typeof RoleSummarySchema>;
export type Role = z.infer<typeof RoleSchema>;
export type UserSummary = z.infer<typeof UserSummarySchema>;
export type AuthenticatedUser = z.infer<typeof AuthenticatedUserSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type RefreshInput = z.infer<typeof RefreshSchema>;
export type LogoutInput = z.infer<typeof LogoutSchema>;
export type CreateRoleInput = z.infer<typeof CreateRoleSchema>;
export type UpdateRoleInput = z.infer<typeof UpdateRoleSchema>;
export type SetRolePermissionsInput = z.infer<typeof SetRolePermissionsSchema>;
export type CreateUserInput = z.infer<typeof CreateUserSchema>;
export type SetUserRolesInput = z.infer<typeof SetUserRolesSchema>;
export type AuthSession = z.infer<typeof AuthSessionSchema>;

export const SessionResponseSchema = DataResponseSchema(AuthSessionSchema);
export const AuthenticatedUserResponseSchema = DataResponseSchema(AuthenticatedUserSchema);
export const RoleResponseSchema = DataResponseSchema(RoleSchema);
export const RolesResponseSchema = DataResponseSchema(z.array(RoleSchema));
export const PermissionsResponseSchema = DataResponseSchema(z.array(PermissionSchema));
export const UsersResponseSchema = DataResponseSchema(z.array(UserSummarySchema));
export const UserResponseSchema = DataResponseSchema(UserSummarySchema);

export type SessionResponse = DataResponse<AuthSession>;
export type AuthenticatedUserResponse = DataResponse<AuthenticatedUser>;
export type RoleResponse = DataResponse<Role>;
export type RolesResponse = DataResponse<Role[]>;
export type PermissionsResponse = DataResponse<Permission[]>;
export type UsersResponse = DataResponse<UserSummary[]>;
export type UserResponse = DataResponse<UserSummary>;
