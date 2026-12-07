/** Jumlah percobaan salah yang dibolehkan tanpa jeda. */
export const FREE_ATTEMPTS = 4;
const BASE_DELAY_MS = 30_000;
const MAX_DELAY_MS = 60 * 60_000;

/**
 * Lama jeda setelah `failed` percobaan salah berturut-turut.
 * 1–4: tanpa jeda · 5: 30 detik · 6: 1 menit · 7: 2 menit · … maksimal 1 jam.
 */
export function lockoutDurationMs(failed: number): number {
  if (failed <= FREE_ATTEMPTS) return 0;
  return Math.min(BASE_DELAY_MS * 2 ** (failed - FREE_ATTEMPTS - 1), MAX_DELAY_MS);
}
