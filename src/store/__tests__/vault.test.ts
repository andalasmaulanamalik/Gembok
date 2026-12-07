import { WrongPasswordError } from '@/crypto/errors';
import { migrate } from '@/db/migrations';
import { createMemoryDb } from '@/test-utils/nodeDb';
import type { Db } from '@/db/types';
import type { BiometricVault } from '@/services/biometricTypes';
import { createVaultStore, type VaultDeps } from '../createVaultStore';
import { BiometricInvalidatedError, LockedOutError } from '../errors';

const KDF = { iterations: 1000, minIterations: 1000 };

/** Biometrik palsu: menyimpan DEK di memori. */
function fakeBiometric(available = true) {
  let stored: Uint8Array | null = null;
  const flags = { available, cancelNext: false };
  const bio = {
    flags,
    invalidate: () => (stored = null),
    tamper: () => {
      if (stored) stored = stored.map((b) => b ^ 1);
    },
    isAvailable: jest.fn(async () => flags.available),
    saveDek: jest.fn(async (dek: Uint8Array) => {
      stored = Uint8Array.from(dek);
    }),
    loadDek: jest.fn(async () => {
      if (flags.cancelNext) {
        flags.cancelNext = false;
        throw new Error('User canceled');
      }
      return stored ? Uint8Array.from(stored) : null;
    }),
    clear: jest.fn(async () => {
      stored = null;
    }),
  };
  return bio satisfies BiometricVault;
}

const deps = (getDb: () => Promise<Db>, extra: Partial<VaultDeps> = {}): VaultDeps => ({
  getDb,
  biometric: fakeBiometric(),
  kdf: KDF,
  ...extra,
});
const PW = 'kuda-laut-biru';

async function makeStore() {
  const db = createMemoryDb();
  await migrate(db);
  const getDb = async () => db;
  return { db, getDb, store: createVaultStore(deps(getDb)) };
}

describe('vault store', () => {
  it('database kosong → uninitialized', async () => {
    const { store } = await makeStore();
    expect(store.getState().status).toBe('loading');
    await store.getState().init();
    expect(store.getState().status).toBe('uninitialized');
  });

  it('setup → unlocked dengan DEK di memori', async () => {
    const { store } = await makeStore();
    await store.getState().init();
    await store.getState().setup(PW, PW);
    expect(store.getState().status).toBe('unlocked');
    expect(store.getState().dek).toHaveLength(32);
  });

  it('setup menolak password tidak valid dan tidak menyimpan apa pun', async () => {
    const { store, getDb } = await makeStore();
    await store.getState().init();
    await expect(store.getState().setup('pendek', 'pendek')).rejects.toThrow(/minimal/);
    await expect(store.getState().setup(PW, PW + 'x')).rejects.toThrow(/tidak sama/);
    expect(store.getState().status).toBe('uninitialized');
    const fresh = createVaultStore(deps(getDb));
    await fresh.getState().init();
    expect(fresh.getState().status).toBe('uninitialized');
  });

  it('setup tidak bisa dijalankan dua kali', async () => {
    const { store } = await makeStore();
    await store.getState().init();
    await store.getState().setup(PW, PW);
    await expect(store.getState().setup('lain-lagi-123', 'lain-lagi-123')).rejects.toThrow(/sudah/);
  });

  it('lock menghapus DEK (di-nol-kan) lalu unlock mengembalikan DEK yang sama', async () => {
    const { store } = await makeStore();
    await store.getState().init();
    await store.getState().setup(PW, PW);
    const dek = store.getState().dek!;
    const copy = Uint8Array.from(dek);

    store.getState().lock();
    expect(store.getState().status).toBe('locked');
    expect(store.getState().dek).toBeNull();
    expect(dek.every((b) => b === 0)).toBe(true);

    await store.getState().unlock(PW);
    expect(store.getState().status).toBe('unlocked');
    expect(store.getState().dek).toEqual(copy);
  });

  it('buka ulang aplikasi (store baru) → locked; password salah ditolak', async () => {
    const { store, getDb } = await makeStore();
    await store.getState().init();
    await store.getState().setup(PW, PW);

    const reopened = createVaultStore(deps(getDb));
    await reopened.getState().init();
    expect(reopened.getState().status).toBe('locked');

    await expect(reopened.getState().unlock('salah-password')).rejects.toThrow(WrongPasswordError);
    expect(reopened.getState().status).toBe('locked');
    expect(reopened.getState().dek).toBeNull();

    await reopened.getState().unlock(PW);
    expect(reopened.getState().status).toBe('unlocked');
  });

  it('kegagalan membuka database → status error', async () => {
    const store = createVaultStore(
      deps(async () => {
        throw new Error('disk rusak');
      }),
    );
    await store.getState().init();
    expect(store.getState()).toMatchObject({ status: 'error', error: 'disk rusak' });
  });
});

