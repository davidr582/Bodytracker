import { StyleSheet, Text, View } from 'react-native';
import { bmiCategories, classifyBmi, type BmiCategory } from '@/domain/bmiCategory';
import { formatMeasurement } from '@/domain/checkIn';
import type { WeightEntry } from '@/domain/models';
import { bmi } from '@/domain/statistics';
import { colors } from '@/theme/theme';

const palette: Record<BmiCategory['id'], { background: string; foreground: string }> = {
  underweight: { background: '#E4EFFB', foreground: '#234D78' },
  normal: { background: '#E5F0E9', foreground: '#205D43' },
  overweight: { background: '#FFF1D6', foreground: '#785014' },
  obesity: { background: '#FBE7E5', foreground: '#8A302C' },
};

export function BmiStatus({ entry, heightCm }: { entry: WeightEntry | null; heightCm: number | null }) {
  const value = entry ? bmi(entry.weightKg, heightCm) : null;
  const category = classifyBmi(value);
  if (value === null || !category) {
    return <View style={styles.empty}>
      <Text accessibilityRole="header" style={styles.title}>Dein BMI-Bereich</Text>
      <Text style={styles.hint}>{!heightCm ? 'Speichere deine Körpergröße, um deinen BMI-Bereich zu sehen.' : 'Trage zuerst ein Gewicht unter „Heute“ ein.'}</Text>
    </View>;
  }
  const tint = palette[category.id];
  return <View style={styles.container}>
    <View style={[styles.card, { backgroundColor: tint.background }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: tint.foreground }]}>Dein BMI-Bereich</Text>
      <Text style={[styles.value, { color: tint.foreground }]}>{value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 2 })}</Text>
      <Text style={[styles.category, { color: tint.foreground }]}>{category.label}</Text>
      <Text style={{ color: tint.foreground }}>BMI {category.range}</Text>
      {entry ? <Text style={[styles.hint, { color: tint.foreground }]}>Letzte Messung: {formatMeasurement(entry)}</Text> : null}
    </View>
    <View style={styles.legend}>
      {bmiCategories.map((item) => <View key={item.id} style={styles.row}>
        <View accessibilityElementsHidden importantForAccessibility="no" style={[styles.dot, { backgroundColor: palette[item.id].foreground }]} />
        <Text style={[styles.legendText, item.id === category.id && styles.selected]}>
          {item.label} · {item.range}{item.id === category.id ? ' · Dein Bereich' : ''}
        </Text>
      </View>)}
    </View>
    <Text style={styles.hint}>WHO-Einteilung für Erwachsene, für Frauen und Männer gleich. Die Zuordnung verwendet den ungerundeten BMI. Der BMI ist eine Orientierung und unterscheidet nicht zwischen Muskel- und Fettmasse. Für Kinder, Jugendliche und in der Schwangerschaft ist diese Einordnung nicht geeignet.</Text>
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: 16 },
  empty: { padding: 24, borderRadius: 24, backgroundColor: colors.surface, gap: 12 },
  card: { padding: 24, borderRadius: 24, gap: 10 },
  title: { color: colors.text, fontSize: 20, fontWeight: '600' },
  value: { fontSize: 44, fontWeight: '700' },
  category: { fontSize: 22, fontWeight: '600' },
  hint: { color: colors.muted, fontSize: 14, lineHeight: 22 },
  legend: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { color: colors.muted, fontSize: 14, lineHeight: 21, flex: 1 },
  selected: { color: colors.text, fontWeight: '700' },
});
