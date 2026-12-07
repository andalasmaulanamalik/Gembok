import { useColorScheme } from 'react-native';

const light = {
  background: '#F6F7F9',
  surface: '#FFFFFF',
  text: '#11181C',
  textMuted: '#5F6B76',
  border: '#D5DAE0',
  primary: '#1F6FEB',
  onPrimary: '#FFFFFF',
  danger: '#C62828',
  dangerBg: '#FDECEA',
  warningBg: '#FFF4E5',
  warningText: '#7A4B00',
};

const dark: typeof light = {
  background: '#0E1116',
  surface: '#171B22',
  text: '#ECEFF3',
  textMuted: '#9AA5B1',
  border: '#2C333D',
  primary: '#4C8DFF',
  onPrimary: '#FFFFFF',
  danger: '#FF6B6B',
  dangerBg: '#3A1A1A',
  warningBg: '#3A2A10',
  warningText: '#FFD08A',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const radius = 12;
