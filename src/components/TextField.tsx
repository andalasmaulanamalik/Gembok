import type { ComponentProps } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { markActivity } from '@/services/autoLock';
import { radius, spacing, useColors } from '@/theme';

type Props = ComponentProps<typeof TextInput> & { label: string };

export function TextField({ label, style, multiline, onChangeText, ...rest }: Props) {
  const c = useColors();
  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: c.textMuted }]}>{label}</Text>
      <TextInput
        style={[
          styles.input,
          multiline && styles.multiline,
          { color: c.text, backgroundColor: c.surface, borderColor: c.border },
          style,
        ]}
        placeholderTextColor={c.textMuted}
        accessibilityLabel={label}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        {...rest}
        onChangeText={(t) => {
          markActivity();
          onChangeText?.(t);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { fontSize: 14, fontWeight: '500' },
  input: { minHeight: 50, borderWidth: 1, borderRadius: radius, paddingHorizontal: spacing.md, fontSize: 16 },
  multiline: { minHeight: 110, paddingTop: 12, paddingBottom: 12 },
});
