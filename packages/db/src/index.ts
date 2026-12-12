import { SQL } from 'bun';
import { type ExtractTablesWithRelations, sql } from 'drizzle-orm';
import { type BunSQLDatabase, type BunSQLQueryResultHKT, drizzle } from 'drizzle-orm/bun-sql';
import type { PgTransaction } from 'drizzle-orm/pg-core';
import * as schema from './schema';

export * from './schema';
export { and, count, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm';

export function createDatabase(url: string) {
  const client = new SQL(url, {
    connectionTimeout: 2,
    connection: { statement_timeout: '2000' },
  });
  const db = drizzle({ client, schema });

  return {
    db,
    async check() {
      await db.execute(sql`SELECT 1`);
    },
    close: () => client.close({ timeout: 5 }),
  };
}

export type Database = BunSQLDatabase<typeof schema>;

/** Transaction-scoped executor handed to every operation inside a transaction. */
export type DatabaseTransaction = PgTransaction<
  BunSQLQueryResultHKT,
  typeof schema,
  ExtractTablesWithRelations<typeof schema>
>;

/** Read-only operations and transaction participants accept either executor. */
export type DatabaseExecutor = Database | DatabaseTransaction;

/**
 * Opens the single transaction that owns an all-or-nothing use case. Pass the
 * resulting executor as the first argument to each participating operation.
 */
export function withTransaction<T>(
  db: Database,
  work: (tx: DatabaseTransaction) => Promise<T>,
): Promise<T> {
  return db.transaction(work);
}
