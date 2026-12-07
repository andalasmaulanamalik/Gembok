import { getDb } from '@/db/open';
import { biometricVault } from '@/services/biometric';
import { createVaultStore } from './createVaultStore';

/** Store vault untuk aplikasi. Logika ada di createVaultStore agar bisa diuji. */
export const useVault = createVaultStore({ getDb, biometric: biometricVault });
