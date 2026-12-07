export type Settings = {
  biometricEnabled: boolean;
  /** Kunci setelah tidak ada aktivitas selama N menit. */
  autoLockMinutes: number;
  /** Kunci setelah aplikasi di background selama N detik (0 = langsung). */
  backgroundLockSeconds: number;
};

export const AUTO_LOCK_MINUTE_OPTIONS = [1, 5, 15] as const;
export const BACKGROUND_LOCK_SECOND_OPTIONS = [0, 30, 60] as const;

export const DEFAULT_SETTINGS: Settings = {
  biometricEnabled: false,
  autoLockMinutes: 5,
  backgroundLockSeconds: 0,
};

/** Gabungkan dengan default dan buang nilai yang tidak dikenal. */
export function sanitizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings>;
  return {
    biometricEnabled: r.biometricEnabled === true,
    autoLockMinutes: (AUTO_LOCK_MINUTE_OPTIONS as readonly number[]).includes(r.autoLockMinutes as number)
      ? (r.autoLockMinutes as number)
      : DEFAULT_SETTINGS.autoLockMinutes,
    backgroundLockSeconds: (BACKGROUND_LOCK_SECOND_OPTIONS as readonly number[]).includes(
      r.backgroundLockSeconds as number,
    )
      ? (r.backgroundLockSeconds as number)
      : DEFAULT_SETTINGS.backgroundLockSeconds,
  };
}
