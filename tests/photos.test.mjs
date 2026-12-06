import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { migrations } from '../src/database/schema.ts';
import { getPhotos } from '../src/database/photos.ts';
import { saveEntryWithPhoto } from '../src/database/weightEntries.ts';
import { assertPhotoPath, photoRelativePath } from '../src/domain/photoPath.ts';

function database(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec('PRAGMA foreign_keys = ON');
  for (const migration of migrations) db.exec(migration.sql);
  db.exec("INSERT INTO user_profiles(id, created_at, updated_at) VALUES(1, 'created', 'created')");
  const adapter = {
    runAsync: async (sql, ...params) => db.prepare(sql).run(...params),
    getAllAsync: async (sql, ...params) => db.prepare(sql).all(...params),
    withExclusiveTransactionAsync: async (callback) => {
      db.exec('BEGIN');
      try { await callback(adapter); db.exec('COMMIT'); }
      catch (error) { db.exec('ROLLBACK'); throw error; }
    },
  };
  return { db, adapter };
}
const entry = (date, weightKg) => ({ weightKg, measuredAt: `${date}T06:00:00.000Z`, measurementDate: date, utcOffsetMinutes: 120, isFasting: true, note: null });

test('photos retain weight association and are returned chronologically', async (t) => {
  const { adapter } = database(t);
  await saveEntryWithPhoto(adapter, entry('2026-10-07', 80), 'weight-new', 'photo-new', 'progress/photo-new.jpg');
  await saveEntryWithPhoto(adapter, entry('2026-10-01', 82), 'weight-old', 'photo-old', 'progress/photo-old.jpg');
  const photos = await getPhotos(adapter);
  assert.deepEqual(photos.map((photo) => [photo.id, photo.weightKg, photo.measurementDate]), [
    ['photo-old', 82, '2026-10-01'], ['photo-new', 80, '2026-10-07'],
  ]);
  assert.equal(photos[0].relativePath, 'progress/photo-old.jpg');
  assert.equal(photos[0].perspective, 'unspecified');
});

test('photo insert failure rolls back the associated measurement', async (t) => {
  const { db, adapter } = database(t);
  await assert.rejects(saveEntryWithPhoto(adapter, entry('2026-10-07', 80), 'weight', 'photo', 'https://example.com/photo.jpg'));
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM weight_entries').get().n, 0);
  assert.equal((await getPhotos(adapter)).length, 0);
});

test('duplicate photo IDs cannot leave an extra weight entry behind', async (t) => {
  const { db, adapter } = database(t);
  await saveEntryWithPhoto(adapter, entry('2026-10-07', 80), 'weight-1', 'photo', 'progress/photo.jpg');
  await assert.rejects(saveEntryWithPhoto(adapter, entry('2026-10-07', 81), 'weight-2', 'photo', 'progress/photo.jpg'));
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM weight_entries').get().n, 1);
});

test('photo paths only allow generated local JPEGs in the owned progress directory', () => {
  assert.equal(photoRelativePath('a-b-123'), 'progress/a-b-123.jpg');
  assert.doesNotThrow(() => assertPhotoPath('progress/a-b-123.jpg'));
  for (const path of ['../secret.jpg', '/progress/a.jpg', 'progress/../a.jpg', 'https://example.com/a.jpg', 'progress/a.png', 'progress/a%2fb.jpg', 'progress\\a.jpg']) {
    assert.throws(() => assertPhotoPath(path));
  }
  assert.throws(() => photoRelativePath('../a'));
});
