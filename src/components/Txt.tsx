import type { ComponentProps } from 'react';
import { Text } from 'react-native';
import { font, useColors } from '@/theme';

type Weight = 400 | 500 | 600 | 700 | 800;
const FAMILY: Record<Weight, string> = {
  400: font.regular,
  500: font.medium,
  600: font.semibold,
  700: font.bold,
  800: font.extrabold,
};

type Props = ComponentProps<typeof Text> & {
  size?: number;
  weight?: Weight;
  color?: string;
  muted?: boolean;
  mono?: boolean;
  center?: boolean;
};

/** Teks dengan font Plus Jakarta Sans (Android tidak memilih varian tebal dari fontWeight). */
export function Txt({ size = 15, weight = 400, color, muted, mono, center, style, ...rest }: Props) {
  const c = useColors();
  return (
    <Text
      style={[
        {
          fontFamily: mono ? font.mono : FAMILY[weight],
          fontSize: size,
          lineHeight: Math.round(size * 1.45),
          color: color ?? (muted ? c.textMuted : c.text),
          textAlign: center ? 'center' : undefined,
        },
        style,
      ]}
      {...rest}
    />
  );
}
