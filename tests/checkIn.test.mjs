import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { initialCheckIn, validateCheckIn, formatMeasurement } from '../src/domain/checkIn.ts';
import { getWeightEntries, saveWeightEntry } from '../src/database/weightEntries.ts';
import { migrations } from '../src/database/schema.ts';

const now = new Date(2026, 9, 7, 12, 0);
const validForm = { ...initialCheckIn(now), weight: '82,4', time: '07:30' };

test('prefills local date/time and accepts comma or point, trimming optional notes', () => {
  assert.equal(initialCheckIn(now).date, '07.10.2026');
  assert.equal(initialCheckIn(now).time, '12:00');
  for (const weight of ['82,4', '82.4', ' 82,40 ']) {
    const result = validateCheckIn({ ...validForm, weight, isFasting: false }, now);
    assert.equal(result.ok, true);
    assert.equal(result.entry.weightKg, 82.4);
    assert.equal(result.entry.note, null);
    assert.equal(result.entry.isFasting, false);
    assert.equal(result.entry.measurementDate, '2026-10-07');
    assert.equal(new Date(result.entry.measuredAt).getHours(), 7);
  }
});

test('rejects malformed weights, invalid dates, times, future measurements and long notes', () => {
  for (const weight of ['', '0', '-1', '1e2', 'NaN', '82kg', '82,444', '1.000,5', '1001']) {
    assert.ok(validateCheckIn({ ...validForm, weight }, now).errors.weight);
  }
  for (const date of ['31.02.2026', '29.02.2025', '07.13.2026', '08.10.2026']) {
    assert.ok(validateCheckIn({ ...validForm, date }, now).errors.date);
  }
  for (const time of ['24:00', '12:60', 'abc']) {
    assert.ok(validateCheckIn({ ...validForm, time }, now).errors.time);
  }
  assert.equal(validateCheckIn({ ...validForm, date: '29.02.2024' }, now).ok, true);
  assert.equal(validateCheckIn({ ...validForm, time: '12:01' }, now).ok, false);
  assert.ok(validateCheckIn({ ...validForm, note: 'a'.repeat(1001) }, now).errors.note);
});

test('measurement display retains the recorded clock time and calendar day', () => {
  assert.equal(formatMeasurement({ measuredAt: '2026-10-06T22:30:00.000Z', measurementDate: '2026-10-07', utcOffsetMinutes: 120 }), '07.10.2026 · 00:30 Uhr');
});

test('repository persists through reopening, binds notes safely and sorts by measurement time', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'bodytracker-test-'));
  const filename = join(directory, 'test.db');
  let db;
  const adapter = () => ({
    runAsync: async (sql, ...params) => db.prepare(sql).run(...params),
    getAllAsync: async (sql, ...params) => db.prepare(sql).all(...params),
  });
  try {
    db = new DatabaseSync(filename);
    db.exec('PRAGMA foreign_keys = ON');
    for (const migration of migrations) db.exec(migration.sql);
    db.exec("INSERT INTO user_profiles(id, created_at, updated_at) VALUES(1, 'now', 'now')");
    const note = "Heute gut; '); DROP TABLE weight_entries; --";
    const latest = validateCheckIn({ ...validForm, note, isFasting: false }, now).entry;
    const older = validateCheckIn({ ...validForm, date: '06.10.2026' }, now).entry;
    await saveWeightEntry(adapter(), latest);
    await saveWeightEntry(adapter(), older);
    db.close();
    db = new DatabaseSync(filename);
    const entries = await getWeightEntries(adapter(), 30);
    assert.equal(entries.length, 2);
    assert.equal(entries[0].note, note);
    assert.equal(entries[0].weightKg, 82.4);
    assert.equal(entries[0].isFasting, false);
    assert.equal(entries[1].isFasting, true);
    assert.notEqual(entries[0].id, entries[1].id);
    assert.deepEqual(await getWeightEntries(adapter(), 1), [entries[0]]);
  } finally {
    db?.close();
    rmSync(directory, { recursive: true });
  }
});
