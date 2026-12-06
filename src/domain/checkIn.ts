import type { WeightEntry } from './models';

export interface CheckInForm {
  weight: string;
  date: string;
  time: string;
  isFasting: boolean;
  note: string;
}
export type NewWeightEntry = Pick<WeightEntry, 'weightKg' | 'measuredAt' | 'measurementDate' | 'utcOffsetMinutes' | 'isFasting' | 'note'>;
export type FormErrors = Partial<Record<keyof CheckInForm, string>>;
const pad = (value: number) => String(value).padStart(2, '0');

export function initialCheckIn(now = new Date()): CheckInForm {
  return { weight: '', date: `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()}`,
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`, isFasting: true, note: '' };
}

export function formFromEntry(entry: WeightEntry): CheckInForm {
  const local = new Date(Date.parse(entry.measuredAt) + entry.utcOffsetMinutes * 60_000);
  return { weight: String(entry.weightKg).replace('.', ','), date: entry.measurementDate.split('-').reverse().join('.'),
    time: `${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}`, isFasting: entry.isFasting, note: entry.note ?? '' };
}

export function validateCheckIn(form: CheckInForm, now = new Date(), original?: WeightEntry):
  { ok: true; entry: NewWeightEntry } | { ok: false; errors: FormErrors } {
  const errors: FormErrors = {};
  const weight = form.weight.trim();
  const weightKg = Number(weight.replace(',', '.'));
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(weight) || !Number.isFinite(weightKg) || weightKg <= 0 || weightKg > 1000) {
    errors.weight = 'Bitte gib ein Gewicht größer als 0 bis maximal 1.000 kg mit höchstens zwei Nachkommastellen ein.';
  }
  const date = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(form.date.trim());
  const time = /^(\d{2}):(\d{2})$/.exec(form.time.trim());
  const day = Number(date?.[1]), month = Number(date?.[2]), year = Number(date?.[3]);
  const hour = Number(time?.[1]), minute = Number(time?.[2]);
  const calendarDate = new Date(year, month - 1, day);
  if (!date || year < 1900 || calendarDate.getFullYear() !== year || calendarDate.getMonth() !== month - 1 || calendarDate.getDate() !== day) {
    errors.date = 'Bitte gib ein gültiges Datum als TT.MM.JJJJ ein (ab 1900).';
  }
  if (!time || hour > 23 || minute > 59) errors.time = 'Bitte gib eine gültige Uhrzeit als HH:MM ein.';
  const originalForm = original ? formFromEntry(original) : null;
  const preserveTime = original && originalForm && form.date.trim() === originalForm.date && form.time.trim() === originalForm.time;
  const measuredAt = preserveTime ? new Date(original.measuredAt) : new Date(year, month - 1, day, hour, minute);
  if (!errors.date && !errors.time) {
    if (!preserveTime && (measuredAt.getHours() !== hour || measuredAt.getMinutes() !== minute)) errors.time = 'Diese Uhrzeit existiert wegen der Zeitumstellung nicht.';
    else if (measuredAt.getTime() > now.getTime()) errors.date = 'Die Messung darf nicht in der Zukunft liegen.';
  }
  if (form.note.trim().length > 1000) errors.note = 'Die Notiz darf maximal 1.000 Zeichen enthalten.';
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, entry: { weightKg, measuredAt: measuredAt.toISOString(),
    measurementDate: `${year}-${pad(month)}-${pad(day)}`, utcOffsetMinutes: preserveTime ? original.utcOffsetMinutes : -measuredAt.getTimezoneOffset(),
    isFasting: form.isFasting, note: form.note.trim() || null } };
}

export function formatMeasurement(entry: WeightEntry): string {
  const local = new Date(Date.parse(entry.measuredAt) + entry.utcOffsetMinutes * 60_000);
  const [year, month, day] = entry.measurementDate.split('-');
  return `${day}.${month}.${year} · ${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())} Uhr`;
}
export function formatWeight(weightKg: number): string {
  return `${weightKg.toLocaleString('de-DE', { maximumFractionDigits: 2 })} kg`;
}
