import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { allowScreenCaptureAsync, preventScreenCaptureAsync } from 'expo-screen-capture';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { markActivity, useAutoLock } from '@/services/autoLock';
import { useVault } from '@/store/vault';
import { useColors } from '@/theme';

/**
 * Screenshot & rekam layar diblokir (FLAG_SECURE; juga menyembunyikan isi di
 * daftar aplikasi terbaru). Khusus build development, bisa dibuka dengan
 * EXPO_PUBLIC_ALLOW_SCREEN_CAPTURE=1 untuk keperluan pengujian.
 */
const ALLOW_SCREEN_CAPTURE = __DEV__ && process.env.EXPO_PUBLIC_ALLOW_SCREEN_CAPTURE === '1';

export default function RootLayout() {
  const c = useColors();
  const status = useVault((s) => s.status);
  const error = useVault((s) => s.error);
  const init = useVault((s) => s.init);
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    JetBrainsMono_500Medium,
  });
  // Font gagal dimuat → tetap jalan dengan font sistem.
  const ready = fontsLoaded || !!fontError;

  useAutoLock();

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    if (ALLOW_SCREEN_CAPTURE) return;
    void preventScreenCaptureAsync('gembok');
    return () => void allowScreenCaptureAsync('gembok');
  }, []);

  if (!ready || status === 'loading' || status === 'error') {
    return (
      <View style={[styles.center, { backgroundColor: c.bg }]}>
        {status !== 'error' ? (
          <ActivityIndicator color={c.primary} />
        ) : (
          <Text style={{ color: c.danger, textAlign: 'center' }}>Gagal membuka database:{'\n'}{error}</Text>
        )}
      </View>
    );
  }

  return (
    <KeyboardProvider>
      {/* Setiap sentuhan di mana pun dihitung sebagai aktivitas (tanpa mengambil alih sentuhan). */}
      <View
        style={styles.flex}
        onStartShouldSetResponderCapture={() => {
          markActivity();
          return false;
        }}
      >
        <StatusBar style={status === 'locked' ? 'light' : 'auto'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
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
      </View>
    </KeyboardProvider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});
