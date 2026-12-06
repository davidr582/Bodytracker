import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { bmi, optionalPositiveDecimal, statistics } from '../src/domain/statistics.ts';
import { getProfile, saveGoal, saveHeight } from '../src/database/profile.ts';
import { migrations } from '../src/database/schema.ts';

const profile = { id: 1, heightCm: 180, targetWeightKg: 80, weeklyWeightLossKg: 0.5, createdAt: '', updatedAt: '' };
const now = new Date(2026, 9, 7, 12);
const entry = (date, weightKg, hour = '08') => ({ id: `${date}-${hour}`, profileId: 1, weightKg,
  measuredAt: `${date}T${hour}:00:00.000Z`, measurementDate: date, utcOffsetMinutes: 0,
  isFasting: true, note: null, createdAt: '', updatedAt: '' });

test('dashboard handles no data and missing goals without fabricated zero values', () => {
  const empty = statistics([], profile, now);
  assert.equal(empty.latest, null);
  assert.equal(empty.change, null);
  assert.equal(empty.progress, null);
  assert.equal(empty.currentWeek.value, null);
  assert.equal(empty.weeklyChange, null);
  const noGoal = statistics([entry('2026-10-07', 90)], { ...profile, targetWeightKg: null }, now);
  assert.equal(noGoal.remaining, null);
  assert.equal(noGoal.progress, null);
  assert.equal(noGoal.estimatedDate, null);
});

test('progress uses first/latest measurement, clamps setbacks and recognizes goal reached', () => {
  const result = statistics([entry('2026-09-01', 100), entry('2026-10-07', 90)], profile, now);
  assert.equal(result.change, -10);
  assert.equal(result.remaining, 10);
  assert.equal(result.progress, 50);
  // 10 kg / 0.5 kg per week = 140 days from the last measurement.
  const expected = new Date(2026, 9, 7 + 140, 12);
  assert.equal(result.estimatedDate.getTime(), expected.getTime());
  assert.equal(statistics([entry('2026-09-01', 100), entry('2026-10-07', 105)], profile, now).progress, 0);
  const reached = statistics([entry('2026-09-01', 100), entry('2026-10-07', 79)], profile, now);
  assert.equal(reached.progress, 100);
  assert.equal(reached.remaining, 0);
  assert.equal(reached.reached, true);
  assert.equal(reached.estimatedDate, null);
  assert.equal(statistics([entry('2026-10-07', 80)], profile, now).progress, 100);
});

test('weekly windows include today, weight days equally and exclude missing/future days', () => {
  const result = statistics([
    entry('2026-10-07', 80), entry('2026-10-07', 84, '09'), entry('2026-10-01', 86),
    entry('2026-09-30', 90), entry('2026-09-24', 94),
    entry('2026-09-23', 200), entry('2026-10-08', 200),
  ], profile, now);
  assert.equal(result.currentWeek.value, 84);
  assert.equal(result.currentWeek.count, 2);
  assert.equal(result.previousWeek.value, 92);
  assert.equal(result.previousWeek.count, 2);
  assert.equal(result.weeklyChange, -8);
});

test('BMI and setting values handle absent, decimal, zero and malformed input', () => {
  assert.equal(bmi(81, 180), 25);
  assert.equal(bmi(81, null), null);
  assert.equal(bmi(81, 0), null);
  assert.equal(optionalPositiveDecimal(' 0,5 ', 1000), 0.5);
  assert.equal(optionalPositiveDecimal('', 300), null);
  for (const value of ['0', '-1', '1e2', '1,234', 'Infinity', '301']) {
    assert.throws(() => optionalPositiveDecimal(value, 300));
  }
});

test('profile updates preserve independent fields and support clearing values', async (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  for (const migration of migrations) db.exec(migration.sql);
  db.exec("INSERT INTO user_profiles(id, created_at, updated_at) VALUES (1, 'created', 'created')");
  const adapter = {
    runAsync: async (sql, ...params) => db.prepare(sql).run(...params),
    getFirstAsync: async (sql, ...params) => db.prepare(sql).get(...params),
  };
  await saveGoal(adapter, 75, 0.5);
  await saveHeight(adapter, 180);
  let saved = await getProfile(adapter);
  assert.equal(saved.targetWeightKg, 75);
  assert.equal(saved.weeklyWeightLossKg, 0.5);
  assert.equal(saved.heightCm, 180);
  assert.equal(saved.createdAt, 'created');
  await saveGoal(adapter, null, null);
  saved = await getProfile(adapter);
  assert.equal(saved.targetWeightKg, null);
  assert.equal(saved.heightCm, 180);
  await saveHeight(adapter, null);
  assert.equal((await getProfile(adapter)).heightCm, null);
});
