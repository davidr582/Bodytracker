/** Append new migrations; never edit a migration that has shipped. */
export const migrations = [
  {
    version: 1,
    sql: `
      CREATE TABLE user_profiles (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        height_cm REAL CHECK (height_cm > 0),
        target_weight_kg REAL CHECK (target_weight_kg > 0),
        weekly_weight_loss_kg REAL CHECK (weekly_weight_loss_kg > 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE weight_entries (
        id TEXT PRIMARY KEY NOT NULL,
        profile_id INTEGER NOT NULL DEFAULT 1 REFERENCES user_profiles(id) ON DELETE CASCADE,
        measured_at TEXT NOT NULL,
        measurement_date TEXT NOT NULL CHECK (
          measurement_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
        ),
        utc_offset_minutes INTEGER NOT NULL CHECK (utc_offset_minutes BETWEEN -840 AND 840),
        weight_kg REAL NOT NULL CHECK (weight_kg > 0),
        is_fasting INTEGER NOT NULL CHECK (is_fasting IN (0, 1)),
        note TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX weight_entries_by_date ON weight_entries(measurement_date, measured_at);

      CREATE TABLE progress_photos (
        id TEXT PRIMARY KEY NOT NULL,
        weight_entry_id TEXT NOT NULL REFERENCES weight_entries(id) ON DELETE CASCADE,
        relative_path TEXT NOT NULL CHECK (
          length(relative_path) > 0 AND
          substr(relative_path, 1, 1) <> '/' AND
          instr(relative_path, ':') = 0 AND
          instr(relative_path, char(92)) = 0 AND
          instr(relative_path, '..') = 0
        ),
        perspective TEXT NOT NULL DEFAULT 'unspecified'
          CHECK (perspective IN ('unspecified', 'front', 'side', 'back')),
        created_at TEXT NOT NULL
      );
      CREATE INDEX progress_photos_by_entry ON progress_photos(weight_entry_id);
    `,
  },
  {
    version: 2,
    sql: `CREATE TABLE pending_photo_deletions (
      relative_path TEXT PRIMARY KEY NOT NULL,
      created_at TEXT NOT NULL
    );`,
  },
] as const;

export const databaseVersion = migrations[migrations.length - 1]!.version;
