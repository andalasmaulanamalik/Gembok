import { useColorScheme } from 'react-native';
import type { ProfileColor } from '@/db/profiles';

/** Palet "Brankas": biru tua sebagai warna utama, kuningan sebagai aksen gembok. */
const light = {
  bg: '#F3F5F9',
  surface: '#FFFFFF',
  sunken: '#F3F5F9',
  text: '#0F1B2D',
  textMuted: '#4A5568',
  textFaint: '#6B778A',
  border: '#E2E7EF',
  divider: '#EEF1F6',
  chevron: '#8A96A8',
  primary: '#16243D',
  onPrimary: '#FFFFFF',
  accent: '#E0A526',
  onAccent: '#0F1B2D',
  accentSoft: '#FCF3DC',
  accentText: '#6B4A08',
  danger: '#A8261B',
  dangerSoft: '#FCEBE9',
  success: '#1E8E5A',
  successText: '#17704A',
  successSoft: '#E5F4EC',
  overlay: 'rgba(15, 27, 45, 0.55)',
  focusRing: 'rgba(22, 36, 61, 0.08)',
  /** Layar kunci selalu gelap. */
  lock: { bg: '#0F1B2D', text: '#FFFFFF', muted: '#A9B4C6', faint: '#6F7C92', line: 'rgba(255,255,255,0.14)', field: 'rgba(255,255,255,0.06)' },
};

const dark: typeof light = {
  bg: '#0B1422',
  surface: '#131F31',
  sunken: '#0E1828',
  text: '#EEF2F8',
  textMuted: '#A9B4C6',
  textFaint: '#8A96A8',
  border: '#22324A',
  divider: '#1B2A40',
  chevron: '#6F7C92',
  primary: '#E0A526',
  onPrimary: '#0F1B2D',
  accent: '#E0A526',
  onAccent: '#0F1B2D',
  accentSoft: 'rgba(224, 165, 38, 0.14)',
  accentText: '#F2C66B',
  danger: '#FF8A7E',
  dangerSoft: 'rgba(255, 107, 92, 0.14)',
  success: '#3CC488',
  successText: '#7CE0AE',
  successSoft: 'rgba(46, 179, 116, 0.16)',
  overlay: 'rgba(0, 0, 0, 0.6)',
  focusRing: 'rgba(224, 165, 38, 0.16)',
  lock: light.lock,
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export const font = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
  mono: 'JetBrainsMono_500Medium',
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 20, xl: 28 };
export const radius = { sm: 12, md: 14, lg: 16, xl: 18, xxl: 20 };

/** Warna avatar profil: latar lembut + huruf/ikon kontras. */
export const PROFILE_PALETTE: Record<ProfileColor, { bg: string; fg: string }> = {
  navy: { bg: '#16243D', fg: '#E0A526' },
  rose: { bg: '#FFE1E7', fg: '#A3154F' },
  blue: { bg: '#DCE8FF', fg: '#1D4ED8' },
  green: { bg: '#DDF5E8', fg: '#15803D' },
  violet: { bg: '#ECE5FF', fg: '#6D28D9' },
  amber: { bg: '#FDF0D5', fg: '#B45309' },
};

const SERVICE_TINTS = [
  { bg: '#E1ECFB', fg: '#0B5CAD' },
  { bg: '#FCE7E5', fg: '#B42318' },
  { bg: '#E3F5EA', fg: '#127A3C' },
  { bg: '#FFF1D6', fg: '#8A5A00' },
  { bg: '#EEE8FD', fg: '#5B2BC2' },
  { bg: '#E0F4F6', fg: '#0E7490' },
];

/** Warna tetap per nama layanan (hash sederhana), supaya "Gmail" selalu berwarna sama. */
export function serviceTint(title: string) {
  let h = 0;
  for (const ch of title.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SERVICE_TINTS[h % SERVICE_TINTS.length];
}
