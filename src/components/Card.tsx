import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { radius, spacing, useColors } from '@/theme';

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={styles.wrap}>
      {!!title && <Text style={[styles.title, { color: c.textMuted }]}>{title}</Text>}
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  title: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginLeft: 4 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius, padding: spacing.md, gap: spacing.md },
});
