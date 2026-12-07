import { StyleSheet, Text, View } from 'react-native';
import { radius, spacing, useColors } from '@/theme';

type Props = { tone: 'warning' | 'error'; text: string };

export function Notice({ tone, text }: Props) {
  const c = useColors();
  const bg = tone === 'error' ? c.dangerBg : c.warningBg;
  const fg = tone === 'error' ? c.danger : c.warningText;
  return (
    <View style={[styles.box, { backgroundColor: bg }]} accessibilityRole="alert">
      <Text style={[styles.text, { color: fg }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius, padding: spacing.md },
  text: { fontSize: 14, lineHeight: 20 },
});
