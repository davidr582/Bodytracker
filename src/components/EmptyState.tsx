import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/theme';

interface EmptyStateProps {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  description: string;
}

export function EmptyState({ icon, title, description }: EmptyStateProps) {
  return (
    <View style={styles.card}>
      <View style={styles.icon}>
        <Ionicons name={icon} size={30} color={colors.primary} accessible={false} />
      </View>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
      <Text style={styles.badge}>In Vorbereitung</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 24, padding: 28, gap: 16, borderWidth: 1, borderColor: colors.border },
  icon: { backgroundColor: colors.primarySoft, borderRadius: 18, padding: 16, alignSelf: 'flex-start' },
  title: { color: colors.text, fontSize: 22, fontWeight: '600' },
  description: { color: colors.muted, fontSize: 16, lineHeight: 25 },
  badge: { color: colors.primary, fontSize: 13, fontWeight: '600', marginTop: 8 },
});
