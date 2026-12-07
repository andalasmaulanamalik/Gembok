import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { clipboardGuard } from '@/services/clipboard';
import { useVault } from '@/store/vault';
import { useColors } from '@/theme';

export default function RootLayout() {
  const c = useColors();
  const status = useVault((s) => s.status);
  const error = useVault((s) => s.error);
  const init = useVault((s) => s.init);

  useEffect(() => {
    void init();
  }, [init]);

  // Saat vault dikunci, jangan tinggalkan password di clipboard.
  useEffect(() => {
    if (status === 'locked') void clipboardGuard.clearNow();
  }, [status]);

  if (status === 'loading' || status === 'error') {
    return (
      <View style={[styles.center, { backgroundColor: c.background }]}>
        {status === 'loading' ? (
          <ActivityIndicator color={c.primary} />
        ) : (
          <Text style={{ color: c.danger, textAlign: 'center' }}>Gagal membuka database:{'\n'}{error}</Text>
        )}
      </View>
    );
  }

  return (
    <KeyboardProvider>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background } }}>
        {/* Hanya satu grup yang bisa diakses pada satu waktu, sesuai status vault. */}
        <Stack.Protected guard={status === 'unlocked'}>
          <Stack.Screen name="(vault)" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'locked'}>
          <Stack.Screen name="unlock" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'uninitialized'}>
          <Stack.Screen name="setup" />
        </Stack.Protected>
      </Stack>
    </KeyboardProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});
