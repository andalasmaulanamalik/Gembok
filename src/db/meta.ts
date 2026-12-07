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
