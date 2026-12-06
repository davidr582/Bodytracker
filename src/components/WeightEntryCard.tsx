import { StyleSheet, Text, View } from 'react-native';
import { formatMeasurement, formatWeight } from '@/domain/checkIn';
import type { WeightEntry } from '@/domain/models';
import { colors } from '@/theme/theme';
import { bmi } from '@/domain/statistics';
import { router } from 'expo-router';
import { Button } from '@/components/Button';

export function WeightEntryCard({ entry, heightCm = null }: { entry: WeightEntry; heightCm?: number | null }) {
  const value = bmi(entry.weightKg, heightCm);
  return (
    <View style={styles.card}>
      <Text style={styles.date}>{formatMeasurement(entry)}</Text>
      <Text style={styles.weight}>{formatWeight(entry.weightKg)}</Text>
      {value !== null ? <Text style={styles.date}>BMI {value.toLocaleString('de-DE', { maximumFractionDigits: 1 })}</Text> : null}
      <Text style={styles.fasting}>{entry.isFasting ? 'Nüchtern gemessen' : 'Nicht nüchtern gemessen'}</Text>
      {entry.note ? <Text style={styles.note}>{entry.note}</Text> : null}
      <Button title="Bearbeiten / Löschen" onPress={() => router.push({ pathname: '/check-in', params: { id: entry.id } })} />
    </View>
  );
}
const styles = StyleSheet.create({
  card: { padding: 24, gap: 12, borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  date: { color: colors.muted, fontSize: 14 },
  weight: { color: colors.text, fontSize: 36, fontWeight: '700' },
  fasting: { color: colors.primary, fontSize: 14, fontWeight: '600' },
  note: { color: colors.text, fontSize: 16, lineHeight: 24 },
});
