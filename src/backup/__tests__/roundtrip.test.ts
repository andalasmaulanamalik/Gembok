import { migrate } from '@/db/migrations';
import type { Db } from '@/db/types';
import type { BiometricVault } from '@/services/biometricTypes';
import { createVaultStore } from '@/store/createVaultStore';
import { createMemoryDb } from '@/test-utils/nodeDb';
import { createBackup, decryptBackup, parseBackup } from '../format';

const KDF = { iterations: 1000, minIterations: 1000 };
const noBio: BiometricVault = {
  isAvailable: async () => false,
  saveDek: async () => {},
  loadDek: async () => null,
  clear: async () => {},
};

/** Satu "HP": database sendiri, master password sendiri. */
async function phone(master: string, clock = { t: 1_000 }) {
  const db = createMemoryDb();
  await migrate(db);
  const store = createVaultStore({ getDb: async () => db as Db, biometric: noBio, kdf: KDF, now: () => clock.t });
  await store.getState().init();
  await store.getState().setup(master, master);
  return { db, store, clock };
}

const fields = (title: string, password = 'pw', profileId = '') => ({
  title,
  username: 'u',
  password,
  url: '',
  notes: '',
  profileId,
  extras: [],
});

const snapshot = (s: ReturnType<typeof createVaultStore>) => ({
  profiles: s.getState().profiles,
  entries: s.getState().entries,
});

const roundtrip = async (s: ReturnType<typeof createVaultStore>, pw = 'pw-backup') =>
  decryptBackup(parseBackup(await createBackup(snapshot(s), pw, KDF)), pw, KDF);

describe('backup HP A → restore HP B', () => {
  it('restore ke HP baru (master password berbeda) mengembalikan profil, akun, dan kolom tambahan', async () => {
    const clockA = { t: 1_000 };
    const a = await phone('master-hp-a', clockA);
    clockA.t = 2_000;
    const ayah = await a.store.getState().addProfile({ name: 'Ayah', color: 'blue' });
    await a.store.getState().addEntry(fields('Gmail', 'g-123'));
    await a.store.getState().addEntry({
      ...fields('Bank', 'b-456', ayah.id),
      extras: [{ id: 'x', label: 'Nomor telepon', value: '0812-9999', secret: false }],
    });
    const backup = await roundtrip(a.store);

    const b = await phone('master-hp-b-lain');
    const res = await b.store.getState().importBackup(backup, 'merge');
    expect(res).toEqual({ added: 2, updated: 0, skipped: 0, removed: 0 });

    const st = b.store.getState();
    // Profil bawaan HP B yang masih kosong diganti profil dari backup (tidak ada "Saya" ganda).
    expect(st.profiles.map((p) => p.name)).toEqual(['Saya', 'Ayah']);
    const bank = st.entries.find((e) => e.title === 'Bank')!;
    expect(bank.profileId).toBe(ayah.id);
    expect(bank.extras[0]).toMatchObject({ label: 'Nomor telepon', value: '0812-9999' });

    // Tetap terbaca setelah HP B dikunci & dibuka lagi.
    b.store.getState().lock();
    await b.store.getState().unlock('master-hp-b-lain');
    expect(b.store.getState().entries).toHaveLength(2);
    expect(b.store.getState().profiles).toHaveLength(2);
  });

  it('timpa: profil & akun lokal diganti isi backup', async () => {
    const a = await phone('master-pw-1');
    await a.store.getState().addEntry(fields('Dari backup'));
    const backup = await roundtrip(a.store);

    const b = await phone('master-pw-b');
    await b.store.getState().addProfile({ name: 'Teman', color: 'green' });
    await b.store.getState().addEntry(fields('Lokal 1'));
    await b.store.getState().addEntry(fields('Lokal 2'));
    const res = await b.store.getState().importBackup(backup, 'replace');
    expect(res).toEqual({ added: 1, updated: 0, skipped: 0, removed: 2 });
    expect(b.store.getState().entries.map((e) => e.title)).toEqual(['Dari backup']);
    expect(b.store.getState().profiles.map((p) => p.name)).toEqual(['Saya']);
  });

  it('gabung: entri lebih baru menang, lebih lama dilewati, entri lokal lain tetap', async () => {
    const clock = { t: 1_000 };
    const a = await phone('master-pw-1', clock);
    const gmail = await a.store.getState().addEntry(fields('Gmail', 'lama'));
    const backup = await roundtrip(a.store);

    clock.t = 5_000;
    await a.store.getState().updateEntry(gmail.id, fields('Gmail', 'baru'));
    await a.store.getState().addEntry(fields('Lokal saja'));

    const res = await a.store.getState().importBackup(backup, 'merge');
    expect(res).toEqual({ added: 0, updated: 0, skipped: 1, removed: 0 });
    expect(a.store.getState().entries.find((e) => e.id === gmail.id)?.password).toBe('baru');
    expect(a.store.getState().entries).toHaveLength(2);
  });

  it('backup lama tanpa profil → akun masuk ke profil pertama', async () => {
    const b = await phone('master-pw-b');
    const legacy = {
      profiles: [],
      entries: [{ ...fields('Lama'), id: 'old-1', createdAt: 1, updatedAt: 2 }],
    };
    await b.store.getState().importBackup(legacy, 'merge');
    const first = b.store.getState().profiles[0];
    expect(b.store.getState().entries[0]).toMatchObject({ title: 'Lama', profileId: first.id });
  });

  it('impor ditolak saat vault terkunci', async () => {
    const a = await phone('master-pw-1');
    a.store.getState().lock();
    await expect(a.store.getState().importBackup({ profiles: [], entries: [] }, 'merge')).rejects.toThrow(/terkunci/);
  });

  it('waktu backup terakhir tersimpan', async () => {
    const clock = { t: 42_000 };
    const a = await phone('master-pw-1', clock);
    await a.store.getState().markBackupDone();
    const reopened = createVaultStore({ getDb: async () => a.db, biometric: noBio, kdf: KDF });
    await reopened.getState().init();
    expect(reopened.getState().lastBackupAt).toBe(42_000);
  });
});
