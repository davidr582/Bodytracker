/** UTC timestamp in ISO 8601 format, e.g. 2026-10-07T06:30:00.000Z. */
export type IsoTimestamp = string;

/** Version 1 has exactly one local profile. No account or remote identifier. */
export interface UserProfile {
  id: 1;
  heightCm: number | null;
  targetWeightKg: number | null;
  weeklyWeightLossKg: number | null;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface WeightEntry {
  id: string;
  profileId: UserProfile['id'];
  measuredAt: IsoTimestamp;
  /** Local calendar date YYYY-MM-DD; remains stable when changing time zones. */
  measurementDate: string;
  /** Minutes east of UTC at measurement time. */
  utcOffsetMinutes: number;
  weightKg: number;
  isFasting: boolean;
  note: string | null;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export type PhotoPerspective = 'unspecified' | 'front' | 'side' | 'back';

/** Metadata only. Image files will live in private app storage, never in SQLite. */
export interface ProgressPhoto {
  id: string;
  weightEntryId: WeightEntry['id'];
  /** Relative to the app's private document directory; never a remote URL. */
  relativePath: string;
  perspective: PhotoPerspective;
  createdAt: IsoTimestamp;
}
