import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { radius, spacing, useColors } from '@/theme';

type Props = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
};

export function Button({ title, onPress, disabled, loading, variant = 'primary' }: Props) {
  const c = useColors();
  const primary = variant === 'primary';
  const fg = primary ? c.onPrimary : variant === 'danger' ? c.danger : c.text;
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        primary
          ? { backgroundColor: c.primary }
          : {
              backgroundColor: 'transparent',
              borderColor: variant === 'danger' ? c.danger : c.border,
              borderWidth: 1,
            },
        (pressed || inactive) && { opacity: inactive ? 0.5 : 0.8 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[styles.label, { color: fg }]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    borderRadius: radius,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  label: { fontSize: 16, fontWeight: '600' },
});
