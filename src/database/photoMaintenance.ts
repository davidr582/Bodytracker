import type { SQLiteDatabase } from 'expo-sqlite';

interface PhotoMaintenanceFiles {
  list: () => string[];
  remove: (path: string) => void | Promise<void>;
}

/** Startup only, before mounting the UI: no imports/saves may run concurrently.
 * Read the entire reference set first. A DB error must never mean "no photos".
 */
export async function cleanupOrphanPhotos(database: Pick<SQLiteDatabase, 'getAllAsync'>,
  files: PhotoMaintenanceFiles): Promise<{ removed: number; failed: number }> {
  const rows = await database.getAllAsync<{ relative_path: string }>(
    `SELECT relative_path FROM progress_photos UNION SELECT relative_path FROM pending_photo_deletions`);
  const referenced = new Set(rows.map((row) => row.relative_path));
  const candidates = files.list().filter((path) => /^progress\/[a-zA-Z0-9-]+\.jpg$/.test(path) && !referenced.has(path));
  let removed = 0, failed = 0;
  for (const path of candidates) {
    try { await files.remove(path); removed++; } catch { failed++; }
  }
  return { removed, failed };
}
