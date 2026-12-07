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

const fields = (title: string, password = 'pw') => ({ title, username: 'u', password, url: '', notes: '' });

describe('backup HP A → restore HP B', () => {
  it('restore ke HP baru (master password berbeda) mengembalikan semua data', async () => {
    const a = await phone('master-hp-a');
    await a.store.getState().addEntry(fields('Gmail', 'g-123'));
    await a.store.getState().addEntry(fields('Bank', 'b-456'));
    const file = await createBackup(a.store.getState().entries, 'pw-backup', KDF);

    const b = await phone('master-hp-b-lain');
    const items = await decryptBackup(parseBackup(file), 'pw-backup', KDF);
    const res = await b.store.getState().importEntries(items, 'merge');

    expect(res).toEqual({ added: 2, updated: 0, skipped: 0, removed: 0 });
    expect(b.store.getState().entries.map((e) => [e.title, e.password])).toEqual([
      ['Bank', 'b-456'],
      ['Gmail', 'g-123'],
    ]);

    // Data tetap terbaca setelah HP B dikunci & dibuka lagi (dienkripsi ulang dengan DEK HP B).
    b.store.getState().lock();
    await b.store.getState().unlock('master-hp-b-lain');
    expect(b.store.getState().entries).toHaveLength(2);
  });

  it('gabung: entri lebih baru menang, entri lebih lama dilewati, entri lokal lain tetap', async () => {
    const clock = { t: 1_000 };
    const a = await phone('master-pw-1', clock);
    const gmail = await a.store.getState().addEntry(fields('Gmail', 'lama'));
    const file = await createBackup(a.store.getState().entries, 'pw', KDF);

    clock.t = 5_000;
    await a.store.getState().updateEntry(gmail.id, fields('Gmail', 'baru'));
    await a.store.getState().addEntry(fields('Lokal saja'));

    const items = await decryptBackup(parseBackup(file), 'pw', KDF);
    const res = await a.store.getState().importEntries(items, 'merge');
    expect(res).toEqual({ added: 0, updated: 0, skipped: 1, removed: 0 });
    expect(a.store.getState().entries.find((e) => e.id === gmail.id)?.password).toBe('baru');
    expect(a.store.getState().entries).toHaveLength(2);
  });

  it('gabung: versi backup yang lebih baru menggantikan versi lokal', async () => {
    const clock = { t: 1_000 };
    const a = await phone('master-pw-1', clock);
    const e = await a.store.getState().addEntry(fields('Gmail', 'lokal-lama'));
    const b = await phone('master-pw-2', clock);
    await b.store.getState().importEntries(a.store.getState().entries, 'merge');

    clock.t = 9_000;
    await a.store.getState().updateEntry(e.id, fields('Gmail', 'versi-baru'));
    const file = await createBackup(a.store.getState().entries, 'pw', KDF);
    const res = await b.store.getState().importEntries(await decryptBackup(parseBackup(file), 'pw', KDF), 'merge');
    expect(res.updated).toBe(1);
    expect(b.store.getState().entries[0].password).toBe('versi-baru');
  });

  it('timpa: semua entri lokal diganti isi backup', async () => {
    const a = await phone('master-pw-1');
    await a.store.getState().addEntry(fields('Dari backup'));
    const file = await createBackup(a.store.getState().entries, 'pw', KDF);

    const b = await phone('master-pw-b');
    await b.store.getState().addEntry(fields('Lokal 1'));
    await b.store.getState().addEntry(fields('Lokal 2'));
    const res = await b.store
      .getState()
      .importEntries(await decryptBackup(parseBackup(file), 'pw', KDF), 'replace');
    expect(res).toEqual({ added: 1, updated: 0, skipped: 0, removed: 2 });
    expect(b.store.getState().entries.map((e) => e.title)).toEqual(['Dari backup']);
  });

  it('impor ditolak saat vault terkunci', async () => {
    const a = await phone('master-pw-1');
    a.store.getState().lock();
    await expect(a.store.getState().importEntries([], 'merge')).rejects.toThrow(/terkunci/);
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
