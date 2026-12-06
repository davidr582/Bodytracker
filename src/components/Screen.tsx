import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '@/theme/theme';

type ScreenProps = PropsWithChildren<{ title: string; subtitle: string }>;

export function Screen({ title, subtitle, children }: ScreenProps) {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.brand}>BODYTRACKER</Text>
          <Text accessibilityRole="header" style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { padding: 24, gap: 24, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { gap: 12, paddingTop: 16 },
  brand: { fontSize: 12, fontWeight: '700', letterSpacing: 2, color: colors.primary },
  title: { fontSize: 34, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 16, lineHeight: 24, color: colors.muted },
});
