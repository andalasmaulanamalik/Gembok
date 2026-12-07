import { open, seal } from '../aes';
import { toBase64, utf8Decode, utf8Encode } from '../encoding';
import { WrongPasswordError } from '../errors';
import { changePassword, createVaultKeys, unwrapDek } from '../keys';

const FAST = { iterations: 1000, minIterations: 1000 };

describe('Skema kunci KEK/DEK', () => {
  it('master password benar membuka DEK yang sama', async () => {
    const { dek, wrapped } = await createVaultKeys('master-123', FAST);
    const opened = await unwrapDek('master-123', wrapped, FAST);
    expect(toBase64(opened)).toBe(toBase64(dek));
  });

  it('master password salah → WrongPasswordError', async () => {
    const { wrapped } = await createVaultKeys('master-123', FAST);
    await expect(unwrapDek('master-124', wrapped, FAST)).rejects.toThrow(WrongPasswordError);
    await expect(unwrapDek('', wrapped, FAST)).rejects.toThrow(WrongPasswordError);
  });

  it('DEK terbungkus tidak memuat DEK mentah', async () => {
    const { dek, wrapped } = await createVaultKeys('master-123', FAST);
    expect(JSON.stringify(wrapped)).not.toContain(toBase64(dek));
  });

  it('ganti master password: DEK tetap, data lama tetap terbaca', async () => {
    const { dek, wrapped } = await createVaultKeys('lama', FAST);
    const entry = seal(dek, utf8Encode('data akun'));

    const rewrapped = await changePassword('lama', 'baru', wrapped, FAST);
    expect(rewrapped.kdf.salt).not.toBe(wrapped.kdf.salt);

    const dek2 = await unwrapDek('baru', rewrapped, FAST);
    expect(utf8Decode(open(dek2, entry))).toBe('data akun');
    await expect(unwrapDek('lama', rewrapped, FAST)).rejects.toThrow(WrongPasswordError);
  });

  it('ganti password gagal jika password lama salah', async () => {
    const { wrapped } = await createVaultKeys('lama', FAST);
    await expect(changePassword('salah', 'baru', wrapped, FAST)).rejects.toThrow(WrongPasswordError);
  });

  it('WrappedKey bisa diserialisasi ke JSON dan dipakai lagi', async () => {
    const { dek, wrapped } = await createVaultKeys('pw', FAST);
    const restored = JSON.parse(JSON.stringify(wrapped));
    expect(toBase64(await unwrapDek('pw', restored, FAST))).toBe(toBase64(dek));
  });
});
