import type { SQLiteDatabase } from 'expo-sqlite';
import type { NewWeightEntry } from '../domain/checkIn';
import type { WeightEntry } from '../domain/models';

type WeightRow = Omit<WeightEntry, 'isFasting'> & { isFasting: number };
type Database = Pick<SQLiteDatabase, 'runAsync' | 'getAllAsync'>;

export async function saveWeightEntry(database: Database, entry: NewWeightEntry, id: string | null = null): Promise<void> {
  const timestamp = new Date().toISOString();
  await database.runAsync(
    `INSERT INTO weight_entries
      (id, profile_id, measured_at, measurement_date, utc_offset_minutes, weight_kg, is_fasting, note, created_at, updated_at)
     VALUES (COALESCE(?, lower(hex(randomblob(16)))), 1, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id, entry.measuredAt, entry.measurementDate, entry.utcOffsetMinutes,
    entry.weightKg, entry.isFasting ? 1 : 0, entry.note, timestamp, timestamp,
  );
}
export async function saveEntryWithPhoto(database: Pick<SQLiteDatabase, 'withExclusiveTransactionAsync'>,
  entry: NewWeightEntry, entryId: string, photoId: string, relativePath: string): Promise<void> {
  await database.withExclusiveTransactionAsync(async (transaction) => {
    await saveWeightEntry(transaction, entry, entryId);
    await transaction.runAsync(`INSERT INTO progress_photos
      (id, weight_entry_id, relative_path, perspective, created_at) VALUES (?, ?, ?, 'unspecified', ?)`,
      photoId, entryId, relativePath, new Date().toISOString());
  });
}

export async function getWeightEntries(database: Database, limit: number): Promise<WeightEntry[]> {
  const rows = await database.getAllAsync<WeightRow>(
    `SELECT id, profile_id AS profileId, measured_at AS measuredAt,
       measurement_date AS measurementDate, utc_offset_minutes AS utcOffsetMinutes,
       weight_kg AS weightKg, is_fasting AS isFasting, note,
       created_at AS createdAt, updated_at AS updatedAt
     FROM weight_entries WHERE profile_id = 1
     ORDER BY measured_at DESC, created_at DESC, rowid DESC LIMIT ?`, limit,
  );
  return rows.map((row) => ({ ...row, isFasting: row.isFasting === 1 }));
}
