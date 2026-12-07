import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

type FeatherName = ComponentProps<typeof Feather>['name'];
/** Ikon garis (Feather); 'fingerprint' dari Material Community karena Feather tidak punya. */
export type IconName = FeatherName | 'fingerprint';

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color: string }) {
  if (name === 'fingerprint') return <MaterialCommunityIcons name="fingerprint" size={size} color={color} />;
  return <Feather name={name} size={size} color={color} />;
}
