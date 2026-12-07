import { NativeCrypto } from './native';
import { fromBase64, toBase64 } from './encoding';
import { DecryptionError, UnsupportedFormatError } from './errors';
import { randomBytes } from './random';
import { KEY_LENGTH } from './kdf';

const ALGO = 'aes-256-gcm';
export const IV_LENGTH = 12; // 96-bit, rekomendasi NIST untuk GCM
export const TAG_LENGTH = 16;

/** Hasil enkripsi: IV unik + (ciphertext || auth tag), keduanya base64. */
export type Sealed = {
  iv: string;
  data: string;
};

function assertKey(key: Uint8Array) {
  if (key.length !== KEY_LENGTH) throw new Error(`Panjang kunci harus ${KEY_LENGTH} byte`);
}

/**
 * Enkripsi AES-256-GCM. `aad` (additional authenticated data) tidak dienkripsi
 * tapi ikut diautentikasi — dipakai untuk mengikat ciphertext ke konteksnya
 * (misalnya ID entri), sehingga ciphertext tidak bisa dipindah ke baris lain.
 */
export function seal(key: Uint8Array, plaintext: Uint8Array, aad?: Uint8Array): Sealed {
  assertKey(key);
  const iv = randomBytes(IV_LENGTH);
  const cipher = NativeCrypto.createCipheriv(ALGO, key, iv, { authTagLength: TAG_LENGTH });
  if (aad) cipher.setAAD(NativeCrypto.Buffer.from(aad));
  const body = NativeCrypto.Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  const out = new Uint8Array(body.length + tag.length);
  out.set(body, 0);
  out.set(tag, body.length);
  return { iv: toBase64(iv), data: toBase64(out) };
}

/** Dekripsi AES-256-GCM. Melempar DecryptionError jika kunci/AAD salah atau data diubah. */
export function open(key: Uint8Array, sealed: Sealed, aad?: Uint8Array): Uint8Array {
  assertKey(key);
  const iv = fromBase64(sealed.iv);
  const raw = fromBase64(sealed.data);
  if (iv.length !== IV_LENGTH || raw.length < TAG_LENGTH) {
    throw new UnsupportedFormatError('Format data terenkripsi tidak valid');
  }
  const body = raw.subarray(0, raw.length - TAG_LENGTH);
  const tag = raw.subarray(raw.length - TAG_LENGTH);
  try {
    const decipher = NativeCrypto.createDecipheriv(ALGO, key, iv, { authTagLength: TAG_LENGTH });
    if (aad) decipher.setAAD(NativeCrypto.Buffer.from(aad));
    decipher.setAuthTag(NativeCrypto.Buffer.from(tag));
    const out = NativeCrypto.Buffer.concat([decipher.update(body), decipher.final()]);
    return new Uint8Array(out);
  } catch {
    throw new DecryptionError();
  }
}
