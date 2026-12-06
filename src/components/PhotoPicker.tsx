import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import { Image, Linking, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { colors } from '@/theme/theme';

export function PhotoPicker({ value, onChange, disabled, onBusyChange }: {
  value: ImagePicker.ImagePickerAsset | null; onChange: (asset: ImagePicker.ImagePickerAsset | null) => void;
  disabled: boolean; onBusyChange: (value: boolean) => void;
}) {
  const [error, setError] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [picking, setPicking] = useState(false);
  const lock = useRef(false);
  async function pick(camera: boolean) {
    if (lock.current || disabled) return;
    lock.current = true;
    setPicking(true);
    onBusyChange(true);
    setError('');
    setBlocked(false);
    try {
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setBlocked(!permission.canAskAgain);
          setError('Die Kamera wurde nicht freigegeben. Du kannst stattdessen ein Foto auswählen.');
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsMultipleSelection: false, allowsEditing: false, quality: 1, exif: false, base64: false };
      const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (!result.canceled && result.assets[0]) onChange(result.assets[0]);
    } catch {
      setError('Das Foto konnte nicht geöffnet werden. Bitte versuche es erneut.');
    } finally {
      lock.current = false;
      setPicking(false);
      onBusyChange(false);
    }
  }
  return <View style={{ gap: 12 }}>
    <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>Progress-Foto (optional)</Text>
    {value ? <>
      <Image source={{ uri: value.uri }} style={{ width: '100%', height: 280, borderRadius: 16 }} resizeMode="contain" accessibilityLabel="Ausgewähltes Progress-Foto" />
      <Button title="Foto entfernen" disabled={disabled || picking} onPress={() => onChange(null)} />
    </> : null}
    <Button title={picking ? 'Foto wird geöffnet …' : 'Foto auswählen'} disabled={disabled || picking} onPress={() => { void pick(false); }} />
    <Button title="Foto aufnehmen" disabled={disabled || picking} onPress={() => { void pick(true); }} />
    {error ? <Text accessibilityRole="alert" style={{ color: '#A12727' }}>{error}</Text> : null}
    {blocked ? <Button title="App-Einstellungen öffnen" onPress={() => { void Linking.openSettings().catch(() => setError('Bitte öffne die App-Berechtigungen in deinen Systemeinstellungen.')); }} /> : null}
    <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>Das Foto wird mit dem Eintrag lokal gespeichert. Bodytracker lädt keine Fotos hoch.</Text>
  </View>;
}
