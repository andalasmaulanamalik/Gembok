import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { markActivity } from '@/services/autoLock';
import { radius, spacing, useColors } from '@/theme';

type Props = Omit<ComponentProps<typeof TextInput>, 'secureTextEntry'> & { label: string };

/** Input password: tersembunyi secara default, tanpa autocorrect/saran keyboard. */
export function PasswordInput({ label, style, onChangeText, ...rest }: Props) {
  const c = useColors();
  const [visible, setVisible] = useState(false);
  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: c.textMuted }]}>{label}</Text>
      <View style={[styles.row, { backgroundColor: c.surface, borderColor: c.border }]}>
        <TextInput
          style={[styles.input, { color: c.text }, style]}
          placeholderTextColor={c.textMuted}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          importantForAutofill="no"
          spellCheck={false}
          textContentType="none"
          accessibilityLabel={label}
          {...rest}
          onChangeText={(t) => {
            markActivity();
            onChangeText?.(t);
          }}
        />
        <Pressable
          onPress={() => setVisible((v) => !v)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Sembunyikan password' : 'Tampilkan password'}
        >
          <Text style={[styles.toggle, { color: c.primary }]}>{visible ? 'Sembunyikan' : 'Lihat'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { fontSize: 14, fontWeight: '500' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  input: { flex: 1, minHeight: 50, fontSize: 16 },
  toggle: { fontSize: 14, fontWeight: '600' },
});
