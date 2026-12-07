import { View } from 'react-native';
import type { ProfileColor } from '@/db/profiles';
import { PROFILE_PALETTE, serviceTint } from '@/theme';
import { Txt } from './Txt';

const initial = (s: string) => (s.trim().charAt(0) || '?').toUpperCase();

export function ProfileAvatar({ name, color, size = 44 }: { name: string; color: ProfileColor; size?: number }) {
  const p = PROFILE_PALETTE[color];
  return (
    <View
      style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: p.bg, alignItems: 'center', justifyContent: 'center' }}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Txt size={size * 0.4} weight={800} color={p.fg}>
        {initial(name)}
      </Txt>
    </View>
  );
}

export function ServiceAvatar({ title, size = 42 }: { title: string; size?: number }) {
  const t = serviceTint(title);
  return (
    <View
      style={{ width: size, height: size, borderRadius: size * 0.29, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Txt size={size * 0.38} weight={800} color={t.fg}>
        {initial(title)}
      </Txt>
    </View>
  );
}
