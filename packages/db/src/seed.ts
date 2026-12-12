import { eq } from 'drizzle-orm';
import { PERMISSIONS } from '@starter/shared/auth';
import { createDatabase } from './index';
import {
  authPermissions,
  authRolePermissions,
  authRoles,
  authUserRoles,
  authUsers,
} from './schema';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required.');

const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
const adminPassword = process.env.SEED_ADMIN_PASSWORD;

if (Boolean(adminEmail) !== Boolean(adminPassword)) {
  throw new Error('Set both SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD. Set neither to skip.');
}
if (adminPassword && adminPassword.length < 12) {
  throw new Error('SEED_ADMIN_PASSWORD must have at least 12 characters.');
}

const adminPasswordHash =
  adminEmail && adminPassword
    ? await Bun.password.hash(adminPassword, { algorithm: 'argon2id' })
    : undefined;

const database = createDatabase(url);

try {
  await database.db.transaction(async (tx) => {
    for (const permission of PERMISSIONS) {
      await tx
        .insert(authPermissions)
        .values(permission)
        .onConflictDoUpdate({
          target: authPermissions.key,
          set: { label: permission.label, description: permission.description },
        });
    }

    let adminRoleId = (
      await tx.select({ id: authRoles.id }).from(authRoles).where(eq(authRoles.name, 'admin'))
    )[0]?.id;

    if (!adminRoleId) {
      const [created] = await tx
        .insert(authRoles)
        .values({
          name: 'admin',
          description: 'Full access to every permission. This system role cannot be deleted.',
          isSystem: true,
        })
        .returning({ id: authRoles.id });
      if (!created) throw new Error('Failed to create the admin role.');
      adminRoleId = created.id;
      await tx.insert(authRolePermissions).values(
        PERMISSIONS.map((permission) => ({
          roleId: created.id,
          permissionKey: permission.key,
        })),
      );
    }

    const memberRole = (
      await tx.select({ id: authRoles.id }).from(authRoles).where(eq(authRoles.name, 'member'))
    )[0];
    if (!memberRole) {
      await tx.insert(authRoles).values({
        name: 'member',
        description:
          'Default role for new users. It has no permissions until an admin grants them.',
        isSystem: true,
      });
    }

    if (!adminEmail || !adminPasswordHash) return;

    const existingUser = (
      await tx.select({ id: authUsers.id }).from(authUsers).where(eq(authUsers.email, adminEmail))
    )[0];

    const userId =
      existingUser?.id ??
      (
        await tx
          .insert(authUsers)
          .values({ email: adminEmail, name: 'Admin', passwordHash: adminPasswordHash })
          .returning({ id: authUsers.id })
      )[0]?.id;

    if (!userId) throw new Error('Failed to create the admin user.');

    await tx.insert(authUserRoles).values({ userId, roleId: adminRoleId }).onConflictDoNothing();
  });

  console.log('Seeded permissions and system roles.');
  if (adminEmail) console.log(`Admin user is ready: ${adminEmail}`);
  else console.log('Admin user seed skipped. Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD.');
} finally {
  await database.close();
}
