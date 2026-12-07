import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { radius, useColors } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

type Variant = 'primary' | 'accent' | 'secondary' | 'danger';

type Props = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
};

export function Button({ title, onPress, variant = 'primary', icon, disabled, loading, compact }: Props) {
  const c = useColors();
  const look = {
    primary: { bg: c.primary, fg: c.onPrimary, border: c.primary },
    accent: { bg: c.accent, fg: c.onAccent, border: c.accent },
    secondary: { bg: 'transparent', fg: c.text, border: c.border },
    danger: { bg: c.dangerSoft, fg: c.danger, border: c.dangerSoft },
  }[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { height: compact ? 46 : 56, backgroundColor: look.bg, borderColor: look.border },
        (pressed || inactive) && { opacity: inactive ? 0.45 : 0.85 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={look.fg} />
      ) : (
        <View style={styles.row}>
          {icon && <Icon name={icon} size={18} color={look.fg} />}
          <Txt size={compact ? 14 : 16} weight={variant === 'accent' ? 800 : 700} color={look.fg}>
            {title}
          </Txt>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.lg, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
