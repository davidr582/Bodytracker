import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import type { ImagePickerAsset } from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Image, KeyboardAvoidingView, Platform, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { saveEntryWithPhoto, saveWeightEntry } from '@/database/weightEntries';
import { PhotoPicker } from '@/components/PhotoPicker';
import { storePhoto, removePhoto, photoUri } from '@/storage/photos';
import { cleanupDeletedPhotos, deleteEntry, getEntryForEditing, updateEntry } from '@/database/entryMutations';
import { formFromEntry, initialCheckIn, validateCheckIn, type CheckInForm, type FormErrors } from '@/domain/checkIn';
import { colors } from '@/theme/theme';

export default function CheckInScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  if (id) return <EditEntryLoader key={String(id)} id={Array.isArray(id) ? id[0] ?? '' : id} />;
  return <EntryEditor />;
}

type Existing = NonNullable<Awaited<ReturnType<typeof getEntryForEditing>>>;
function EditEntryLoader({ id }: { id: string }) {
  const database = useSQLiteContext();
  const [existing, setExisting] = useState<Existing | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    getEntryForEditing(database, id).then((result) => {
      if (active) { setExisting(result); setError(!result); }
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [database, id, attempt]);
  if (existing) return <EntryEditor existing={existing} />;
  return <Screen title="Eintrag bearbeiten" subtitle="Deine gespeicherte Messung">
    {error ? <><Text>Der Eintrag konnte nicht geladen werden oder wurde bereits gelöscht.</Text>
      <Button title="Erneut versuchen" onPress={() => { setError(false); setAttempt((value) => value + 1); }} />
      <Button title="Zurück" onPress={() => router.dismissTo('/')} /></> : <ActivityIndicator color={colors.primary} />}
  </Screen>;
}

function EntryEditor({ existing }: { existing?: Existing }) {
  const database = useSQLiteContext();
  const [form, setForm] = useState(() => existing ? formFromEntry(existing.entry) : initialCheckIn());
  const [errors, setErrors] = useState<FormErrors>({});
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const [photo, setPhoto] = useState<ImagePickerAsset | null>(null);
  const [pickingPhoto, setPickingPhoto] = useState(false);
  const pickingRef = useRef(false);
  const [removedPhotoIds, setRemovedPhotoIds] = useState<string[]>([]);
  const [deleteError, setDeleteError] = useState(false);
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => busy.current || pickingRef.current);
    return () => subscription.remove();
  }, []);

  function update<K extends keyof CheckInForm>(key: K, value: CheckInForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setSaveError(false);
  }
  async function save() {
    if (busy.current || pickingRef.current) return;
    const result = validateCheckIn(form, new Date(), existing?.entry);
    if (!result.ok) { setErrors(result.errors); return; }
    busy.current = true;
    setSaving(true);
    setSaveError(false);
    let storedPath: string | null = null;
    try {
      let addedPhoto: { id: string; relativePath: string } | undefined;
      if (photo) {
        const photoId = randomUUID();
        storedPath = await storePhoto(photo, photoId);
        addedPhoto = { id: photoId, relativePath: storedPath };
      }
      if (existing) await updateEntry(database, existing.entry.id, result.entry, removedPhotoIds, addedPhoto);
      else if (addedPhoto) await saveEntryWithPhoto(database, result.entry, randomUUID(), addedPhoto.id, addedPhoto.relativePath);
      else await saveWeightEntry(database, result.entry);
    } catch {
      if (storedPath) { try { removePhoto(storedPath); } catch { /* Keep the original save error. */ } }
      setSaveError(true);
      busy.current = false;
      setSaving(false);
      return;
    }
    await finish();
  }
  async function finish() {
    let pending = 1;
    try { pending = await cleanupDeletedPhotos(database, removePhoto); } catch { /* Retry on next startup. */ }
    if (pending) Alert.alert('Dateibereinigung ausstehend', 'Die Änderung ist gespeichert. Einige Fotodateien konnten noch nicht entfernt werden. Die App versucht es beim nächsten Start erneut.');
    if (existing && router.canGoBack()) router.back();
    else router.dismissTo('/');
  }
  async function removeEntry() {
    if (!existing || busy.current || pickingRef.current) return;
    busy.current = true;
    setSaving(true);
    setDeleteError(false);
    try { await deleteEntry(database, existing.entry.id); }
    catch { setDeleteError(true); setSaving(false); busy.current = false; return; }
    await finish();
  }
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ gestureEnabled: !saving && !pickingPhoto }} />
      <Screen title={existing ? 'Eintrag bearbeiten' : 'Gewicht eintragen'} subtitle={existing ? 'Korrigiere deine Messung und speichere die Änderungen.' : 'Nimm dir einen Moment für deinen Check-in.'}>
        <View style={styles.field}>
          <Text style={styles.label}>Gewicht in kg</Text>
          <TextInput accessibilityLabel="Gewicht in Kilogramm" style={[styles.input, styles.weight]} value={form.weight}
            onChangeText={(value) => update('weight', value)} keyboardType="decimal-pad" placeholder="z. B. 82,4"
            placeholderTextColor={colors.muted} editable={!saving} maxLength={10} />
          {errors.weight ? <Text accessibilityRole="alert" style={styles.error}>{errors.weight}</Text> : null}
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Datum (TT.MM.JJJJ)</Text>
          <TextInput accessibilityLabel="Datum, Tag Punkt Monat Punkt Jahr" style={styles.input} value={form.date}
            onChangeText={(value) => update('date', value)} placeholder="TT.MM.JJJJ" editable={!saving} maxLength={10} />
          {errors.date ? <Text accessibilityRole="alert" style={styles.error}>{errors.date}</Text> : null}
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Uhrzeit (HH:MM)</Text>
          <TextInput accessibilityLabel="Uhrzeit, Stunde Doppelpunkt Minute" style={styles.input} value={form.time}
            onChangeText={(value) => update('time', value)} placeholder="HH:MM" editable={!saving} maxLength={5} />
          {errors.time ? <Text accessibilityRole="alert" style={styles.error}>{errors.time}</Text> : null}
        </View>
        <View style={styles.row}>
          <Text style={[styles.label, { flex: 1 }]}>Nüchtern gemessen</Text>
          <Switch accessibilityLabel="Nüchtern gemessen" value={form.isFasting} disabled={saving}
            onValueChange={(value) => update('isFasting', value)} trackColor={{ true: colors.primary }} />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Notiz (optional)</Text>
          <TextInput accessibilityLabel="Notiz, optional" style={[styles.input, styles.note]} value={form.note}
            onChangeText={(value) => update('note', value)} multiline maxLength={1000} editable={!saving}
            placeholder="Was möchtest du festhalten?" placeholderTextColor={colors.muted} />
          {errors.note ? <Text accessibilityRole="alert" style={styles.error}>{errors.note}</Text> : null}
        </View>
        {saveError ? <Text accessibilityRole="alert" style={styles.error}>Speichern fehlgeschlagen. Deine Eingaben sind erhalten. Bitte versuche es erneut.</Text> : null}
        {existing?.photos.map((saved) => <View key={saved.id} style={{ gap: 10 }}>
          <StoredPhotoPreview path={saved.relativePath} />
          <Text>{removedPhotoIds.includes(saved.id) ? 'Dieses Foto wird beim Speichern entfernt.' : 'Gespeichertes Foto'}</Text>
          <Button disabled={saving || pickingPhoto} title={removedPhotoIds.includes(saved.id) ? 'Foto behalten' : 'Foto beim Speichern entfernen'}
            onPress={() => setRemovedPhotoIds((ids) => ids.includes(saved.id) ? ids.filter((id) => id !== saved.id) : [...ids, saved.id])} />
        </View>)}
        <PhotoPicker value={photo} onChange={setPhoto} disabled={saving} onBusyChange={(value) => { pickingRef.current = value; setPickingPhoto(value); }} />
        <Button title={saving ? 'Wird verarbeitet …' : existing ? 'Änderungen speichern' : 'Gewicht speichern'} onPress={() => {
          if (removedPhotoIds.length) Alert.alert('Fotos entfernen und speichern?', 'Die markierten Fotos werden endgültig aus Bodytracker entfernt.',
            [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Speichern und entfernen', style: 'destructive', onPress: () => { void save(); } }]);
          else void save();
        }} disabled={saving || pickingPhoto} />
        <Button title="Abbrechen" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} disabled={saving || pickingPhoto} />
        {deleteError ? <Text accessibilityRole="alert" style={styles.error}>Löschen fehlgeschlagen. Bitte erneut versuchen.</Text> : null}
        {existing ? <Button title="Eintrag endgültig löschen" disabled={saving || pickingPhoto} onPress={() => Alert.alert(
          'Eintrag löschen?', 'Diese Messung und alle zugehörigen Progress-Fotos werden endgültig gelöscht. Das lässt sich nicht rückgängig machen.',
          [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Endgültig löschen', style: 'destructive', onPress: () => { void removeEntry(); } }],
        )} /> : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}
function StoredPhotoPreview({ path }: { path: string }) {
  const [failed, setFailed] = useState(false);
  let uri: string | null = null;
  try { uri = photoUri(path); } catch { /* Reject unsupported paths. */ }
  return uri && !failed ? <Image source={{ uri }} resizeMode="contain" style={{ width: '100%', height: 220 }} onError={() => setFailed(true)} accessibilityLabel="Gespeichertes Progress-Foto" />
    : <Text>Foto auf diesem Gerät nicht verfügbar.</Text>;
}
const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { color: colors.text, fontSize: 16, fontWeight: '600' },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 16, fontSize: 18, color: colors.text, minHeight: 52 },
  weight: { fontSize: 32, fontWeight: '600' },
  note: { minHeight: 100, textAlignVertical: 'top' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  error: { color: '#A12727', fontSize: 14, lineHeight: 21 },
});
