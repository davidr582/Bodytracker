import { Pressable, StyleSheet, Text } from 'react-native';
import { colors } from '@/theme/theme';

interface ButtonProps { title: string; onPress: () => void; disabled?: boolean }
export function Button({ title, onPress, disabled = false }: ButtonProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [styles.button, (pressed || disabled) && styles.dimmed]}>
      <Text style={styles.text}>{title}</Text>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  button: { minHeight: 52, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.primary, borderRadius: 16, padding: 16 },
  dimmed: { opacity: 0.55 },
  text: { color: colors.surface, fontSize: 16, fontWeight: '600' },
});
