import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radius, useColors } from '@/theme';

type Props<T extends string | number> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  accessibilityLabel?: string;
};

export function Segmented<T extends string | number>({ options, value, onChange, accessibilityLabel }: Props<T>) {
  const c = useColors();
  return (
    <View
      style={[styles.wrap, { borderColor: c.border, backgroundColor: c.background }]}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={[styles.item, selected && { backgroundColor: c.primary }]}
          >
            <Text style={[styles.label, { color: selected ? c.onPrimary : c.text }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', borderWidth: 1, borderRadius: radius, padding: 3, gap: 3 },
  item: { flex: 1, minHeight: 40, borderRadius: radius - 3, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14, fontWeight: '600' },
});
