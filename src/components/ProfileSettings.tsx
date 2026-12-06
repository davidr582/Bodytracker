import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '@/components/Button';
import { BmiStatus } from '@/components/BmiStatus';
import { PrivacyInfo } from '@/components/PrivacyInfo';
import { GoalEstimate } from '@/components/GoalEstimate';
import { Screen } from '@/components/Screen';
import { saveGoal, saveHeight } from '@/database/profile';
import type { UserProfile } from '@/domain/models';
import { optionalPositiveDecimal, statistics } from '@/domain/statistics';
import { useTrackerData } from '@/hooks/useTrackerData';
import { colors } from '@/theme/theme';

export function ProfileSettings({ mode }: { mode: 'goal' | 'height' }) {
  const { data, loading, error, refresh } = useTrackerData();
  const [saved, setSaved] = useState(false);
  return <Screen title={mode === 'goal' ? 'Dein Ziel' : 'Dein Profil'} subtitle={mode === 'goal' ? 'Dein Weg. Dein Tempo.' : 'Persönlich. Lokal. In deiner Hand.'}>
    {loading ? <ActivityIndicator color={colors.primary} /> : error || !data ? <>
      <Text>Dein Profil konnte nicht geladen werden.</Text><Button title="Erneut versuchen" onPress={refresh} />
    </> : <>
      {mode === 'height' ? <BmiStatus entry={data.entries[0] ?? null} heightCm={data.profile.heightCm} /> : null}
      {saved ? <Text accessibilityLiveRegion="polite" style={styles.hint}>Gespeichert.</Text> : null}
      <SettingsForm key={`${mode}-${data.profile.updatedAt}`} mode={mode} profile={data.profile}
        onSaved={() => { setSaved(true); refresh(); }} onChange={() => setSaved(false)} />
      {mode === 'goal' ? <GoalEstimate summary={statistics(data.entries, data.profile)} /> :
        <Text style={styles.hint}>Der BMI wird aus deiner aktuellen Körpergröße und dem jeweiligen Gewicht berechnet. Eine Änderung der Größe aktualisiert auch frühere Einträge.</Text>}
      {mode === 'height' ? <PrivacyInfo /> : null}
    </>}
  </Screen>;
}

function SettingsForm({ mode, profile, onSaved, onChange }: { mode: 'goal' | 'height'; profile: UserProfile; onSaved: () => void; onChange: () => void }) {
  const database = useSQLiteContext();
  const stringify = (value: number | null) => value === null ? '' : String(value).replace('.', ',');
  const [primary, setPrimary] = useState(stringify(mode === 'goal' ? profile.targetWeightKg : profile.heightCm));
  const [weekly, setWeekly] = useState(stringify(profile.weeklyWeightLossKg));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  async function save() {
    if (busy.current) return;
    let value: number | null;
    let rate: number | null = null;
    try {
      value = optionalPositiveDecimal(primary, mode === 'goal' ? 1000 : 300);
      if (mode === 'goal') {
        rate = optionalPositiveDecimal(weekly, 1000);
        if ((value === null) !== (rate === null)) throw new Error('Bitte Zielgewicht und Wochenziel gemeinsam ausfüllen oder beide leeren.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Bitte prüfe deine Eingaben.');
      return;
    }
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      if (mode === 'goal') await saveGoal(database, value, rate);
      else await saveHeight(database, value);
      onSaved();
    } catch {
      setError('Speichern fehlgeschlagen. Bitte erneut versuchen.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  return <View style={styles.form}>
    <Text style={styles.label}>{mode === 'goal' ? 'Zielgewicht (kg)' : 'Körpergröße (cm)'}</Text>
    <TextInput accessibilityLabel={mode === 'goal' ? 'Zielgewicht in Kilogramm' : 'Körpergröße in Zentimetern'}
      style={styles.input} keyboardType="decimal-pad" value={primary} onChangeText={(text) => { setPrimary(text); setError(''); onChange(); }} editable={!saving} maxLength={8} placeholder={mode === 'goal' ? 'z. B. 75' : 'z. B. 180'} />
    {mode === 'goal' ? <>
      <Text style={styles.label}>Gewünschte Abnahme pro Woche (kg)</Text>
      <TextInput accessibilityLabel="Gewünschte Abnahme pro Woche in Kilogramm" style={styles.input} keyboardType="decimal-pad"
        value={weekly} onChangeText={(text) => { setWeekly(text); setError(''); onChange(); }} editable={!saving} maxLength={8} placeholder="z. B. 0,5" />
    </> : null}
    <Text style={styles.hint}>{mode === 'goal' ? 'Beide Felder leeren und speichern, um das Ziel zu entfernen.' : 'Leer lassen und speichern, um die Körpergröße zu entfernen.'}</Text>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <Button title={saving ? 'Wird gespeichert …' : 'Speichern'} onPress={() => { void save(); }} disabled={saving} />
  </View>;
}
const styles = StyleSheet.create({
  form: { gap: 16 },
  label: { color: colors.text, fontSize: 16, fontWeight: '600' },
  input: { backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 16, fontSize: 22, color: colors.text },
  hint: { color: colors.muted, fontSize: 14, lineHeight: 22 },
  error: { color: '#A12727', fontSize: 14 },
});
