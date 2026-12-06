import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme/theme';

export function Metric({ label, value }: { label: string; value: string }) {
  return <View style={styles.card}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{value}</Text></View>;
}
const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 18, padding: 20, gap: 8, borderWidth: 1, borderColor: colors.border },
  label: { color: colors.muted, fontSize: 14 },
  value: { color: colors.text, fontSize: 24, fontWeight: '600' },
});
