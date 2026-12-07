import { open, seal, IV_LENGTH } from '../aes';
import { fromBase64, toBase64, utf8Decode, utf8Encode } from '../encoding';
import { DecryptionError } from '../errors';
import { randomBytes } from '../random';

const key = () => randomBytes(32);

describe('AES-256-GCM', () => {
  it('enkripsi → dekripsi menghasilkan data yang sama', () => {
    const k = key();
    const msg = 'halo dunia 🔐 — ünïcödé';
    const sealed = seal(k, utf8Encode(msg));
    expect(utf8Decode(open(k, sealed))).toBe(msg);
  });

  it('data kosong tetap bisa dienkripsi', () => {
    const k = key();
    expect(open(k, seal(k, new Uint8Array(0)))).toHaveLength(0);
  });

  it('memakai IV acak 96-bit yang berbeda setiap kali', () => {
    const k = key();
    const a = seal(k, utf8Encode('sama'));
    const b = seal(k, utf8Encode('sama'));
    expect(fromBase64(a.iv)).toHaveLength(IV_LENGTH);
    expect(a.iv).not.toBe(b.iv);
    expect(a.data).not.toBe(b.data);
  });

  it('ciphertext tidak memuat plaintext', () => {
    const sealed = seal(key(), utf8Encode('rahasia-super'));
    expect(utf8Decode(fromBase64(sealed.data))).not.toContain('rahasia');
  });

  it('kunci salah → DecryptionError', () => {
    const sealed = seal(key(), utf8Encode('x'));
    expect(() => open(key(), sealed)).toThrow(DecryptionError);
  });

  it('ciphertext diubah 1 bit → DecryptionError', () => {
    const k = key();
    const sealed = seal(k, utf8Encode('jangan diubah'));
    const raw = fromBase64(sealed.data);
    raw[0] ^= 1;
    expect(() => open(k, { ...sealed, data: toBase64(raw) })).toThrow(DecryptionError);
  });

  it('IV diubah → DecryptionError', () => {
    const k = key();
    const sealed = seal(k, utf8Encode('x'));
    const iv = fromBase64(sealed.iv);
    iv[0] ^= 1;
    expect(() => open(k, { ...sealed, iv: toBase64(iv) })).toThrow(DecryptionError);
  });

  it('AAD harus cocok', () => {
    const k = key();
    const sealed = seal(k, utf8Encode('x'), utf8Encode('entry:1'));
    expect(utf8Decode(open(k, sealed, utf8Encode('entry:1')))).toBe('x');
    expect(() => open(k, sealed, utf8Encode('entry:2'))).toThrow(DecryptionError);
    expect(() => open(k, sealed)).toThrow(DecryptionError);
  });

  it('menolak panjang kunci yang salah', () => {
    expect(() => seal(randomBytes(16), utf8Encode('x'))).toThrow();
  });

  it('menolak format yang rusak', () => {
    expect(() => open(key(), { iv: toBase64(randomBytes(4)), data: '' })).toThrow();
  });
});
