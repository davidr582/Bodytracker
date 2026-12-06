import { ActivityIndicator, Text } from 'react-native';
import { Button } from '@/components/Button';
import { HistoryView } from '@/components/HistoryView';
import { useTrackerData } from '@/hooks/useTrackerData';
import { colors } from '@/theme/theme';
import { Screen } from '@/components/Screen';

export default function HistoryScreen() {
  const { data, loading, error, refresh } = useTrackerData();
  return (
    <Screen title="Dein Verlauf" subtitle="Jeder Tag ist Teil deiner Entwicklung.">
      {loading ? <ActivityIndicator color={colors.primary} accessibilityLabel="Verlauf laden" /> : error || !data ? <>
        <Text>Deine Einträge konnten nicht geladen werden.</Text>
        <Button title="Erneut versuchen" onPress={refresh} />
      </> : <HistoryView entries={data.entries} heightCm={data.profile.heightCm} />}
    </Screen>
  );
}
