import { useState, type ComponentProps, type ReactNode } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { markActivity } from '@/services/autoLock';
import { font, radius, useColors } from '@/theme';
import { Txt } from './Txt';

type Props = Omit<ComponentProps<typeof TextInput>, 'style'> & {
  label?: string;
  /** Elemen di sisi kanan kolom (tombol ikon). */
  right?: ReactNode;
  mono?: boolean;
  /** Label tidak ditampilkan tapi tetap dibaca pembaca layar. */
  hideLabel?: boolean;
};

/** Kolom isian dengan label, garis fokus, dan slot tombol di kanan. */
export function Field({ label, right, mono, hideLabel, multiline, onChangeText, onFocus, onBlur, ...rest }: Props) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      {label && !hideLabel && (
        <Txt size={13} weight={600} muted>
          {label}
        </Txt>
      )}
      <View
        style={[
          styles.box,
          multiline && styles.multiline,
          { backgroundColor: c.surface, borderColor: focused ? c.primary : c.border },
          focused && { boxShadow: `0 0 0 4px ${c.focusRing}` },
        ]}
      >
        <TextInput
          style={[
            styles.input,
            { color: c.text, fontFamily: mono ? font.mono : font.medium, fontSize: mono ? 14 : 15 },
            multiline && styles.inputMultiline,
          ]}
          placeholderTextColor={c.chevron}
          accessibilityLabel={label}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          onChangeText={(t) => {
            markActivity();
            onChangeText?.(t);
          }}
          {...rest}
        />
        {right}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  box: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingLeft: 16,
    paddingRight: 6,
    gap: 2,
  },
  multiline: { alignItems: 'flex-start', minHeight: 96 },
  input: { flex: 1, minHeight: 50, paddingVertical: 0 },
  inputMultiline: { paddingTop: 14, paddingBottom: 12, minHeight: 92 },
});
