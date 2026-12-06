import type { UserProfile, WeightEntry } from './models';

export function bmi(weightKg: number, heightCm: number | null): number | null {
  if (!heightCm || !Number.isFinite(heightCm) || heightCm <= 0 || !Number.isFinite(weightKg) || weightKg <= 0) return null;
  return weightKg / (heightCm / 100) ** 2;
}

export function optionalPositiveDecimal(text: string, maximum: number): number | null {
  const value = text.trim();
  if (!value) return null;
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(value)) throw new Error('Bitte eine Zahl mit maximal zwei Nachkommastellen eingeben.');
  const number = Number(value.replace(',', '.'));
  if (!Number.isFinite(number) || number <= 0 || number > maximum) throw new Error(`Bitte einen Wert größer als 0 bis maximal ${maximum} eingeben.`);
  return number;
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function daysAgo(now: Date, days: number): string {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, 12);
  return dayKey(date);
}

// Each measured calendar day has equal weight, even with multiple check-ins.
function averageDays(entries: WeightEntry[], from: string, to: string) {
  const days = new Map<string, number[]>();
  for (const entry of entries) {
    if (entry.measurementDate < from || entry.measurementDate > to) continue;
    const values = days.get(entry.measurementDate) ?? [];
    values.push(entry.weightKg);
    days.set(entry.measurementDate, values);
  }
  const averages = [...days.values()].map((values) => values.reduce((sum, value) => sum + value, 0) / values.length);
  return { count: days.size, value: averages.length ? averages.reduce((sum, value) => sum + value, 0) / averages.length : null };
}

export function statistics(entries: WeightEntry[], profile: UserProfile, now = new Date()) {
  // Repository order is preserved for measurements sharing a timestamp.
  const ordered = [...entries].sort((a, b) => b.measuredAt.localeCompare(a.measuredAt));
  const latest = ordered[0] ?? null;
  const first = ordered[ordered.length - 1] ?? null;
  const target = profile.targetWeightKg;
  const currentWeek = averageDays(entries, daysAgo(now, 6), daysAgo(now, 0));
  const previousWeek = averageDays(entries, daysAgo(now, 13), daysAgo(now, 7));
  const remaining = latest && target !== null ? Math.max(0, latest.weightKg - target) : null;
  const totalLoss = first && target !== null ? first.weightKg - target : null;
  const reached = latest !== null && target !== null && latest.weightKg <= target;
  const progress = reached ? 100 : latest && first && totalLoss !== null && totalLoss > 0
    ? Math.max(0, Math.min(100, (first.weightKg - latest.weightKg) / totalLoss * 100)) : null;
  let estimatedDate: Date | null = null;
  if (latest && remaining !== null && remaining > 0 && profile.weeklyWeightLossKg && profile.weeklyWeightLossKg > 0) {
    const days = Math.ceil(remaining / profile.weeklyWeightLossKg * 7);
    const [year, month, day] = latest.measurementDate.split('-').map(Number);
    if (year && month && day && days <= 36525) {
      estimatedDate = new Date(year, month - 1, day + days, 12);
    }
  }
  return { latest, first, remaining, progress, reached, estimatedDate,
    change: latest && first ? latest.weightKg - first.weightKg : null,
    currentWeek, previousWeek,
    weeklyChange: currentWeek.value !== null && previousWeek.value !== null ? currentWeek.value - previousWeek.value : null,
  };
}
