import { Pressable, StyleSheet, View } from 'react-native';
import { useColors } from '@/theme';
import { Icon } from './Icon';
import { Txt } from './Txt';

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  const c = useColors();
  return (
    <Pressable style={styles.row} onPress={() => onChange(!checked)} accessibilityRole="checkbox" accessibilityState={{ checked }}>
      <View style={[styles.box, { borderColor: checked ? c.primary : c.chevron, backgroundColor: checked ? c.primary : 'transparent' }]}>
        {checked && <Icon name="check" size={14} color={c.onPrimary} />}
      </View>
      <Txt size={14} style={styles.label}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 2 },
  box: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  label: { flex: 1 },
});
