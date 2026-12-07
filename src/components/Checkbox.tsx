import { Pressable, StyleSheet, Text, View } from 'react-native';
import { spacing, useColors } from '@/theme';

type Props = { checked: boolean; onChange: (v: boolean) => void; label: string };

export function Checkbox({ checked, onChange, label }: Props) {
  const c = useColors();
  return (
    <Pressable
      style={styles.row}
      onPress={() => onChange(!checked)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
    >
      <View
        style={[
          styles.box,
          { borderColor: checked ? c.primary : c.border, backgroundColor: checked ? c.primary : 'transparent' },
        ]}
      >
        {checked && <Text style={[styles.tick, { color: c.onPrimary }]}>✓</Text>}
      </View>
      <Text style={[styles.label, { color: c.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  tick: { fontSize: 14, fontWeight: '700', lineHeight: 16 },
  label: { flex: 1, fontSize: 15, lineHeight: 21 },
});
