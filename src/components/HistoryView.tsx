import { useMemo, useState } from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Button } from '@/components/Button';
import { ChoiceChips } from '@/components/ChoiceChips';
import { WeightChart } from '@/components/WeightChart';
import { WeightEntryCard } from '@/components/WeightEntryCard';
import { displayDate, filterHistory, historySeries, localDateKey, parseHistoryDate, resolveHistoryRange, sevenDayTrend,
  type DateRange, type HistoryGrouping, type HistoryRange } from '@/domain/history';
import type { WeightEntry } from '@/domain/models';
import { colors } from '@/theme/theme';

const ranges: { value: HistoryRange; label: string }[] = [
  { value: '7d', label: '7 Tage' }, { value: '30d', label: '30 Tage' },
  { value: '3m', label: '3 Monate' }, { value: '6m', label: '6 Monate' },
  { value: '1y', label: '1 Jahr' }, { value: 'all', label: 'Alles' }, { value: 'custom', label: 'Eigener Zeitraum' },
];
const groupings: { value: HistoryGrouping; label: string }[] = [
  { value: 'daily', label: 'Täglich' }, { value: 'weekly', label: 'Wöchentlich' }, { value: 'monthly', label: 'Monatlich' },
];

export function HistoryView({ entries, heightCm }: { entries: WeightEntry[]; heightCm: number | null }) {
  const [rangeName, setRangeName] = useState<HistoryRange>('30d');
  const [grouping, setGrouping] = useState<HistoryGrouping>('daily');
  const [showTrend, setShowTrend] = useState(false);
  const [limit, setLimit] = useState(30);
  const [custom, setCustom] = useState<DateRange>(() => resolveHistoryRange('30d', entries));
  const [from, setFrom] = useState(displayDate(custom.from));
  const [to, setTo] = useState(displayDate(custom.to));
  const [error, setError] = useState('');
  const range = rangeName === 'custom' ? custom : resolveHistoryRange(rangeName, entries);
  const { from: start, to: end } = range;
  const filtered = useMemo(() => filterHistory(entries, { from: start, to: end }), [entries, start, end]);
  const points = useMemo(() => historySeries(entries, { from: start, to: end }, grouping), [entries, start, end, grouping]);
  const trend = useMemo(() => showTrend ? sevenDayTrend(entries, { from: start, to: end }) : [], [entries, start, end, showTrend]);
  function applyCustom() {
    const parsedFrom = parseHistoryDate(from), parsedTo = parseHistoryDate(to);
    if (!parsedFrom || !parsedTo) { setError('Bitte gültige Daten als TT.MM.JJJJ eingeben.'); return; }
    if (parsedFrom > parsedTo) { setError('Das Startdatum muss vor oder am Enddatum liegen.'); return; }
    if (parsedTo > localDateKey()) { setError('Das Enddatum darf nicht in der Zukunft liegen.'); return; }
    setCustom({ from: parsedFrom, to: parsedTo });
    setLimit(30);
    setError('');
  }
  return <>
    <ChoiceChips label="Zeitraum" options={ranges} value={rangeName} onChange={(value) => { setRangeName(value); setLimit(30); }} />
    {rangeName === 'custom' ? <View style={styles.form}>
      <Text style={styles.label}>Von (TT.MM.JJJJ)</Text>
      <TextInput style={styles.input} accessibilityLabel="Startdatum, TT.MM.JJJJ" value={from} onChangeText={setFrom} maxLength={10} />
      <Text style={styles.label}>Bis (TT.MM.JJJJ)</Text>
      <TextInput style={styles.input} accessibilityLabel="Enddatum, TT.MM.JJJJ" value={to} onChangeText={setTo} maxLength={10} />
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Button title="Zeitraum anwenden" onPress={applyCustom} />
    </View> : null}
    <Text style={styles.hint}>Angezeigt: {displayDate(start)} – {displayDate(end)}</Text>
    <ChoiceChips label="Darstellung" options={groupings} value={grouping} onChange={setGrouping} />
    <View style={styles.row}><Text style={[styles.label, { flex: 1 }]}>7-Tage-Trend</Text>
      <Switch accessibilityLabel="7-Tage-Trend anzeigen" value={showTrend} onValueChange={setShowTrend} trackColor={{ true: colors.primary }} />
    </View>
    <WeightChart key={`${start}-${end}-${grouping}`} points={points} trend={trend} range={range} />
    <Text style={styles.hint}>Täglich: Mittel aller Messungen des Tages. Wochen (Montag–Sonntag) und Monate: Mittel der vorhandenen Tageswerte im gewählten Zeitraum. Fehlende Tage bleiben unberücksichtigt; Linien verbinden vorhandene Punkte.</Text>
    {showTrend ? <Text style={styles.hint}>Trend: Tagesmittel des jeweiligen Messtags und der sechs Tage davor, auch vor dem sichtbaren Zeitraum. Er wird nur an Messtagen angezeigt und bleibt unabhängig von der gewählten Darstellung.</Text> : null}
    <Text accessibilityRole="header" style={styles.label}>Einträge im Zeitraum · {filtered.length}</Text>
    {filtered.slice(0, limit).map((entry) => <WeightEntryCard key={entry.id} entry={entry} heightCm={heightCm} />)}
    {filtered.length > limit ? <Button title="Weitere Einträge laden" onPress={() => setLimit((value) => value + 30)} /> : null}
  </>;
}
const styles = StyleSheet.create({
  form: { gap: 10 }, label: { color: colors.text, fontSize: 16, fontWeight: '600' },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14, fontSize: 17, color: colors.text },
  hint: { color: colors.muted, fontSize: 13, lineHeight: 21 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  error: { color: '#A12727', fontSize: 14 },
});
