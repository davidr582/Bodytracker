import type { WeightEntry } from './models';

export type HistoryRange = '7d' | '30d' | '3m' | '6m' | '1y' | 'all' | 'custom';
export type HistoryGrouping = 'daily' | 'weekly' | 'monthly';
export interface DateRange { from: string; to: string }
export interface HistoryPoint { date: string; endDate: string; weightKg: number; days: number }
const DAY = 86_400_000;
export const dateOrdinal = (date: string): number => Date.parse(`${date}T00:00:00Z`) / DAY;
const fromOrdinal = (day: number): string => new Date(day * DAY).toISOString().slice(0, 10);

export function localDateKey(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
export function displayDate(date: string): string {
  return date.split('-').reverse().join('.');
}
export function parseHistoryDate(text: string): string | null {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(text.trim());
  if (!match) return null;
  const key = `${match[3]}-${match[2]}-${match[1]}`;
  const ordinal = dateOrdinal(key);
  return Number(match[3]) >= 1900 && Number.isFinite(ordinal) && fromOrdinal(ordinal) === key ? key : null;
}
function monthsBefore(today: string, months: number): string {
  const date = new Date(`${today}T00:00:00Z`);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() - months);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date.toISOString().slice(0, 10);
}
export function resolveHistoryRange(range: Exclude<HistoryRange, 'custom'>, entries: Pick<WeightEntry, 'measurementDate'>[], now = new Date()): DateRange {
  const to = localDateKey(now);
  let from = to;
  if (range === '7d' || range === '30d') from = fromOrdinal(dateOrdinal(to) - (range === '7d' ? 6 : 29));
  else if (range === 'all') from = entries.reduce((oldest, entry) => entry.measurementDate < oldest ? entry.measurementDate : oldest, to);
  else from = monthsBefore(to, range === '3m' ? 3 : range === '6m' ? 6 : 12);
  return { from, to };
}
export function filterHistory<T extends Pick<WeightEntry, 'measurementDate'>>(entries: T[], range: DateRange): T[] {
  return entries.filter((entry) => entry.measurementDate >= range.from && entry.measurementDate <= range.to);
}
function dailyPoints(entries: WeightEntry[]): HistoryPoint[] {
  const groups = new Map<string, { total: number; count: number }>();
  for (const entry of entries) {
    const group = groups.get(entry.measurementDate) ?? { total: 0, count: 0 };
    group.total += entry.weightKg;
    group.count++;
    groups.set(entry.measurementDate, group);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, group]) => ({
    date, endDate: date, weightKg: group.total / group.count, days: 1,
  }));
}
function bucketStart(date: string, grouping: HistoryGrouping): string {
  if (grouping === 'monthly') return `${date.slice(0, 7)}-01`;
  if (grouping === 'weekly') {
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    return fromOrdinal(dateOrdinal(date) - (weekday + 6) % 7);
  }
  return date;
}
export function historySeries(entries: WeightEntry[], range: DateRange, grouping: HistoryGrouping): HistoryPoint[] {
  const daily = dailyPoints(filterHistory(entries, range));
  if (grouping === 'daily') return daily;
  const buckets = new Map<string, HistoryPoint[]>();
  for (const point of daily) {
    const key = bucketStart(point.date, grouping);
    const bucket = buckets.get(key) ?? [];
    bucket.push(point);
    buckets.set(key, bucket);
  }
  return [...buckets.entries()].map(([start, points]) => {
    const end = grouping === 'weekly' ? fromOrdinal(dateOrdinal(start) + 6)
      : new Date(Date.UTC(Number(start.slice(0, 4)), Number(start.slice(5, 7)), 0)).toISOString().slice(0, 10);
    return { date: start < range.from ? range.from : start, endDate: end > range.to ? range.to : end,
      weightKg: points.reduce((sum, point) => sum + point.weightKg, 0) / points.length, days: points.length };
  });
}

/** Rolling calendar-day mean, including history before the visible interval.
 * Only emit points on measured days. Missing days are never zero-filled.
 */
export function sevenDayTrend(entries: WeightEntry[], range: DateRange): HistoryPoint[] {
  const daily = dailyPoints(entries);
  const result: HistoryPoint[] = [];
  let left = 0, sum = 0;
  for (let right = 0; right < daily.length; right++) {
    const point = daily[right]!;
    sum += point.weightKg;
    while (dateOrdinal(daily[left]!.date) < dateOrdinal(point.date) - 6) sum -= daily[left++]!.weightKg;
    if (point.date >= range.from && point.date <= range.to) result.push({ ...point, weightKg: sum / (right - left + 1), days: right - left + 1 });
  }
  return result;
}
