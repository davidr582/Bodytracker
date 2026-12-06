import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { Button } from '@/components/Button';
import { formatWeight } from '@/domain/checkIn';
import { dateOrdinal, displayDate, type DateRange, type HistoryPoint } from '@/domain/history';
import { colors } from '@/theme/theme';

const trendColor = '#915612';
export function WeightChart({ points, trend, range }: { points: HistoryPoint[]; trend: HistoryPoint[]; range: DateRange }) {
  const [width, setWidth] = useState(300);
  const [selection, setSelection] = useState(points.length - 1);
  if (!points.length) return <Text style={styles.hint}>Keine Messungen in diesem Zeitraum. Wähle einen anderen Zeitraum oder erfasse ein Gewicht.</Text>;
  const values = [...points, ...trend].map((point) => point.weightKg);
  const minimum = values.reduce((a, b) => Math.min(a, b), Infinity);
  const maximum = values.reduce((a, b) => Math.max(a, b), -Infinity);
  const padding = Math.max(0.5, (maximum - minimum) * 0.15);
  const low = Math.max(0, minimum - padding), high = maximum + padding;
  const start = dateOrdinal(range.from), end = dateOrdinal(range.to);
  const x = (date: string) => end === start ? (width + 32) / 2 : 48 + (dateOrdinal(date) - start) / (end - start) * (width - 64);
  const y = (value: number) => 18 + (high - value) / (high - low) * 164;
  const coordinates = (series: HistoryPoint[]) => series.map((point) => `${x(point.date)},${y(point.weightKg)}`).join(' ');
  const selectedIndex = Math.max(0, Math.min(selection, points.length - 1));
  const selected = points[selectedIndex]!;
  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.title}>Gewichtsverlauf</Text>
    <View onLayout={(event) => setWidth(Math.max(200, event.nativeEvent.layout.width))}
      accessible accessibilityLabel={`Gewichtsdiagramm mit ${points.length} Punkten. Werte zwischen ${formatWeight(minimum)} und ${formatWeight(maximum)}. Einzelne Werte stehen unter dem Diagramm.`}>
      <Svg width="100%" height={224} viewBox={`0 0 ${width} 224`}>
        {[0, 1, 2, 3].map((tick) => {
          const value = low + (high - low) * tick / 3;
          return <ViewTick key={tick} width={width} position={y(value)} label={value.toLocaleString('de-DE', { maximumFractionDigits: 1 })} />;
        })}
        <Polyline points={coordinates(points)} fill="none" stroke={colors.primary} strokeWidth={2.5} />
        {trend.length > 0 ? <Polyline points={coordinates(trend)} fill="none" stroke={trendColor} strokeDasharray="6 4" strokeWidth={2} /> : null}
        {points.length <= 100 ? points.map((point, index) => <Circle key={point.date} cx={x(point.date)} cy={y(point.weightKg)} r={4} fill={colors.primary} onPress={() => setSelection(index)} />) : null}
        {trend.length === 1 ? <Circle cx={x(trend[0]!.date)} cy={y(trend[0]!.weightKg)} r={4} fill={trendColor} /> : null}
        <Circle cx={x(selected.date)} cy={y(selected.weightKg)} r={6} fill={colors.primary} stroke={colors.surface} strokeWidth={2} />
        <SvgText x={48} y={207} fontSize={11} fill={colors.muted}>{displayDate(range.from)}</SvgText>
        {start !== end ? <SvgText x={width - 16} y={207} textAnchor="end" fontSize={11} fill={colors.muted}>{displayDate(range.to)}</SvgText> : null}
        <SvgText x={4} y={12} fontSize={11} fill={colors.muted}>kg</SvgText>
      </Svg>
    </View>
    <Text style={styles.hint}>Grün: Gewichtsmittel{trend.length ? ' · Braun gestrichelt: 7-Tage-Trend' : ''}</Text>
    <Text accessibilityLiveRegion="polite" style={styles.detail}>
      {displayDate(selected.date)}{selected.endDate !== selected.date ? ` – ${displayDate(selected.endDate)}` : ''}{'\n'}
      {formatWeight(selected.weightKg)} · {selected.days} {selected.days === 1 ? 'Messtag' : 'Messtage'}
    </Text>
    <Button title="Vorheriger Wert" disabled={selectedIndex === 0} onPress={() => setSelection(selectedIndex - 1)} />
    <Button title="Nächster Wert" disabled={selectedIndex === points.length - 1} onPress={() => setSelection(selectedIndex + 1)} />
  </View>;
}
function ViewTick({ width, position, label }: { width: number; position: number; label: string }) {
  return <>
    <Line x1={48} x2={width - 16} y1={position} y2={position} stroke={colors.border} />
    <SvgText x={42} y={position + 4} textAnchor="end" fontSize={11} fill={colors.muted}>{label}</SvgText>
  </>;
}
const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, padding: 16, borderRadius: 24, gap: 12, borderWidth: 1, borderColor: colors.border },
  title: { color: colors.text, fontSize: 20, fontWeight: '600' },
  hint: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  detail: { color: colors.text, fontSize: 16, lineHeight: 24 },
});
