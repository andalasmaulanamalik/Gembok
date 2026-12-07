export type ClipboardApi = {
  setStringAsync: (text: string, options?: { android?: { isSensitive?: boolean } }) => Promise<unknown>;
  getStringAsync: () => Promise<string>;
};

export type ClipboardGuardOptions = {
  clipboard: ClipboardApi;
  clearAfterMs?: number;
  now?: () => number;
};

export const DEFAULT_CLEAR_AFTER_MS = 30_000;

/**
 * Salin teks ke clipboard dan kosongkan lagi setelah beberapa detik.
 *
 * Catatan Android 10+: aplikasi di background tidak bisa membaca clipboard
 * (hasilnya string kosong). Karena itu clipboard juga dikosongkan saat isinya
 * tidak bisa dibaca, dan `clearIfDue()` perlu dipanggil lagi saat aplikasi
 * kembali aktif — timer JS bisa tertunda selama aplikasi di background.
 */
export function createClipboardGuard({
  clipboard,
  clearAfterMs = DEFAULT_CLEAR_AFTER_MS,
  now = Date.now,
}: ClipboardGuardOptions) {
  let pending: { value: string; deadline: number } | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const cancelTimer = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  async function clearNow(): Promise<void> {
    const p = pending;
    pending = null;
    cancelTimer();
    if (!p) return;
    let current = '';
    try {
      current = await clipboard.getStringAsync();
    } catch {
      // tidak bisa dibaca → anggap masih milik kita
    }
    // Jangan hapus jika pengguna sudah menyalin hal lain.
    if (current === p.value || current === '') {
      await clipboard.setStringAsync('');
    }
  }

  return {
    async copy(text: string, opts: { sensitive?: boolean } = {}): Promise<void> {
      await clipboard.setStringAsync(text, { android: { isSensitive: opts.sensitive ?? true } });
      cancelTimer();
      pending = { value: text, deadline: now() + clearAfterMs };
      timer = setTimeout(() => void clearNow(), clearAfterMs);
    },

    /** Kosongkan jika tenggat sudah lewat (panggil saat aplikasi kembali aktif). */
    async clearIfDue(): Promise<void> {
      if (pending && now() >= pending.deadline) await clearNow();
    },

    /** Kosongkan sekarang juga (misalnya saat vault dikunci). */
    clearNow,

    hasPending: () => pending !== null,
  };
}

export type ClipboardGuard = ReturnType<typeof createClipboardGuard>;
