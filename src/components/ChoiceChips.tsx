import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme/theme';

export function ChoiceChips<T extends string>({ label, options, value, onChange }: {
  label: string; options: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void;
}) {
  return <View style={styles.section}>
    <Text style={styles.label}>{label}</Text>
    <View style={styles.row}>{options.map((option) => <Pressable key={option.value}
      accessibilityRole="radio" accessibilityState={{ checked: option.value === value }} accessibilityLabel={option.label}
      onPress={() => onChange(option.value)} style={[styles.chip, value === option.value && styles.active]}>
      <Text style={{ color: value === option.value ? colors.surface : colors.primary, fontWeight: '600' }}>{option.label}</Text>
    </Pressable>)}</View>
  </View>;
}
const styles = StyleSheet.create({
  section: { gap: 10 }, label: { color: colors.text, fontSize: 16, fontWeight: '600' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 12, minHeight: 44, borderRadius: 22, backgroundColor: colors.primarySoft },
  active: { backgroundColor: colors.primary },
});
