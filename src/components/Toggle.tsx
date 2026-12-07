import { Switch } from 'react-native';
import { useColors } from '@/theme';

export function Toggle({ value, onChange, label, disabled }: { value: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  const c = useColors();
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      disabled={disabled}
      trackColor={{ true: c.primary === c.accent ? '#5C4310' : c.primary, false: c.border }}
      thumbColor={value ? c.accent : '#FFFFFF'}
      accessibilityLabel={label}
    />
  );
}
