import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterHistory, historySeries, parseHistoryDate, resolveHistoryRange, sevenDayTrend } from '../src/domain/history.ts';

const entry = (date, weightKg) => ({ measurementDate: date, weightKg });

test('preset ranges include today and correctly clamp calendar months and leap years', () => {
  const now = new Date(2026, 9, 7, 12);
  assert.deepEqual(resolveHistoryRange('7d', [], now), { from: '2026-10-01', to: '2026-10-07' });
  assert.deepEqual(resolveHistoryRange('30d', [], now), { from: '2026-09-08', to: '2026-10-07' });
  assert.equal(resolveHistoryRange('3m', [], new Date(2026, 4, 31)).from, '2026-02-28');
  assert.equal(resolveHistoryRange('6m', [], new Date(2024, 7, 31)).from, '2024-02-29');
  assert.equal(resolveHistoryRange('1y', [], new Date(2024, 1, 29)).from, '2023-02-28');
  assert.equal(resolveHistoryRange('all', [entry('2025-01-01', 80)], now).from, '2025-01-01');
});

test('custom dates validate the full calendar and filter both boundary dates inclusively', () => {
  assert.equal(parseHistoryDate('29.02.2024'), '2024-02-29');
  for (const value of ['29.02.2025', '31.04.2026', '00.01.2026', '01.13.2026', '2026-01-01', '01.01.1899']) assert.equal(parseHistoryDate(value), null);
  assert.equal(filterHistory([entry('2026-10-01', 80), entry('2026-10-07', 81), entry('2026-10-08', 82)], { from: '2026-10-01', to: '2026-10-07' }).length, 2);
});

test('daily and weekly series average days equally and split weeks on Monday', () => {
  const entries = [entry('2026-10-05', 90), entry('2026-10-04', 82), entry('2026-10-04', 86), entry('2026-10-03', 80)];
  const range = { from: '2026-10-01', to: '2026-10-07' };
  const daily = historySeries(entries, range, 'daily');
  assert.deepEqual(daily.map((point) => point.weightKg), [80, 84, 90]);
  const weekly = historySeries(entries, range, 'weekly');
  assert.deepEqual(weekly, [
    { date: '2026-10-01', endDate: '2026-10-04', weightKg: 82, days: 2 },
    { date: '2026-10-05', endDate: '2026-10-07', weightKg: 90, days: 1 },
  ]);
});

test('monthly means separate years and respect partial boundary months', () => {
  const series = historySeries([entry('2025-12-01', 100), entry('2025-12-31', 80), entry('2026-01-01', 78)], { from: '2025-12-20', to: '2026-01-05' }, 'monthly');
  assert.deepEqual(series, [
    { date: '2025-12-20', endDate: '2025-12-31', weightKg: 80, days: 1 },
    { date: '2026-01-01', endDate: '2026-01-05', weightKg: 78, days: 1 },
  ]);
});

test('7-day trend uses earlier history but neither future values nor zero-filled gaps', () => {
  const entries = [entry('2026-09-30', 999), entry('2026-10-01', 80), entry('2026-10-01', 84), entry('2026-10-07', 78), entry('2026-10-08', 76), entry('2026-10-20', 70)];
  const series = sevenDayTrend(entries, { from: '2026-10-07', to: '2026-10-20' });
  assert.deepEqual(series.map((point) => [point.date, point.weightKg, point.days]), [
    ['2026-10-07', 80, 2], ['2026-10-08', 77, 2], ['2026-10-20', 70, 1],
  ]);
});

test('empty, single-point and constant series remain valid', () => {
  const range = { from: '2026-10-07', to: '2026-10-07' };
  assert.deepEqual(historySeries([], range, 'daily'), []);
  assert.deepEqual(sevenDayTrend([], range), []);
  assert.equal(historySeries([entry('2026-10-07', 80)], range, 'weekly')[0].weightKg, 80);
  assert.equal(sevenDayTrend([entry('2026-10-06', 80), entry('2026-10-07', 80)], range)[0].weightKg, 80);
});
