import type { SQLiteDatabase } from 'expo-sqlite';
import type { NewWeightEntry } from '../domain/checkIn';
import type { ProgressPhoto, WeightEntry } from '../domain/models';

type Transactional = Pick<SQLiteDatabase, 'withExclusiveTransactionAsync'>;
type Queryable = Pick<SQLiteDatabase, 'getAllAsync' | 'getFirstAsync'>;

export async function getEntryForEditing(database: Queryable, id: string) {
  const row = await database.getFirstAsync<Omit<WeightEntry, 'isFasting'> & { isFasting: number }>(
    `SELECT id, profile_id AS profileId, measured_at AS measuredAt, measurement_date AS measurementDate,
      utc_offset_minutes AS utcOffsetMinutes, weight_kg AS weightKg, is_fasting AS isFasting,
      note, created_at AS createdAt, updated_at AS updatedAt FROM weight_entries WHERE id = ? AND profile_id = 1`, id);
  if (!row) return null;
  const photos = await database.getAllAsync<ProgressPhoto>(`SELECT id, weight_entry_id AS weightEntryId,
    relative_path AS relativePath, perspective, created_at AS createdAt FROM progress_photos WHERE weight_entry_id = ?`, id);
  return { entry: { ...row, isFasting: row.isFasting === 1 }, photos };
}

async function queuePhotos(transaction: SQLiteDatabase, entryId: string, ids?: string[]) {
  const photos = await transaction.getAllAsync<{ id: string; relative_path: string }>(
    'SELECT id, relative_path FROM progress_photos WHERE weight_entry_id = ?', entryId);
  for (const photo of photos) {
    if (ids && !ids.includes(photo.id)) continue;
    await transaction.runAsync('INSERT OR IGNORE INTO pending_photo_deletions VALUES (?, ?)', photo.relative_path, new Date().toISOString());
    await transaction.runAsync('DELETE FROM progress_photos WHERE id = ?', photo.id);
  }
}

export async function updateEntry(database: Transactional, id: string, entry: NewWeightEntry,
  removedPhotoIds: string[], addedPhoto?: { id: string; relativePath: string }): Promise<void> {
  await database.withExclusiveTransactionAsync(async (transaction) => {
    const result = await transaction.runAsync(`UPDATE weight_entries SET measured_at = ?, measurement_date = ?,
      utc_offset_minutes = ?, weight_kg = ?, is_fasting = ?, note = ?, updated_at = ? WHERE id = ? AND profile_id = 1`,
      entry.measuredAt, entry.measurementDate, entry.utcOffsetMinutes, entry.weightKg, entry.isFasting ? 1 : 0,
      entry.note, new Date().toISOString(), id);
    if (result.changes !== 1) throw new Error('Entry no longer exists');
    await queuePhotos(transaction, id, removedPhotoIds);
    if (addedPhoto) await transaction.runAsync(`INSERT INTO progress_photos
      (id, weight_entry_id, relative_path, perspective, created_at) VALUES (?, ?, ?, 'unspecified', ?)`,
      addedPhoto.id, id, addedPhoto.relativePath, new Date().toISOString());
  });
}

export async function deleteEntry(database: Transactional, id: string): Promise<void> {
  await database.withExclusiveTransactionAsync(async (transaction) => {
    await queuePhotos(transaction, id);
    await transaction.runAsync('DELETE FROM weight_entries WHERE id = ? AND profile_id = 1', id);
  });
}
export async function deletePhoto(database: Transactional, photoId: string): Promise<void> {
  await database.withExclusiveTransactionAsync(async (transaction) => {
    const photo = await transaction.getFirstAsync<{ weight_entry_id: string }>('SELECT weight_entry_id FROM progress_photos WHERE id = ?', photoId);
    if (photo) await queuePhotos(transaction, photo.weight_entry_id, [photoId]);
  });
}

/** A durable outbox bridges database transactions and filesystem operations.
 * Failed removals remain queued and are retried on next startup/action.
 */
export async function cleanupDeletedPhotos(database: Pick<SQLiteDatabase, 'getAllAsync' | 'runAsync'>,
  removeFile: (path: string) => void | Promise<void>): Promise<number> {
  const paths = await database.getAllAsync<{ relative_path: string }>('SELECT relative_path FROM pending_photo_deletions');
  let remaining = 0;
  for (const { relative_path: path } of paths) {
    try {
      await removeFile(path);
      await database.runAsync('DELETE FROM pending_photo_deletions WHERE relative_path = ?', path);
    } catch { remaining++; }
  }
  return remaining;
}
