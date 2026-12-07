import { createVaultKeys } from '@/crypto/keys';
import { seal } from '@/crypto/aes';
import { utf8Encode } from '@/crypto/encoding';
import { searchEntries, normalizeFields, type EntryFields } from '@/db/entries';
import { saveDekCheck, saveWrappedKey } from '@/db/meta';
import { migrate } from '@/db/migrations';
import type { BiometricVault } from '@/services/biometricTypes';
import { createMemoryDb } from '@/test-utils/nodeDb';
import { createVaultStore } from '../createVaultStore';

const KDF = { iterations: 1000, minIterations: 1000 };
const PW = 'kuda-laut-biru';
const noBio: BiometricVault = { isAvailable: async () => false, saveDek: async () => {}, loadDek: async () => null, clear: async () => {} };

const fields = (title: string, profileId = '', over: Partial<EntryFields> = {}): EntryFields => ({
  title,
  username: '',
  password: 'pw',
  url: '',
  notes: '',
  profileId,
  extras: [],
  ...over,
});

async function unlocked() {
  const db = createMemoryDb();
  await migrate(db);
  const clock = { t: 1_000 };
  const store = createVaultStore({ getDb: async () => db, biometric: noBio, kdf: KDF, now: () => clock.t++ });
  await store.getState().init();
  await store.getState().setup(PW, PW);
  return { db, store };
}

describe('profil', () => {
  it('vault baru langsung punya profil "Saya"', async () => {
    const { store } = await unlocked();
    expect(store.getState().profiles.map((p) => p.name)).toEqual(['Saya']);
  });

  it('tambah, ubah, urutan sesuai waktu dibuat; tersimpan setelah kunci/buka', async () => {
    const { store } = await unlocked();
    const pacar = await store.getState().addProfile({ name: '  Pacar ', color: 'rose' });
    await store.getState().addProfile({ name: 'Ayah', color: 'blue' });
    await store.getState().updateProfile(pacar.id, { name: 'Sayang', color: 'violet' });
    expect(store.getState().profiles.map((p) => [p.name, p.color])).toEqual([
      ['Saya', 'navy'],
      ['Sayang', 'violet'],
      ['Ayah', 'blue'],
    ]);
    store.getState().lock();
    expect(store.getState().profiles).toEqual([]);
    await store.getState().unlock(PW);
    expect(store.getState().profiles.map((p) => p.name)).toEqual(['Saya', 'Sayang', 'Ayah']);
  });

  it('nama profil kosong ditolak', async () => {
    const { store } = await unlocked();
    await expect(store.getState().addProfile({ name: '   ', color: 'blue' })).rejects.toThrow(/wajib/);
  });

  it('akun masuk ke profil yang dipilih; profil tak dikenal ditolak', async () => {
    const { store } = await unlocked();
    const ibu = await store.getState().addProfile({ name: 'Ibu', color: 'green' });
    const e = await store.getState().addEntry(fields('Shopee', ibu.id));
    expect(e.profileId).toBe(ibu.id);
    await expect(store.getState().addEntry(fields('X', 'tidak-ada'))).rejects.toThrow(/Profil tidak ditemukan/);
  });

  it('akun bisa dipindah ke profil lain', async () => {
    const { store } = await unlocked();
    const adik = await store.getState().addProfile({ name: 'Adik', color: 'amber' });
    const e = await store.getState().addEntry(fields('Roblox'));
    await store.getState().updateEntry(e.id, fields('Roblox', adik.id));
    store.getState().lock();
    await store.getState().unlock(PW);
    expect(store.getState().entries[0].profileId).toBe(adik.id);
  });

  it('hapus profil ikut menghapus semua akunnya, akun profil lain tetap', async () => {
    const { store } = await unlocked();
    const teman = await store.getState().addProfile({ name: 'Teman', color: 'green' });
    await store.getState().addEntry(fields('Milik saya'));
    await store.getState().addEntry(fields('Milik teman 1', teman.id));
    await store.getState().addEntry(fields('Milik teman 2', teman.id));
    await store.getState().deleteProfile(teman.id);
    expect(store.getState().entries.map((e) => e.title)).toEqual(['Milik saya']);
    store.getState().lock();
    await store.getState().unlock(PW);
    expect(store.getState().entries.map((e) => e.title)).toEqual(['Milik saya']);
    expect(store.getState().profiles.map((p) => p.name)).toEqual(['Saya']);
  });

  it('profil terakhir tidak bisa dihapus', async () => {
    const { store } = await unlocked();
    await expect(store.getState().deleteProfile(store.getState().profiles[0].id)).rejects.toThrow(/Minimal/);
  });

  it('nama profil terenkripsi di database', async () => {
    const { db, store } = await unlocked();
    await store.getState().addProfile({ name: 'Pacarku Tersayang', color: 'rose' });
    const dump = JSON.stringify(db.raw.prepare('SELECT * FROM profiles').all());
    expect(dump).not.toContain('Pacarku');
    expect(dump).not.toContain('Saya');
  });
});

