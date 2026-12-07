import { StyleSheet, Switch, Text, View } from 'react-native';
import { spacing, useColors } from '@/theme';

type Props = {
  label: string;
  description?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
};

export function SwitchRow({ label, description, value, onChange, disabled }: Props) {
  const c = useColors();
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text style={[styles.label, { color: disabled ? c.textMuted : c.text }]}>{label}</Text>
        {!!description && <Text style={[styles.desc, { color: c.textMuted }]}>{description}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: c.primary, false: c.border }}
        thumbColor="#FFFFFF"
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48 },
  text: { flex: 1, gap: 2 },
  label: { fontSize: 16 },
  desc: { fontSize: 13, lineHeight: 18 },
});
