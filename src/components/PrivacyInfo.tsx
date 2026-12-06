import Constants, { ExecutionEnvironment } from 'expo-constants';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme/theme';

export function PrivacyInfo() {
  const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.title}>Deine Daten bleiben lokal</Text>
    <Text style={styles.text}>Bodytracker überträgt keine Gewichtsdaten oder Fotos. Nicht mehr zugeordnete Fotodateien werden beim Start bereinigt.</Text>
    <Text style={styles.text}>{isExpoGo
      ? 'Du testest in Expo Go. Die Backup-Regeln von Bodytracker gelten erst in einer eigenen installierten App. Expo Go verwendet seine eigenen Systemeinstellungen.'
      : 'Eigene Bodytracker-Builds werden ohne Betriebssystem-Backups konfiguriert. Bei Deinstallation oder Verlust des Geräts können deine Daten nicht wiederhergestellt werden.'}</Text>
  </View>;
}
const styles = StyleSheet.create({
  card: { padding: 20, borderRadius: 20, backgroundColor: colors.primarySoft, gap: 12 },
  title: { fontSize: 18, fontWeight: '600', color: colors.text },
  text: { fontSize: 14, lineHeight: 22, color: colors.muted },
});
