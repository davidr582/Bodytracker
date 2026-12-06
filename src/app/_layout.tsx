import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { cleanupDeletedPhotos } from '@/database/entryMutations';
import { listStoredPhotoPaths, removePhoto } from '@/storage/photos';
import { cleanupOrphanPhotos } from '@/database/photoMaintenance';
import { StatusBar } from 'expo-status-bar';
import { Suspense } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { databaseName, initializeDatabase } from '@/database/initialize';
import { colors } from '@/theme/theme';

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View style={styles.center}>
      <Text style={styles.title}>Bodytracker konnte nicht starten</Text>
      <Text style={styles.text}>Bitte versuche es erneut. Deine lokalen Daten werden nicht zurückgesetzt.</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={styles.button}>
        <Text style={styles.buttonText}>Erneut versuchen</Text>
      </Pressable>
    </View>
  );
}

async function initializeApp(database: SQLiteDatabase) {
  await initializeDatabase(database);
  // Cleanup failures never block access to the user's remaining data.
  try { await cleanupDeletedPhotos(database, removePhoto); } catch { /* Retry next start. */ }
  try { await cleanupOrphanPhotos(database, { list: listStoredPhotoPaths, remove: removePhoto }); } catch { /* Never delete on a failed reference query. */ }
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Suspense fallback={
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.text}>Lokale Daten werden vorbereitet …</Text>
        </View>
      }>
        <SQLiteProvider databaseName={databaseName} onInit={initializeApp} useSuspense>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" />
          </Stack>
        </SQLiteProvider>
      </Suspense>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 20, padding: 32, backgroundColor: colors.background },
  title: { fontSize: 22, fontWeight: '600', color: colors.text, textAlign: 'center' },
  text: { fontSize: 16, lineHeight: 24, color: colors.muted, textAlign: 'center' },
  button: { backgroundColor: colors.primary, padding: 16, borderRadius: 14 },
  buttonText: { color: colors.surface, fontWeight: '600', fontSize: 16 },
});
