import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useVault } from '@/store/vault';
import { createAutoLockCore } from './autoLockCore';

export const autoLock = createAutoLockCore({
  isUnlocked: () => useVault.getState().status === 'unlocked',
  lock: () => useVault.getState().lock(),
  getSettings: () => useVault.getState().settings,
});

/** Tandai ada aktivitas pengguna (sentuhan/ketikan). */
export const markActivity = () => autoLock.onActivity();

const CHECK_INTERVAL_MS = 10_000;

/** Pasang di root layout: dengarkan AppState dan cek ketidakaktifan secara berkala. */
export function useAutoLock() {
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => autoLock.onAppStateChange(s));
    const timer = setInterval(() => autoLock.check(), CHECK_INTERVAL_MS);
    // Hitung mundur tidak aktif dimulai dari saat vault terbuka.
    const unsub = useVault.subscribe((s, prev) => {
      if (s.status === 'unlocked' && prev.status !== 'unlocked') autoLock.onActivity();
    });
    return () => {
      sub.remove();
      clearInterval(timer);
      unsub();
    };
  }, []);
}
