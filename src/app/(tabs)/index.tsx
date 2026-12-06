import { router } from 'expo-router';
import { ActivityIndicator, Text } from 'react-native';
import { Button } from '@/components/Button';
import { WeightEntryCard } from '@/components/WeightEntryCard';
import { useTrackerData } from '@/hooks/useTrackerData';
import { statistics } from '@/domain/statistics';
import { formatWeight } from '@/domain/checkIn';
import { Metric } from '@/components/Metric';
import { GoalEstimate } from '@/components/GoalEstimate';
import { colors } from '@/theme/theme';
import { Screen } from '@/components/Screen';

export default function TodayScreen() {
  const { data, loading, error, refresh } = useTrackerData();
  const summary = data ? statistics(data.entries, data.profile) : null;
  const latest = summary?.latest;
  const weight = (value: number | null | undefined) => value == null ? '–' : formatWeight(value);
  const change = (value: number | null | undefined) => value == null ? '–' : `${value > 0 ? '+' : ''}${formatWeight(value)}`;
  return (
    <Screen title="Dein Überblick" subtitle="Ein kleiner Check-in. Ein Schritt für dich.">
      <Button title="Gewicht eintragen" onPress={() => router.push('/check-in')} />
      {loading ? <ActivityIndicator color={colors.primary} accessibilityLabel="Messungen laden" /> : error ? <>
        <Text>Deine Messung konnte nicht geladen werden.</Text>
        <Button title="Erneut versuchen" onPress={refresh} />
      </> : latest ? <>
        <Text style={{ color: colors.muted, fontSize: 16 }}>Letzte Messung</Text>
        <WeightEntryCard entry={latest} heightCm={data?.profile.heightCm} />
      </> : <Text style={{ color: colors.muted, fontSize: 16, lineHeight: 24 }}>Noch keine Messung vorhanden. Trage dein erstes Gewicht ein, um zu beginnen.</Text>}
      {!loading && !error && summary && data ? <>
        <Metric label="Startgewicht" value={weight(summary.first?.weightKg)} />
        <Metric label="Zielgewicht" value={weight(data.profile.targetWeightKg)} />
        <Metric label="Veränderung seit Beginn" value={change(summary.change)} />
        <Metric label="Verbleibend bis zum Ziel" value={weight(summary.remaining)} />
        <Metric label="Fortschritt zum Ziel" value={summary.progress === null ? '–' : `${Math.floor(summary.progress)} %`} />
        <Metric label={`Letzte 7 Tage · ${summary.currentWeek.count}/7 Tage gemessen`} value={weight(summary.currentWeek.value)} />
        <Metric label={`Vergleich mit den 7 Tagen davor · ${summary.previousWeek.count}/7 Tage gemessen`} value={change(summary.weeklyChange)} />
        <Text style={{ color: colors.muted, lineHeight: 22 }}>Durchschnitt der Tagesmittelwerte, einschließlich heute. Fehlende Messtage werden ausgelassen. Ein Minuszeichen bedeutet Gewichtsabnahme.</Text>
        <GoalEstimate summary={summary} />
      </> : null}
    </Screen>
  );
}
