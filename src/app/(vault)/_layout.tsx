import { Stack } from 'expo-router';
import { useColors } from '@/theme';

export default function VaultLayout() {
  const c = useColors();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: c.surface },
        headerTintColor: c.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: c.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Gembok' }} />
      <Stack.Screen name="entry/[id]" options={{ title: 'Detail akun' }} />
      <Stack.Screen name="entry/edit" options={{ title: 'Akun' }} />
      <Stack.Screen name="settings" options={{ title: 'Pengaturan' }} />
      <Stack.Screen name="generator" options={{ title: 'Generator password' }} />
      <Stack.Screen name="backup/export" options={{ title: 'Ekspor backup' }} />
      <Stack.Screen name="backup/import" options={{ title: 'Impor backup' }} />
    </Stack>
  );
}
