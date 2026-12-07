import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { fromBase64, toBase64 } from '@/crypto/encoding';
import type { BiometricVault } from './biometricTypes';

const KEY = 'gembok.dek.biometric';
const OPTIONS: SecureStore.SecureStoreOptions = { requireAuthentication: true };

export const biometricVault: BiometricVault = {
  async isAvailable() {
    const [hardware, enrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    return hardware && enrolled && SecureStore.canUseBiometricAuthentication();
  },

  async saveDek(dek) {
    await SecureStore.setItemAsync(KEY, toBase64(dek), {
      ...OPTIONS,
      authenticationPrompt: 'Konfirmasi sidik jari untuk mengaktifkan',
    });
  },

  async loadDek() {
    const value = await SecureStore.getItemAsync(KEY, { ...OPTIONS, authenticationPrompt: 'Buka Gembok' });
    return value ? fromBase64(value) : null;
  },

  async clear() {
    await SecureStore.deleteItemAsync(KEY, OPTIONS);
  },
};
