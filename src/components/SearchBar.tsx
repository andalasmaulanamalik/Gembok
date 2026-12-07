import { StyleSheet, TextInput, View } from 'react-native';
import { font, radius, useColors } from '@/theme';
import { Icon } from './Icon';
import { IconButton } from './IconButton';

type Props = { value: string; onChange: (v: string) => void; placeholder: string };

export function SearchBar({ value, onChange, placeholder }: Props) {
  const c = useColors();
  return (
    <View style={[styles.box, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Icon name="search" size={18} color={c.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.chevron}
        style={[styles.input, { color: c.text, fontFamily: font.medium }]}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel={placeholder}
      />
      {!!value && <IconButton icon="x" label="Hapus pencarian" variant="ghost" size={36} color={c.textMuted} onPress={() => onChange('')} />}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { height: 50, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 16, paddingRight: 6, borderRadius: radius.md, borderWidth: 1.5 },
  input: { flex: 1, fontSize: 15, paddingVertical: 0 },
});
