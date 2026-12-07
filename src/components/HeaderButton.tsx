import { Pressable, StyleSheet, Text } from 'react-native';
import { useColors } from '@/theme';

type Props = { title: string; onPress: () => void; tone?: 'primary' | 'danger' };

export function HeaderButton({ title, onPress, tone = 'primary' }: Props) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="button" style={styles.btn}>
      <Text style={[styles.text, { color: tone === 'danger' ? c.danger : c.primary }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { paddingHorizontal: 4 },
  text: { fontSize: 16, fontWeight: '600' },
});
