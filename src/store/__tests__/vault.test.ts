import { WrongPasswordError } from '@/crypto/errors';
import { migrate } from '@/db/migrations';
import { createMemoryDb } from '@/test-utils/nodeDb';
import { createVaultStore } from '../createVaultStore';

const KDF = { iterations: 1000, minIterations: 1000 };
const PW = 'kuda-laut-biru';

async function makeStore() {
  const db = createMemoryDb();
  await migrate(db);
  const getDb = async () => db;
  return { db, getDb, store: createVaultStore({ getDb, kdf: KDF }) };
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
    const fresh = createVaultStore({ getDb, kdf: KDF });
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

    const reopened = createVaultStore({ getDb, kdf: KDF });
    await reopened.getState().init();
    expect(reopened.getState().status).toBe('locked');

    await expect(reopened.getState().unlock('salah-password')).rejects.toThrow(WrongPasswordError);
    expect(reopened.getState().status).toBe('locked');
    expect(reopened.getState().dek).toBeNull();

    await reopened.getState().unlock(PW);
    expect(reopened.getState().status).toBe('unlocked');
  });

  it('kegagalan membuka database → status error', async () => {
    const store = createVaultStore({
      getDb: async () => {
        throw new Error('disk rusak');
      },
      kdf: KDF,
    });
    await store.getState().init();
    expect(store.getState()).toMatchObject({ status: 'error', error: 'disk rusak' });
  });
});

describe('vault store — entri', () => {
  const fields = (title: string, over = {}) => ({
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

    const reopened = createVaultStore({ getDb, kdf: KDF });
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
