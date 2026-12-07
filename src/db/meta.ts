import type { Sealed } from '@/crypto/aes';
import type { WrappedKey } from '@/crypto/keys';
import type { Db } from './types';

const WRAPPED_DEK = 'wrapped_dek';

export async function getMeta(db: Db, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setMeta(db: Db, key: string, value: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}

export async function getWrappedKey(db: Db): Promise<WrappedKey | null> {
  const raw = await getMeta(db, WRAPPED_DEK);
  return raw ? (JSON.parse(raw) as WrappedKey) : null;
}

export async function saveWrappedKey(db: Db, wrapped: WrappedKey): Promise<void> {
  await setMeta(db, WRAPPED_DEK, JSON.stringify(wrapped));
}

export async function isVaultInitialized(db: Db): Promise<boolean> {
  return (await getMeta(db, WRAPPED_DEK)) !== null;
}

async function getJson<T>(db: Db, key: string): Promise<T | null> {
  const raw = await getMeta(db, key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** Nilai cek terenkripsi DEK: memastikan DEK dari biometrik memang DEK vault ini. */
export const getDekCheck = (db: Db) => getJson<Sealed>(db, 'dek_check');
export const saveDekCheck = (db: Db, sealed: Sealed) => setMeta(db, 'dek_check', JSON.stringify(sealed));

export const getSettingsRaw = (db: Db) => getJson<unknown>(db, 'settings');
export const saveSettingsRaw = (db: Db, settings: unknown) => setMeta(db, 'settings', JSON.stringify(settings));

export type LockoutState = { failedAttempts: number; lockoutUntil: number | null };

export async function getLockout(db: Db): Promise<LockoutState> {
  const v = await getJson<Partial<LockoutState>>(db, 'lockout');
  return {
    failedAttempts: Number.isInteger(v?.failedAttempts) ? v!.failedAttempts! : 0,
    lockoutUntil: typeof v?.lockoutUntil === 'number' ? v.lockoutUntil : null,
  };
}

export const saveLockout = (db: Db, state: LockoutState) => setMeta(db, 'lockout', JSON.stringify(state));

/** Waktu ekspor backup terakhir (ms), untuk ditampilkan sebagai pengingat. */
export async function getLastBackupAt(db: Db): Promise<number | null> {
  const v = Number(await getMeta(db, 'last_backup_at'));
  return Number.isFinite(v) && v > 0 ? v : null;
}
export const saveLastBackupAt = (db: Db, ts: number) => setMeta(db, 'last_backup_at', String(ts));
