import { open, seal, type Sealed } from './aes';
import { utf8Encode, wipe } from './encoding';
import { DecryptionError, WrongPasswordError } from './errors';
import { createKdfParams, deriveKey, KEY_LENGTH, type KdfParams, type ValidateOptions } from './kdf';
import { randomBytes } from './random';

/**
 * Skema dua lapis:
 *   master password ──KDF──► KEK ──AES-GCM──► DEK terbungkus (disimpan)
 *   DEK (acak, 256-bit) ──AES-GCM──► setiap entri
 */
export type WrappedKey = {
  version: 1;
  kdf: KdfParams;
  sealed: Sealed;
};

const DEK_AAD = utf8Encode('gembok:dek:v1');

export type CreateOptions = { iterations?: number };

export type NewVaultKeys = {
  /** DEK mentah — simpan hanya di memori. */
  dek: Uint8Array;
  /** DEK terbungkus KEK — aman disimpan di database. */
  wrapped: WrappedKey;
};

/** Buat DEK baru dan bungkus dengan KEK dari master password. */
export async function createVaultKeys(password: string, opts: CreateOptions = {}): Promise<NewVaultKeys> {
  const dek = randomBytes(KEY_LENGTH);
  const wrapped = await wrapDek(dek, password, opts);
  return { dek, wrapped };
}

/** Bungkus DEK yang sudah ada dengan password (dipakai juga untuk ganti master password). */
export async function wrapDek(dek: Uint8Array, password: string, opts: CreateOptions = {}): Promise<WrappedKey> {
  const kdf = createKdfParams(opts.iterations);
  const kek = await deriveKey(password, kdf, { minIterations: opts.iterations });
  try {
    return { version: 1, kdf, sealed: seal(kek, dek, DEK_AAD) };
  } finally {
    wipe(kek);
  }
}

/**
 * Buka DEK dengan master password. Tag GCM yang valid sekaligus membuktikan
 * password benar — tidak ada hash password yang disimpan.
 */
export async function unwrapDek(
  password: string,
  wrapped: WrappedKey,
  opts: ValidateOptions = {},
): Promise<Uint8Array> {
  const kek = await deriveKey(password, wrapped.kdf, opts);
  try {
    const dek = open(kek, wrapped.sealed, DEK_AAD);
    if (dek.length !== KEY_LENGTH) throw new DecryptionError('Panjang DEK tidak valid');
    return dek;
  } catch (e) {
    if (e instanceof DecryptionError) throw new WrongPasswordError();
    throw e;
  } finally {
    wipe(kek);
  }
}

/** Ganti master password: hanya DEK yang dibungkus ulang, entri tidak disentuh. */
export async function changePassword(
  oldPassword: string,
  newPassword: string,
  wrapped: WrappedKey,
  opts: CreateOptions & ValidateOptions = {},
): Promise<WrappedKey> {
  const dek = await unwrapDek(oldPassword, wrapped, opts);
  try {
    return await wrapDek(dek, newPassword, opts);
  } finally {
    wipe(dek);
  }
}
