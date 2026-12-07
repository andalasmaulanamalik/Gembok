/**
 * Satu-satunya titik impor library kriptografi native.
 * Di Jest, modul ini dipetakan ke node:crypto lewat mock bawaan
 * react-native-quick-crypto (lihat "jest.moduleNameMapper" di package.json).
 */
import QuickCrypto from 'react-native-quick-crypto';

export const NativeCrypto = QuickCrypto;
export const NativeBuffer = QuickCrypto.Buffer;
