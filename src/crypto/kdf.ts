import { NativeCrypto } from './native';
import { fromBase64, toBase64, utf8Encode } from './encoding';
import { UnsupportedFormatError } from './errors';
import { randomBytes } from './random';

export const KEY_LENGTH = 32; // 256-bit
export const SALT_LENGTH = 16;

/** Rekomendasi OWASP (2023) untuk PBKDF2-HMAC-SHA256. */
export const DEFAULT_PBKDF2_ITERATIONS = 600_000;
/** Batas bawah saat membaca parameter dari file/DB, supaya tidak bisa diturunkan diam-diam. */
export const MIN_PBKDF2_ITERATIONS = 100_000;
/** Batas atas agar file (mis. backup) yang dimanipulasi tidak bisa membuat aplikasi hang. */
export const MAX_PBKDF2_ITERATIONS = 10_000_000;

/**
 * Parameter KDF disimpan bersama data terenkripsi, sehingga algoritma/iterasi
 * bisa dinaikkan di masa depan tanpa merusak vault lama.
 */
export type KdfParams = {
  algo: 'pbkdf2-sha256';
  iterations: number;
  salt: string; // base64
};

export function createKdfParams(iterations = DEFAULT_PBKDF2_ITERATIONS): KdfParams {
  return { algo: 'pbkdf2-sha256', iterations, salt: toBase64(randomBytes(SALT_LENGTH)) };
}

export type ValidateOptions = { minIterations?: number };

export function assertValidKdfParams(params: KdfParams, opts: ValidateOptions = {}): void {
  const min = opts.minIterations ?? MIN_PBKDF2_ITERATIONS;
  if (params?.algo !== 'pbkdf2-sha256') {
    throw new UnsupportedFormatError(`Algoritma KDF tidak didukung: ${String(params?.algo)}`);
  }
  if (!Number.isInteger(params.iterations) || params.iterations < min || params.iterations > MAX_PBKDF2_ITERATIONS) {
    throw new UnsupportedFormatError(`Jumlah iterasi KDF tidak valid: ${params.iterations}`);
  }
  if (typeof params.salt !== 'string' || fromBase64(params.salt).length < SALT_LENGTH) {
    throw new UnsupportedFormatError('Salt KDF terlalu pendek');
  }
}

/** Normalisasi Unicode agar password yang sama selalu menghasilkan byte yang sama. */
export function normalizePassword(password: string): Uint8Array {
  return utf8Encode(password.normalize('NFC'));
}

/** Turunkan kunci 256-bit dari password. Asinkron supaya tidak memblokir UI. */
export async function deriveKey(
  password: string,
  params: KdfParams,
  opts: ValidateOptions = {},
): Promise<Uint8Array> {
  assertValidKdfParams(params, opts);
  const pw = normalizePassword(password);
  const salt = fromBase64(params.salt);
  return await new Promise<Uint8Array>((resolve, reject) => {
    NativeCrypto.pbkdf2(pw, salt, params.iterations, KEY_LENGTH, 'sha256', (err, key) => {
      pw.fill(0);
      if (err || !key) reject(err ?? new Error('PBKDF2 gagal'));
      else resolve(new Uint8Array(key));
    });
  });
}
