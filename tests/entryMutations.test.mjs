import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { migrations } from '../src/database/schema.ts';
import { saveEntryWithPhoto } from '../src/database/weightEntries.ts';
import { cleanupDeletedPhotos, deleteEntry, deletePhoto, getEntryForEditing, updateEntry } from '../src/database/entryMutations.ts';
import { formFromEntry, validateCheckIn } from '../src/domain/checkIn.ts';

const input = { weightKg: 80, measuredAt: '2026-10-07T06:30:00.000Z', measurementDate: '2026-10-07', utcOffsetMinutes: 120, isFasting: true, note: null };
function setup(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  for (const migration of migrations) db.exec(migration.sql);
  db.exec("INSERT INTO user_profiles(id, created_at, updated_at) VALUES(1, 'created', 'created')");
  const adapter = {
    runAsync: async (sql, ...params) => db.prepare(sql).run(...params),
    getAllAsync: async (sql, ...params) => db.prepare(sql).all(...params),
    getFirstAsync: async (sql, ...params) => db.prepare(sql).get(...params) ?? null,
    withExclusiveTransactionAsync: async (callback) => {
      db.exec('BEGIN');
      try { await callback(adapter); db.exec('COMMIT'); }
      catch (error) { db.exec('ROLLBACK'); throw error; }
    },
  };
  return { db, adapter };
}

test('version 2 migration preserves version 1 measurements and photo associations', (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(migrations[0].sql);
  db.exec("INSERT INTO user_profiles(id, created_at, updated_at) VALUES(1, 'original', 'original')");
  db.exec(`INSERT INTO weight_entries(id, profile_id, measured_at, measurement_date, utc_offset_minutes, weight_kg, is_fasting, created_at, updated_at)
    VALUES('old-entry', 1, '2026-10-07T06:00:00Z', '2026-10-07', 120, 80, 1, 'original', 'original');
    INSERT INTO progress_photos(id, weight_entry_id, relative_path, perspective, created_at)
    VALUES('old-photo', 'old-entry', 'progress/old-photo.jpg', 'unspecified', 'original');`);
  db.exec(migrations[1].sql);
  assert.equal(db.prepare('SELECT created_at FROM user_profiles').get().created_at, 'original');
  assert.equal(db.prepare('SELECT count(*) AS n FROM pending_photo_deletions').get().n, 0);
  assert.equal(db.prepare('SELECT weight_kg FROM weight_entries').get().weight_kg, 80);
  assert.equal(db.prepare('SELECT weight_entry_id FROM progress_photos').get().weight_entry_id, 'old-entry');
});

test('editing preserves identity, creation time and retained photos', async (t) => {
  const { adapter } = setup(t);
  await saveEntryWithPhoto(adapter, input, 'entry', 'photo', 'progress/photo.jpg');
  const before = await getEntryForEditing(adapter, 'entry');
  await updateEntry(adapter, 'entry', { ...input, weightKg: 79.4, note: "Korrektur '", isFasting: false }, []);
  const after = await getEntryForEditing(adapter, 'entry');
  assert.equal(after.entry.id, before.entry.id);
  assert.equal(after.entry.createdAt, before.entry.createdAt);
  assert.equal(after.entry.weightKg, 79.4);
  assert.equal(after.entry.isFasting, false);
  assert.equal(after.entry.note, "Korrektur '");
  assert.deepEqual(after.photos, before.photos);
});

test('replacement atomically queues only removed files; failed replacement rolls back everything', async (t) => {
  const { adapter, db } = setup(t);
  await saveEntryWithPhoto(adapter, input, 'entry', 'old', 'progress/old.jpg');
  await assert.rejects(updateEntry(adapter, 'entry', { ...input, weightKg: 77 }, ['old'], { id: 'new', relativePath: '../invalid.jpg' }));
  assert.equal((await getEntryForEditing(adapter, 'entry')).entry.weightKg, 80);
  assert.equal((await getEntryForEditing(adapter, 'entry')).photos[0].id, 'old');
  assert.equal(db.prepare('SELECT count(*) AS n FROM pending_photo_deletions').get().n, 0);
  await updateEntry(adapter, 'entry', { ...input, weightKg: 77 }, ['old'], { id: 'new', relativePath: 'progress/new.jpg' });
  assert.equal((await getEntryForEditing(adapter, 'entry')).photos[0].id, 'new');
  assert.equal(db.prepare('SELECT relative_path FROM pending_photo_deletions').get().relative_path, 'progress/old.jpg');
});

test('deleting a photo retains its weight; deleting a measurement queues all remaining photos', async (t) => {
  const { adapter, db } = setup(t);
  await saveEntryWithPhoto(adapter, input, 'entry', 'photo-1', 'progress/photo-1.jpg');
  await updateEntry(adapter, 'entry', input, [], { id: 'photo-2', relativePath: 'progress/photo-2.jpg' });
  await deletePhoto(adapter, 'photo-1');
  assert.equal((await getEntryForEditing(adapter, 'entry')).entry.weightKg, 80);
  assert.equal((await getEntryForEditing(adapter, 'entry')).photos.length, 1);
  await deleteEntry(adapter, 'entry');
  assert.equal(await getEntryForEditing(adapter, 'entry'), null);
  assert.equal(db.prepare('SELECT count(*) AS n FROM progress_photos').get().n, 0);
  assert.equal(db.prepare('SELECT count(*) AS n FROM pending_photo_deletions').get().n, 2);
  await deleteEntry(adapter, 'entry');
  await assert.rejects(updateEntry(adapter, 'entry', input, []));
});

test('failed file deletions remain queued and later retries finish idempotently', async (t) => {
  const { adapter, db } = setup(t);
  await saveEntryWithPhoto(adapter, input, 'entry', 'photo', 'progress/photo.jpg');
  await deleteEntry(adapter, 'entry');
  assert.equal(await cleanupDeletedPhotos(adapter, () => { throw new Error('file busy'); }), 1);
  assert.equal(db.prepare('SELECT count(*) AS n FROM pending_photo_deletions').get().n, 1);
  const removed = [];
  assert.equal(await cleanupDeletedPhotos(adapter, (path) => removed.push(path)), 0);
  assert.deepEqual(removed, ['progress/photo.jpg']);
  assert.equal(await cleanupDeletedPhotos(adapter, () => { throw new Error('must not run'); }), 0);
});

test('editing a weight preserves the original instant and timezone when date/time are unchanged', () => {
  const original = { ...input, id: 'entry', profileId: 1, createdAt: '', updatedAt: '' };
  const form = formFromEntry(original);
  assert.equal(form.time, '08:30');
  const result = validateCheckIn({ ...form, weight: '79,4' }, new Date('2026-10-08T00:00:00Z'), original);
  assert.equal(result.ok, true);
  assert.equal(result.entry.measuredAt, original.measuredAt);
  assert.equal(result.entry.utcOffsetMinutes, 120);
});
