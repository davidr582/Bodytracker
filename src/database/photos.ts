import type { SQLiteDatabase } from 'expo-sqlite';
import type { ProgressPhoto } from '../domain/models';

export interface PhotoEntry extends ProgressPhoto {
  measuredAt: string;
  measurementDate: string;
  utcOffsetMinutes: number;
  weightKg: number;
}
export async function getPhotos(database: Pick<SQLiteDatabase, 'getAllAsync'>): Promise<PhotoEntry[]> {
  return database.getAllAsync<PhotoEntry>(`SELECT p.id, p.weight_entry_id AS weightEntryId,
    p.relative_path AS relativePath, p.perspective, p.created_at AS createdAt,
    w.measured_at AS measuredAt, w.measurement_date AS measurementDate,
    w.utc_offset_minutes AS utcOffsetMinutes, w.weight_kg AS weightKg
    FROM progress_photos p JOIN weight_entries w ON w.id = p.weight_entry_id
    WHERE w.profile_id = 1 ORDER BY w.measured_at ASC, p.created_at ASC, p.id ASC`);
}
