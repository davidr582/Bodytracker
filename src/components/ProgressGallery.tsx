import { useRef, useState } from 'react';
import { Alert, Image, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { router } from 'expo-router';
import { cleanupDeletedPhotos, deletePhoto } from '@/database/entryMutations';
import { Button } from '@/components/Button';
import { ChoiceChips } from '@/components/ChoiceChips';
import type { PhotoEntry } from '@/database/photos';
import { formatWeight } from '@/domain/checkIn';
import { displayDate, filterHistory, localDateKey, parseHistoryDate, resolveHistoryRange, type DateRange, type HistoryRange } from '@/domain/history';
import { photoUri, removePhoto } from '@/storage/photos';
import { colors } from '@/theme/theme';

const options: { value: HistoryRange; label: string }[] = [
  { value: '7d', label: '7 Tage' }, { value: '30d', label: '30 Tage' },
  { value: '3m', label: '3 Monate' }, { value: '6m', label: '6 Monate' },
  { value: '1y', label: '1 Jahr' }, { value: 'all', label: 'Alles' }, { value: 'custom', label: 'Eigener Zeitraum' },
];
export function ProgressGallery({ photos, onChanged }: { photos: PhotoEntry[]; onChanged: () => void }) {
  const [period, setPeriod] = useState<HistoryRange>('all');
  const [limit, setLimit] = useState(6);
  const [custom, setCustom] = useState<DateRange>(() => resolveHistoryRange('30d', photos));
  const [from, setFrom] = useState(displayDate(custom.from));
  const [to, setTo] = useState(displayDate(custom.to));
  const [error, setError] = useState('');
  const range = period === 'custom' ? custom : resolveHistoryRange(period, photos);
  const filtered = filterHistory(photos, range);
  function applyRange() {
    const start = parseHistoryDate(from), end = parseHistoryDate(to);
    if (!start || !end || start > end || end > localDateKey()) {
      setError('Bitte einen gültigen Zeitraum als TT.MM.JJJJ eingeben: Start vor Ende, höchstens bis heute.');
      return;
    }
    setCustom({ from: start, to: end });
    setLimit(6);
    setError('');
  }
  return <>
    <ChoiceChips label="Zeitraum" options={options} value={period} onChange={(value) => { setPeriod(value); setLimit(6); }} />
    {period === 'custom' ? <View style={styles.form}>
      <Text style={styles.hint}>Von (TT.MM.JJJJ)</Text>
      <TextInput accessibilityLabel="Foto-Zeitraum von, TT.MM.JJJJ" style={styles.input} value={from} onChangeText={setFrom} maxLength={10} />
      <Text style={styles.hint}>Bis (TT.MM.JJJJ)</Text>
      <TextInput accessibilityLabel="Foto-Zeitraum bis, TT.MM.JJJJ" style={styles.input} value={to} onChangeText={setTo} maxLength={10} />
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Button title="Zeitraum anwenden" onPress={applyRange} />
    </View> : null}
    <Text style={styles.hint}>{displayDate(range.from)} – {displayDate(range.to)} · {filtered.length} Fotos · älteste zuerst</Text>
    {filtered.length === 0 ? <Text style={styles.hint}>Hier sind noch keine Fotos vorhanden. Füge beim nächsten Gewichts-Check-in ein Foto hinzu oder ändere den Zeitraum.</Text> : null}
    {filtered.slice(0, limit).map((photo) => <ProgressPhotoCard key={photo.id} photo={photo} onChanged={onChanged} />)}
    {filtered.length > limit ? <Button title="Weitere Fotos laden" onPress={() => setLimit((value) => value + 6)} /> : null}
  </>;
}
function ProgressPhotoCard({ photo, onChanged }: { photo: PhotoEntry; onChanged: () => void }) {
  const database = useSQLiteContext();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(false);
  const busy = useRef(false);
  async function remove() {
    if (busy.current) return;
    busy.current = true;
    setDeleting(true);
    setError(false);
    try { await deletePhoto(database, photo.id); }
    catch { setError(true); setDeleting(false); busy.current = false; return; }
    let pending = 1;
    try { pending = await cleanupDeletedPhotos(database, removePhoto); } catch { /* Retry next start. */ }
    if (pending) Alert.alert('Dateibereinigung ausstehend', 'Das Foto wurde aus der Galerie entfernt. Die App versucht beim nächsten Start erneut, die lokale Datei zu löschen.');
    onChanged();
  }
  const [failed, setFailed] = useState(false);
  let uri: string | null = null;
  try { uri = photoUri(photo.relativePath); } catch { /* Never render arbitrary or remote URIs. */ }
  return <View style={styles.card}>
    {uri && !failed ? <Image source={{ uri }} resizeMode="contain" onError={() => setFailed(true)}
      style={styles.image} accessibilityLabel={`Progress-Foto vom ${displayDate(photo.measurementDate)}`} />
      : <Text style={styles.hint}>Dieses Foto ist auf dem Gerät nicht verfügbar.</Text>}
    <Text style={styles.date}>{displayDate(photo.measurementDate)}</Text>
    <Text style={styles.weight}>{formatWeight(photo.weightKg)}</Text>
    <Button title="Eintrag bearbeiten" disabled={deleting} onPress={() => router.push({ pathname: '/check-in', params: { id: photo.weightEntryId } })} />
    <Button title={deleting ? 'Wird gelöscht …' : 'Foto löschen'} disabled={deleting} onPress={() => Alert.alert(
      'Foto endgültig löschen?', 'Das Foto wird aus Bodytracker gelöscht. Dein Gewichtseintrag und das Original in deiner Mediathek bleiben erhalten.',
      [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Foto löschen', style: 'destructive', onPress: () => { void remove(); } }],
    )} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>Löschen fehlgeschlagen. Bitte erneut versuchen.</Text> : null}
  </View>;
}
const styles = StyleSheet.create({
  form: { gap: 10 },
  card: { padding: 16, backgroundColor: colors.surface, borderRadius: 24, gap: 10 },
  image: { width: '100%', height: 360, borderRadius: 12, backgroundColor: colors.background },
  date: { color: colors.muted, fontSize: 15 },
  weight: { color: colors.text, fontSize: 24, fontWeight: '600' },
  hint: { color: colors.muted, fontSize: 14, lineHeight: 22 },
  input: { backgroundColor: colors.surface, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border, color: colors.text, fontSize: 17 },
  error: { color: '#A12727' },
});
