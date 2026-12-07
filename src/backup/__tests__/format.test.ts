import { seal } from '@/crypto/aes';
import { toBase64, utf8Encode } from '@/crypto/encoding';
import { UnsupportedFormatError } from '@/crypto/errors';
import { createKdfParams, deriveKey } from '@/crypto/kdf';
import type { Entry } from '@/db/entries';
import type { Profile } from '@/db/profiles';
import { backupFileName, BackupPasswordError, createBackup, decryptBackup, parseBackup } from '../format';

const FAST = { iterations: 1000, minIterations: 1000 };

const profile = (id: string, name: string): Profile => ({ id, name, color: 'rose', createdAt: 10, updatedAt: 20 });

const entry = (id: string, over: Partial<Entry> = {}): Entry => ({
  id,
  title: `Akun ${id}`,
  username: `user-${id}`,
  password: `rahasia-${id}`,
  url: 'https://contoh.id',
  notes: 'catatan 📝',
  profileId: 'p1',
  extras: [{ id: 'x1', label: 'Nomor telepon', value: '0812-1111-2222', secret: false }],
  createdAt: 1000,
  updatedAt: 2000,
  ...over,
});

const contents = () => ({ profiles: [profile('p1', 'Pacar')], entries: [entry('a'), entry('b')] });

describe('format backup', () => {
  it('ekspor → impor: profil, entri, dan kolom tambahan kembali persis', async () => {
    const c = contents();
    const text = await createBackup(c, 'pw-backup-123', FAST);
    expect(await decryptBackup(parseBackup(text), 'pw-backup-123', FAST)).toEqual(c);
  });

  it('isi file tidak memuat data plaintext apa pun (termasuk nama profil & nomor telepon)', async () => {
    const text = await createBackup(contents(), 'pw-backup-123', FAST);
    for (const v of ['Akun a', 'user-a', 'rahasia-a', 'contoh.id', 'catatan', 'Pacar', '0812', 'Nomor telepon']) {
      expect(text).not.toContain(v);
    }
  });

  it('password backup salah ditolak', async () => {
    const text = await createBackup(contents(), 'pw-backup-123', FAST);
    await expect(decryptBackup(parseBackup(text), 'salah', FAST)).rejects.toThrow(BackupPasswordError);
  });

  it('file yang diubah ditolak', async () => {
    const file = JSON.parse(await createBackup(contents(), 'pw', FAST));
    file.sealed.data = file.sealed.data.replace(/^./, (c: string) => (c === 'A' ? 'B' : 'A'));
    await expect(decryptBackup(parseBackup(JSON.stringify(file)), 'pw', FAST)).rejects.toThrow(BackupPasswordError);
  });

  it('backup kosong tetap valid', async () => {
    const text = await createBackup({ profiles: [], entries: [] }, 'pw', FAST);
    expect(await decryptBackup(parseBackup(text), 'pw', FAST)).toEqual({ profiles: [], entries: [] });
  });

  it('memakai salt baru setiap ekspor', async () => {
    const a = JSON.parse(await createBackup({ profiles: [], entries: [] }, 'pw', FAST));
    const b = JSON.parse(await createBackup({ profiles: [], entries: [] }, 'pw', FAST));
    expect(a.kdf.salt).not.toBe(b.kdf.salt);
  });

  it('backup lama (v1, tanpa profil & kolom tambahan) tetap bisa dibuka', async () => {
    const kdf = createKdfParams(1000);
    const key = await deriveKey('pw', kdf, FAST);
    const v1 = { v: 1, entries: [{ id: 'old', title: 'Lama', username: 'u', password: 'p', url: '', notes: '', createdAt: 1, updatedAt: 2 }] };
    const file = {
      app: 'gembok',
      format: 1,
      createdAt: new Date().toISOString(),
      kdf,
      sealed: seal(key, utf8Encode(JSON.stringify(v1)), utf8Encode('gembok:backup:v1')),
    };
    const out = await decryptBackup(parseBackup(JSON.stringify(file)), 'pw', FAST);
    expect(out.profiles).toEqual([]);
    expect(out.entries[0]).toMatchObject({ id: 'old', title: 'Lama', profileId: '', extras: [] });
    expect(toBase64(key)).toBeTruthy();
  });

  it('menolak file yang bukan backup Gembok', () => {
    expect(() => parseBackup('bukan json')).toThrow(UnsupportedFormatError);
    expect(() => parseBackup('{"app":"lain"}')).toThrow(/Bukan file backup/);
    expect(() => parseBackup('{"app":"gembok","format":99}')).toThrow(/Versi backup/);
    expect(() => parseBackup('{"app":"gembok","format":1}')).toThrow(/rusak/);
  });

  it('menolak parameter KDF berbahaya (iterasi terlalu besar/kecil)', async () => {
    const file = JSON.parse(await createBackup({ profiles: [], entries: [] }, 'pw', FAST));
    file.kdf.iterations = 2_000_000_000;
    await expect(decryptBackup(parseBackup(JSON.stringify(file)), 'pw', FAST)).rejects.toThrow(UnsupportedFormatError);
    file.kdf.iterations = 10;
    await expect(decryptBackup(parseBackup(JSON.stringify(file)), 'pw')).rejects.toThrow(UnsupportedFormatError);
  });

  it('data rusak dirapikan; entri/profil tanpa id dibuang', async () => {
    const weird = {
      profiles: [{ id: 'p', name: '  ', color: 'ungu-neon' }, { name: 'tanpa id' }],
      entries: [
        { id: 'x', title: '  ', username: 5, password: null, createdAt: 'kemarin', extras: [{ label: 'PIN', value: 1234 }] },
        { title: 'tanpa id' },
      ],
    } as unknown as { profiles: Profile[]; entries: Entry[] };
    const out = await decryptBackup(parseBackup(await createBackup(weird, 'pw', FAST)), 'pw', FAST);
    expect(out.profiles).toEqual([expect.objectContaining({ id: 'p', name: 'Tanpa nama', color: 'blue' })]);
    expect(out.entries).toHaveLength(1);
    expect(out.entries[0]).toMatchObject({ id: 'x', title: '(tanpa judul)', username: '', password: '' });
    expect(out.entries[0].extras[0]).toMatchObject({ label: 'PIN', value: '', secret: false });
  });

  it('nama file backup', () => {
    expect(backupFileName(new Date(2026, 11, 7))).toBe('gembok-backup-2026-12-07.gembok');
  });
});