describe('vault store — entri', () => {
  const fields = (title: string, over = {}) => ({
    profileId: '',
    extras: [],
    title,
    username: 'user',
    password: 'pw-' + title,
    url: '',
    notes: '',
    ...over,
  });

  async function unlocked() {
    const ctx = await makeStore();
    await ctx.store.getState().init();
    await ctx.store.getState().setup(PW, PW);
    return ctx;
  }

  it('tambah entri: tersimpan, terurut, dan judul di-trim', async () => {
    const { store } = await unlocked();
    await store.getState().addEntry(fields('  zoom  '));
    await store.getState().addEntry(fields('Bank'));
    expect(store.getState().entries.map((e) => e.title)).toEqual(['Bank', 'zoom']);
  });

  it('judul kosong ditolak', async () => {
    const { store } = await unlocked();
    await expect(store.getState().addEntry(fields('   '))).rejects.toThrow(/wajib/);
    expect(store.getState().entries).toHaveLength(0);
  });

  it('password tidak di-trim (spasi bisa jadi bagian password)', async () => {
    const { store } = await unlocked();
    const e = await store.getState().addEntry(fields('A', { password: '  spasi  ' }));
    expect(e.password).toBe('  spasi  ');
  });

  it('edit dan hapus memperbarui memori dan database', async () => {
    const { store, getDb } = await unlocked();
    const a = await store.getState().addEntry(fields('A'));
    await store.getState().updateEntry(a.id, fields('A', { password: 'baru' }));
    expect(store.getState().entries[0].password).toBe('baru');

    store.getState().lock();
    await store.getState().unlock(PW);
    expect(store.getState().entries[0].password).toBe('baru');

    await store.getState().deleteEntry(a.id);
    expect(store.getState().entries).toHaveLength(0);

    const reopened = createVaultStore(deps(getDb));
    await reopened.getState().init();
    await reopened.getState().unlock(PW);
    expect(reopened.getState().entries).toHaveLength(0);
  });

  it('lock mengosongkan entri; unlock memuat ulang dari database', async () => {
    const { store } = await unlocked();
    await store.getState().addEntry(fields('A'));
    store.getState().lock();
    expect(store.getState().entries).toEqual([]);
    await store.getState().unlock(PW);
    expect(store.getState().entries.map((e) => e.title)).toEqual(['A']);
  });

  it('operasi entri ditolak saat terkunci', async () => {
    const { store } = await unlocked();
    const a = await store.getState().addEntry(fields('A'));
    store.getState().lock();
    await expect(store.getState().addEntry(fields('B'))).rejects.toThrow(/terkunci/);
    await expect(store.getState().updateEntry(a.id, fields('B'))).rejects.toThrow(/terkunci/);
    await expect(store.getState().deleteEntry(a.id)).rejects.toThrow(/terkunci/);
  });
});

