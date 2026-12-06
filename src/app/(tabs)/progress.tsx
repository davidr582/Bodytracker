import { ActivityIndicator, Text } from 'react-native';
import { Button } from '@/components/Button';
import { ProgressGallery } from '@/components/ProgressGallery';
import { useProgressPhotos } from '@/hooks/useProgressPhotos';
import { colors } from '@/theme/theme';
import { Screen } from '@/components/Screen';

export default function ProgressScreen() {
  const { photos, loading, error, refresh } = useProgressPhotos();
  return (
    <Screen title="Dein Progress" subtitle="Deine Entwicklung ist mehr als eine Zahl.">
      {loading ? <ActivityIndicator color={colors.primary} accessibilityLabel="Fotos laden" /> : error ? <>
        <Text>Deine Fotos konnten nicht geladen werden.</Text>
        <Button title="Erneut versuchen" onPress={refresh} />
      </> : <ProgressGallery photos={photos} onChanged={refresh} />}
    </Screen>
  );
}
