import { toBase64 } from '../encoding';
import { UnsupportedFormatError } from '../errors';
import { assertValidKdfParams, createKdfParams, DEFAULT_PBKDF2_ITERATIONS, deriveKey } from '../kdf';
import { randomBytes } from '../random';

const FAST = { minIterations: 1000 };
const params = () => createKdfParams(1000);

describe('KDF (PBKDF2-SHA256)', () => {
  it('default iterasi sesuai rekomendasi OWASP', () => {
    expect(DEFAULT_PBKDF2_ITERATIONS).toBeGreaterThanOrEqual(600_000);
    expect(createKdfParams().iterations).toBe(DEFAULT_PBKDF2_ITERATIONS);
  });

  it('deterministik untuk password + salt yang sama', async () => {
    const p = params();
    const a = await deriveKey('rahasia', p, FAST);
    const b = await deriveKey('rahasia', p, FAST);
    expect(a).toHaveLength(32);
    expect(toBase64(a)).toBe(toBase64(b));
  });

  it('salt berbeda → kunci berbeda', async () => {
    const a = await deriveKey('rahasia', params(), FAST);
    const b = await deriveKey('rahasia', params(), FAST);
    expect(toBase64(a)).not.toBe(toBase64(b));
  });

  it('password berbeda → kunci berbeda', async () => {
    const p = params();
    const a = await deriveKey('rahasia', p, FAST);
    const b = await deriveKey('Rahasia', p, FAST);
    expect(toBase64(a)).not.toBe(toBase64(b));
  });

  it('normalisasi Unicode: "é" komposit dan dekomposisi menghasilkan kunci sama', async () => {
    const p = params();
    const a = await deriveKey('café', p, FAST);
    const b = await deriveKey('café', p, FAST);
    expect(toBase64(a)).toBe(toBase64(b));
  });

  it('menolak parameter berbahaya/tidak dikenal', () => {
    const ok = createKdfParams();
    expect(() => assertValidKdfParams({ ...ok, iterations: 10 })).toThrow(UnsupportedFormatError);
    expect(() => assertValidKdfParams({ ...ok, iterations: 1.5 })).toThrow(UnsupportedFormatError);
    expect(() => assertValidKdfParams({ ...ok, algo: 'md5' as never })).toThrow(UnsupportedFormatError);
    expect(() => assertValidKdfParams({ ...ok, salt: toBase64(randomBytes(4)) })).toThrow(
      UnsupportedFormatError,
    );
    expect(() => assertValidKdfParams(ok)).not.toThrow();
  });

  it('secara default menolak iterasi rendah saat derive', async () => {
    await expect(deriveKey('x', params())).rejects.toThrow(UnsupportedFormatError);
  });
});
