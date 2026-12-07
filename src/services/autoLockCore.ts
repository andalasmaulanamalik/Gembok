export type AutoLockConfig = {
  now?: () => number;
  isUnlocked: () => boolean;
  lock: () => void;
  getSettings: () => { autoLockMinutes: number; backgroundLockSeconds: number };
};

/**
 * Logika kunci otomatis (tanpa ketergantungan React Native agar bisa diuji):
 * - aplikasi ke background → kunci langsung, atau setelah `backgroundLockSeconds`
 *   (dicek saat aplikasi aktif lagi, karena timer JS bisa berhenti di background);
 * - tidak ada aktivitas selama `autoLockMinutes` → kunci (dicek berkala lewat `check()`);
 * - selama `suppress()` berjalan (dialog sistem seperti prompt sidik jari atau
 *   pemilih file yang membuat aplikasi "ke background"), perpindahan ke background diabaikan.
 */
export function createAutoLockCore(cfg: AutoLockConfig) {
  const now = cfg.now ?? Date.now;
  let lastActivity = now();
  let backgroundAt: number | null = null;
  let active = true;
  let suppressed = 0;

  const lockIfUnlocked = () => {
    if (cfg.isUnlocked()) cfg.lock();
  };

  return {
    onAppStateChange(state: string) {
      if (state === 'active') {
        active = true;
        if (backgroundAt !== null) {
          const away = now() - backgroundAt;
          backgroundAt = null;
          if (away >= cfg.getSettings().backgroundLockSeconds * 1000) lockIfUnlocked();
        }
        lastActivity = now();
        return;
      }
      if (state !== 'background') return; // 'inactive' (iOS) diabaikan
      active = false;
      if (suppressed > 0 || !cfg.isUnlocked()) return;
      if (cfg.getSettings().backgroundLockSeconds === 0) lockIfUnlocked();
      else backgroundAt = now();
    },

    /** Panggil saat ada sentuhan/ketikan. */
    onActivity() {
      lastActivity = now();
    },

    /** Dipanggil berkala saat aplikasi aktif. */
    check() {
      if (!active || suppressed > 0) return;
      if (now() - lastActivity >= cfg.getSettings().autoLockMinutes * 60_000) lockIfUnlocked();
    },

    /** Jalankan `task` tanpa memicu kunci saat aplikasi sementara ke background. */
    async suppress<T>(task: () => Promise<T>): Promise<T> {
      suppressed++;
      try {
        return await task();
      } finally {
        suppressed--;
        lastActivity = now();
      }
    },
  };
}

export type AutoLockCore = ReturnType<typeof createAutoLockCore>;