describe('vault store — batas percobaan password', () => {
  async function lockedStore(clock: { t: number }) {
    const db = createMemoryDb();
    await migrate(db);
    const getDb = async () => db;
    const store = createVaultStore(deps(getDb, { now: () => clock.t }));
    await store.getState().init();
    await store.getState().setup(PW, PW);
    store.getState().lock();
    return { store, getDb };
  }

  it('4 kali salah tanpa jeda, ke-5 memicu jeda 30 detik', async () => {
    const clock = { t: 1_000_000 };
    const { store } = await lockedStore(clock);
    for (let i = 1; i <= 4; i++) {
      await expect(store.getState().unlock('salah')).rejects.toThrow(WrongPasswordError);
      expect(store.getState().lockoutUntil).toBeNull();
    }
    await expect(store.getState().unlock('salah')).rejects.toThrow(WrongPasswordError);
    expect(store.getState().failedAttempts).toBe(5);
    expect(store.getState().lockoutUntil).toBe(clock.t + 30_000);
  });

  it('selama jeda, password benar pun ditolak tanpa menjalankan KDF', async () => {
    const clock = { t: 1_000_000 };
    const { store } = await lockedStore(clock);
    for (let i = 0; i < 5; i++) await store.getState().unlock('salah').catch(() => {});
    await expect(store.getState().unlock(PW)).rejects.toThrow(LockedOutError);
    expect(store.getState().status).toBe('locked');

    clock.t += 30_000;
    await store.getState().unlock(PW);
    expect(store.getState().status).toBe('unlocked');
    expect(store.getState().failedAttempts).toBe(0);
    expect(store.getState().lockoutUntil).toBeNull();
  });

  it('jeda berlipat ganda pada kegagalan berikutnya', async () => {
    const clock = { t: 1_000_000 };
    const { store } = await lockedStore(clock);
    for (let i = 0; i < 5; i++) await store.getState().unlock('salah').catch(() => {});
    clock.t = store.getState().lockoutUntil!;
    await store.getState().unlock('salah').catch(() => {});
    expect(store.getState().lockoutUntil).toBe(clock.t + 60_000);
  });

  it('hitungan percobaan tetap tersimpan setelah aplikasi dibuka ulang', async () => {
    const clock = { t: 1_000_000 };
    const { store, getDb } = await lockedStore(clock);
    for (let i = 0; i < 5; i++) await store.getState().unlock('salah').catch(() => {});

    const reopened = createVaultStore(deps(getDb, { now: () => clock.t }));
    await reopened.getState().init();
    expect(reopened.getState().failedAttempts).toBe(5);
    await expect(reopened.getState().unlock(PW)).rejects.toThrow(LockedOutError);
  });
});

