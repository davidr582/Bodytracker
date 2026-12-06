import { Text } from 'react-native';
import type { statistics } from '@/domain/statistics';
import { colors } from '@/theme/theme';

export function GoalEstimate({ summary }: { summary: ReturnType<typeof statistics> }) {
  const message = summary.reached ? 'Zielgewicht erreicht.' : summary.estimatedDate
    ? `Geschätztes Zieldatum: ${summary.estimatedDate.toLocaleDateString('de-DE')}. Berechnet ab der letzten Messung anhand deiner gewünschten Abnahme. Der tatsächliche Verlauf kann abweichen.`
    : 'Noch keine Schätzung verfügbar. Dafür brauchst du eine Messung, ein Zielgewicht und eine gewünschte Abnahme pro Woche.';
  return <Text style={{ color: colors.muted, fontSize: 15, lineHeight: 23 }}>{message}</Text>;
}
