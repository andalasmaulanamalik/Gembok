import { useState, type ComponentProps } from 'react';
import { TextInput } from 'react-native';
import { useColors } from '@/theme';
import { Field } from './Field';
import { IconButton } from './IconButton';
import { StrengthMeter } from './StrengthMeter';

type Props = Omit<ComponentProps<typeof Field>, 'secureTextEntry' | 'right'> & {
  /** Tampilkan tombol "buat password acak" di dalam kolom. */
  onGenerate?: () => void;
  showStrength?: boolean;
  ref?: ComponentProps<typeof TextInput>['ref'];
};

/** Kolom password: tersembunyi secara default, tanpa saran keyboard/autofill. */
export function PasswordField({ onGenerate, showStrength, value, ...rest }: Props) {
  const c = useColors();
  const [visible, setVisible] = useState(false);
  return (
    <>
      <Field
        {...rest}
        value={value}
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        importantForAutofill="no"
        spellCheck={false}
        textContentType="none"
        mono={visible && !!value}
        right={
          <>
            {onGenerate && (
              <IconButton icon="zap" label="Buat password acak" variant="ghost" size={40} color={c.accent} onPress={onGenerate} />
            )}
            <IconButton
              icon={visible ? 'eye-off' : 'eye'}
              label={visible ? 'Sembunyikan password' : 'Tampilkan password'}
              variant="ghost"
              size={40}
              color={c.textMuted}
              onPress={() => setVisible((v) => !v)}
            />
          </>
        }
      />
      {showStrength && <StrengthMeter password={value ?? ''} />}
    </>
  );
}