describe('vault store — sidik jari', () => {
  async function setupWithBio(bio = fakeBiometric()) {
    const db = createMemoryDb();
    await migrate(db);
    const getDb = async () => db;
    const store = createVaultStore(deps(getDb, { biometric: bio }));
    await store.getState().init();
    await store.getState().setup(PW, PW);
    return { store, getDb, bio };
  }

  it('aktifkan lalu buka kunci dengan sidik jari', async () => {
    const { store } = await setupWithBio();
    await store.getState().addEntry({ title: 'A', username: '', password: 'x', url: '', notes: '', profileId: '', extras: [] });
    await store.getState().enableBiometric();
    expect(store.getState().settings.biometricEnabled).toBe(true);

    store.getState().lock();
    await store.getState().unlockWithBiometric();
    expect(store.getState().status).toBe('unlocked');
    expect(store.getState().entries.map((e) => e.title)).toEqual(['A']);
  });

  it('pengaturan sidik jari tersimpan setelah aplikasi dibuka ulang', async () => {
    const { store, getDb, bio } = await setupWithBio();
    await store.getState().enableBiometric();
    const reopened = createVaultStore(deps(getDb, { biometric: bio }));
    await reopened.getState().init();
    expect(reopened.getState().settings.biometricEnabled).toBe(true);
    await reopened.getState().unlockWithBiometric();
    expect(reopened.getState().status).toBe('unlocked');
  });

  it('tidak bisa diaktifkan jika HP tidak punya sidik jari', async () => {
    const { store } = await setupWithBio(fakeBiometric(false));
    await expect(store.getState().enableBiometric()).rejects.toThrow(/belum tersedia/);
    expect(store.getState().settings.biometricEnabled).toBe(false);
  });

  it('pembatalan prompt: tetap terkunci, sidik jari tetap aktif', async () => {
    const { store, bio } = await setupWithBio();
    await store.getState().enableBiometric();
    store.getState().lock();
    bio.flags.cancelNext = true;
    await expect(store.getState().unlockWithBiometric()).rejects.toThrow(/canceled/);
    expect(store.getState().status).toBe('locked');
    expect(store.getState().settings.biometricEnabled).toBe(true);
  });

  it('kunci tidak berlaku lagi (sidik jari berubah) → dinonaktifkan dengan pesan jelas', async () => {
    const { store, bio } = await setupWithBio();
    await store.getState().enableBiometric();
    store.getState().lock();
    bio.invalidate();
    await expect(store.getState().unlockWithBiometric()).rejects.toThrow(BiometricInvalidatedError);
    expect(store.getState().status).toBe('locked');
    expect(store.getState().settings.biometricEnabled).toBe(false);
  });

  it('DEK yang salah dari penyimpanan biometrik ditolak (tidak membuka vault)', async () => {
    const { store, bio } = await setupWithBio();
    await store.getState().enableBiometric();
    store.getState().lock();
    bio.tamper();
    await expect(store.getState().unlockWithBiometric()).rejects.toThrow(BiometricInvalidatedError);
    expect(store.getState().status).toBe('locked');
    expect(store.getState().dek).toBeNull();
    expect(bio.clear).toHaveBeenCalled();
  });

  it('sidik jari yang berhasil mereset hitungan percobaan password', async () => {
    const { store } = await setupWithBio();
    await store.getState().enableBiometric();
    store.getState().lock();
    for (let i = 0; i < 5; i++) await store.getState().unlock('salah').catch(() => {});
    expect(store.getState().lockoutUntil).not.toBeNull();
    await store.getState().unlockWithBiometric();
    expect(store.getState().status).toBe('unlocked');
    expect(store.getState().failedAttempts).toBe(0);
  });

  it('nonaktifkan sidik jari menghapus DEK dari penyimpanan biometrik', async () => {
    const { store, bio } = await setupWithBio();
    await store.getState().enableBiometric();
    await store.getState().disableBiometric();
    expect(bio.clear).toHaveBeenCalled();
    expect(store.getState().settings.biometricEnabled).toBe(false);
  });

  it('vault lama tanpa dek_check mendapatkannya saat unlock dengan password', async () => {
    const { store, getDb, bio } = await setupWithBio();
    const db = await getDb();
    await db.runAsync("DELETE FROM meta WHERE key = 'dek_check'");
    await store.getState().enableBiometric();
    store.getState().lock();
    await store.getState().unlock(PW);
    store.getState().lock();
    await store.getState().unlockWithBiometric();
    expect(store.getState().status).toBe('unlocked');
    expect(bio.loadDek).toHaveBeenCalled();
  });
});

describe('vault store — pengaturan', () => {
  it('menyimpan pengaturan auto-lock dan menolak nilai tidak dikenal', async () => {
    const { store, getDb } = await makeStore();
    await store.getState().init();
    await store.getState().updateSettings({ autoLockMinutes: 15, backgroundLockSeconds: 30 });
    await store.getState().updateSettings({ autoLockMinutes: 999 });
    const reopened = createVaultStore(deps(getDb));
    await reopened.getState().init();
    expect(reopened.getState().settings).toMatchObject({ autoLockMinutes: 5, backgroundLockSeconds: 30 });
  });
});
