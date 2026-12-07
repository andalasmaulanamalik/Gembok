import { UnsupportedFormatError } from '@/crypto/errors';
import type { Entry } from '@/db/entries';
import {
  backupFileName,
  BackupPasswordError,
  createBackup,
  decryptBackup,
  parseBackup,
} from '../format';

const FAST = { iterations: 1000, minIterations: 1000 };

const entry = (id: string, over: Partial<Entry> = {}): Entry => ({
  id,
  title: `Akun ${id}`,
  username: `user-${id}`,
  password: `rahasia-${id}`,
  url: 'https://contoh.id',
  notes: 'catatan 📝',
  createdAt: 1000,
  updatedAt: 2000,
  ...over,
});

describe('format backup', () => {
  it('ekspor → impor menghasilkan entri yang sama persis', async () => {
    const entries = [entry('a'), entry('b')];
    const text = await createBackup(entries, 'pw-backup-123', FAST);
    const restored = await decryptBackup(parseBackup(text), 'pw-backup-123', FAST);
    expect(restored).toEqual(entries);
  });

  it('isi file tidak memuat data plaintext apa pun', async () => {
    const text = await createBackup([entry('a')], 'pw-backup-123', FAST);
    for (const v of ['Akun a', 'user-a', 'rahasia-a', 'contoh.id', 'catatan']) expect(text).not.toContain(v);
  });

  it('password backup salah ditolak', async () => {
    const text = await createBackup([entry('a')], 'pw-backup-123', FAST);
    await expect(decryptBackup(parseBackup(text), 'salah', FAST)).rejects.toThrow(BackupPasswordError);
  });

  it('file yang diubah ditolak', async () => {
    const file = JSON.parse(await createBackup([entry('a')], 'pw', FAST));
    file.sealed.data = file.sealed.data.replace(/^./, (c: string) => (c === 'A' ? 'B' : 'A'));
    await expect(decryptBackup(parseBackup(JSON.stringify(file)), 'pw', FAST)).rejects.toThrow(BackupPasswordError);
  });

  it('backup kosong tetap valid', async () => {
    const text = await createBackup([], 'pw', FAST);
    expect(await decryptBackup(parseBackup(text), 'pw', FAST)).toEqual([]);
  });

  it('memakai salt baru setiap ekspor', async () => {
    const a = JSON.parse(await createBackup([], 'pw', FAST));
    const b = JSON.parse(await createBackup([], 'pw', FAST));
    expect(a.kdf.salt).not.toBe(b.kdf.salt);
  });

  it('menolak file yang bukan backup Gembok', () => {
    expect(() => parseBackup('bukan json')).toThrow(UnsupportedFormatError);
    expect(() => parseBackup('{"app":"lain"}')).toThrow(/Bukan file backup/);
    expect(() => parseBackup('{"app":"gembok","format":99}')).toThrow(/Versi backup/);
    expect(() => parseBackup('{"app":"gembok","format":1}')).toThrow(/rusak/);
  });

  it('menolak parameter KDF berbahaya (iterasi terlalu besar/kecil)', async () => {
    const file = JSON.parse(await createBackup([], 'pw', FAST));
    file.kdf.iterations = 2_000_000_000;
    await expect(decryptBackup(parseBackup(JSON.stringify(file)), 'pw', FAST)).rejects.toThrow(UnsupportedFormatError);
    file.kdf.iterations = 10;
    await expect(decryptBackup(parseBackup(JSON.stringify(file)), 'pw')).rejects.toThrow(UnsupportedFormatError);
  });

  it('entri dengan field rusak dirapikan; entri tanpa id dibuang', async () => {
    const weird = [
      { id: 'x', title: '  ', username: 5, password: null, createdAt: 'kemarin' },
      { title: 'tanpa id' },
    ] as unknown as Entry[];
    const text = await createBackup(weird, 'pw', FAST);
    const out = await decryptBackup(parseBackup(text), 'pw', FAST);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ id: 'x', title: '(tanpa judul)', username: '', password: '', url: '', notes: '' });
    expect(typeof out[0].createdAt).toBe('number');
  });

  it('nama file backup', () => {
    expect(backupFileName(new Date(2026, 11, 7))).toBe('gembok-backup-2026-12-07.gembok');
  });
});
