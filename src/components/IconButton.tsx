import { Pressable, StyleSheet } from 'react-native';
import { radius, useColors } from '@/theme';
import { Icon, type IconName } from './Icon';

type Props = {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** 'solid' = biru tua dengan ikon kuningan (mis. tombol kunci). */
  variant?: 'outline' | 'solid' | 'ghost';
  size?: number;
  color?: string;
};

export function IconButton({ icon, label, onPress, variant = 'outline', size = 44, color }: Props) {
  const c = useColors();
  const solid = variant === 'solid';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.base,
        { width: size, height: size },
        variant === 'outline' && { backgroundColor: c.surface, borderColor: c.border, borderWidth: 1.5 },
        solid && { backgroundColor: c.primary === c.accent ? c.surface : c.primary },
        variant === 'ghost' && { backgroundColor: 'transparent' },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Icon name={icon} size={20} color={color ?? (solid ? c.accent : c.text)} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
