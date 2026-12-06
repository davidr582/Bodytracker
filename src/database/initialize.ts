import type { SQLiteDatabase } from 'expo-sqlite';

import { databaseVersion, migrations } from './schema';

export const databaseName = 'bodytracker.db';

export async function initializeDatabase(database: SQLiteDatabase): Promise<void> {
  await database.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  // The UI is only mounted after this transaction has completed successfully.
  await database.withExclusiveTransactionAsync(async (transaction) => {
    const result = await transaction.getFirstAsync<{ user_version: number }>(
      'PRAGMA user_version',
    );
    const currentVersion = result?.user_version ?? 0;

    if (currentVersion > databaseVersion) {
      throw new Error('This database requires a newer app version.');
    }

    for (const migration of migrations) {
      if (migration.version > currentVersion) {
        await transaction.execAsync(migration.sql);
        await transaction.execAsync(`PRAGMA user_version = ${migration.version}`);
      }
    }

    const timestamp = new Date().toISOString();
    await transaction.runAsync(
      'INSERT OR IGNORE INTO user_profiles (id, created_at, updated_at) VALUES (1, ?, ?)',
      timestamp,
      timestamp,
    );
  });
}