describe('migrasi dari versi sebelum profil', () => {
  it('akun lama (payload v1, tanpa profil) otomatis masuk ke profil "Saya" saat dibuka', async () => {
    const db = createMemoryDb();
    await migrate(db);
    // Simulasikan vault versi lama: DEK + entri payload v1 langsung di DB, tanpa profil.
    const { dek, wrapped } = await createVaultKeys(PW, KDF);
    await saveWrappedKey(db, wrapped);
    await saveDekCheck(db, seal(dek, utf8Encode('gembok'), utf8Encode('gembok:dek-check:v1')));
    const id = 'lama-1';
    const v1 = JSON.stringify({ v: 1, title: 'Akun lama', username: 'u', password: 'p', url: '', notes: '' });
    const { iv, data } = seal(dek, utf8Encode(v1), utf8Encode(`gembok:entry:v1:${id}`));
    await db.runAsync('INSERT INTO entries (id, iv, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', id, iv, data, 5, 6);

    const store = createVaultStore({ getDb: async () => db, biometric: noBio, kdf: KDF });
    await store.getState().init();
    await store.getState().unlock(PW);
    const [saya] = store.getState().profiles;
    expect(saya.name).toBe('Saya');
    expect(store.getState().entries[0]).toMatchObject({ title: 'Akun lama', profileId: saya.id, extras: [], updatedAt: 6 });

    // Perubahan tersimpan permanen.
    store.getState().lock();
    await store.getState().unlock(PW);
    expect(store.getState().profiles).toHaveLength(1);
    expect(store.getState().entries[0].profileId).toBe(saya.id);
  });
});

describe('kolom tambahan', () => {
  it('tersimpan terenkripsi dan kembali utuh', async () => {
    const { db, store } = await unlocked();
    await store.getState().addEntry(
      fields('Gojek', '', {
        extras: [
          { id: 'a', label: 'Nomor telepon', value: '0812-3456-7890', secret: false },
          { id: 'b', label: 'PIN', value: '123456', secret: true },
        ],
      }),
    );
    const dump = JSON.stringify(db.raw.prepare('SELECT * FROM entries').all());
    expect(dump).not.toContain('0812');
    expect(dump).not.toContain('Nomor telepon');
    store.getState().lock();
    await store.getState().unlock(PW);
    expect(store.getState().entries[0].extras).toEqual([
      { id: 'a', label: 'Nomor telepon', value: '0812-3456-7890', secret: false },
      { id: 'b', label: 'PIN', value: '123456', secret: true },
    ]);
  });

  it('kolom kosong dibuang; kolom berisi tanpa label diberi label "Kolom"', () => {
    const clean = normalizeFields(
      fields('X', 'p1', {
        extras: [
          { id: '1', label: '  ', value: '', secret: false },
          { id: '2', label: '', value: 'isi', secret: false },
          { id: '3', label: ' Telepon ', value: '08', secret: false },
        ],
      }),
    );
    expect(clean.extras.map((x) => [x.label, x.value])).toEqual([
      ['Kolom', 'isi'],
      ['Telepon', '08'],
    ]);
  });

  it('pencarian menemukan nomor telepon, tapi tidak isi kolom rahasia', () => {
    const base = { id: 'e', createdAt: 0, updatedAt: 0 };
    const list = [
      { ...base, ...fields('Gojek', 'p', { extras: [{ id: 'a', label: 'Telepon', value: '0812-777', secret: false }] }) },
      { ...base, id: 'f', ...fields('Bank', 'p', { extras: [{ id: 'b', label: 'PIN', value: '0812', secret: true }] }) },
    ];
    expect(searchEntries(list, '0812').map((e) => e.title)).toEqual(['Gojek']);
  });
});
