import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { migrations } from '../src/database/schema.ts';

function createDatabase(t) {
  const database = new DatabaseSync(':memory:');
  t.after(() => database.close());
  database.exec('PRAGMA foreign_keys = ON');
  for (const migration of migrations) database.exec(migration.sql);
  database.exec("INSERT INTO user_profiles (id, created_at, updated_at) VALUES (1, '2026-10-07T06:00:00Z', '2026-10-07T06:00:00Z')");
  return database;
}

function insertEntry(database, weight = 80, fasting = 1, profileId = 1) {
  database.prepare(`INSERT INTO weight_entries
    (id, profile_id, measured_at, measurement_date, utc_offset_minutes, weight_kg, is_fasting, created_at, updated_at)
    VALUES ('entry-1', ?, '2026-10-07T06:00:00Z', '2026-10-07', 120, ?, ?, '2026-10-07T06:00:00Z', '2026-10-07T06:00:00Z')
  `).run(profileId, weight, fasting);
}

test('schema supports an empty local profile and a measurement without a photo', (t) => {
  const db = createDatabase(t);
  assert.equal(db.prepare('SELECT height_cm FROM user_profiles').get().height_cm, null);
  insertEntry(db);
  const row = db.prepare('SELECT * FROM weight_entries').get();
  assert.equal(row.weight_kg, 80);
  assert.equal(row.is_fasting, 1);
  assert.equal(row.note, null);
  assert.equal(db.prepare('SELECT count(*) AS count FROM progress_photos').get().count, 0);
});

test('constraints reject invalid weights, fasting flags and missing profiles', (t) => {
  const db = createDatabase(t);
  assert.throws(() => insertEntry(db, 0), /CHECK constraint/);
  assert.throws(() => insertEntry(db, -1), /CHECK constraint/);
  assert.throws(() => insertEntry(db, 80, 2), /CHECK constraint/);
  assert.throws(() => insertEntry(db, 80, 1, 2), /FOREIGN KEY constraint/);
  assert.throws(() => db.exec('UPDATE user_profiles SET height_cm = 0'), /CHECK constraint/);
  assert.throws(() => db.exec('UPDATE user_profiles SET weekly_weight_loss_kg = -1'), /CHECK constraint/);
});

test('multiple perspectives attach to one entry and metadata cascades on deletion', (t) => {
  const db = createDatabase(t);
  insertEntry(db);
  const insert = db.prepare("INSERT INTO progress_photos VALUES (?, 'entry-1', ?, ?, '2026-10-07T06:00:00Z')");
  for (const perspective of ['front', 'side', 'back']) {
    insert.run(perspective, `progress/${perspective}.jpg`, perspective);
  }
  assert.equal(db.prepare('SELECT count(*) AS count FROM progress_photos').get().count, 3);
  assert.throws(() => insert.run('remote', 'https://example.com/photo.jpg', 'front'), /CHECK constraint/);
  assert.throws(() => insert.run('traversal', '../photo.jpg', 'front'), /CHECK constraint/);
  db.exec("DELETE FROM weight_entries WHERE id = 'entry-1'");
  assert.equal(db.prepare('SELECT count(*) AS count FROM progress_photos').get().count, 0);
});

test('a failed schema migration rolls back its changes', (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec('BEGIN');
  db.exec(migrations[0].sql);
  assert.throws(() => db.exec('CREATE TABLE user_profiles (id INTEGER)'), /already exists/);
  db.exec('ROLLBACK');
  assert.equal(db.prepare("SELECT count(*) AS count FROM sqlite_master WHERE type = 'table'").get().count, 0);
});
