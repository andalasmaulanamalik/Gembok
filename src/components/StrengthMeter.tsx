import { StyleSheet, View } from 'react-native';
import { useColors } from '@/theme';
import { passwordStrength } from '@/utils/passwordStrength';
import { Txt } from './Txt';

/** Empat batang kekuatan password + label (Lemah … Sangat kuat). */
export function StrengthMeter({ password }: { password: string }) {
  const c = useColors();
  if (!password) return null;
  const { score, label } = passwordStrength(password);
  const color = score >= 3 ? c.success : score === 2 ? c.accent : c.danger;
  const textColor = score >= 3 ? c.successText : score === 2 ? c.accentText : c.danger;
  const filled = Math.max(score, 1);
  return (
    <View style={styles.row} accessibilityLabel={`Kekuatan password: ${label}`}>
      <View style={styles.bars}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[styles.bar, { backgroundColor: i < filled ? color : c.border }]} />
        ))}
      </View>
      <Txt size={12} weight={700} color={textColor}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  bars: { flex: 1, flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 5, borderRadius: 3 },
});
