import { Stack } from 'expo-router';
import { useColors } from '@/theme';

/** Semua layar vault memakai baris atas sendiri (TopBar), tanpa header bawaan. */
export default function VaultLayout() {
  const c = useColors();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />;
}
