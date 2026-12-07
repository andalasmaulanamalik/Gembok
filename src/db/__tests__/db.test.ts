import { createVaultKeys, unwrapDek } from '@/crypto/keys';
import { DecryptionError } from '@/crypto/errors';
import { randomBytes } from '@/crypto/random';
import { createMemoryDb } from '@/test-utils/nodeDb';
import {
  createEntry,
  deleteEntry,
  getEntry,
  listEntries,
  newId,
  searchEntries,
  updateEntry,
  type EntryFields,
} from '../entries';
import { getWrappedKey, isVaultInitialized, saveWrappedKey } from '../meta';
import { getSchemaVersion, LATEST_SCHEMA_VERSION, migrate } from '../migrations';

const FAST = { iterations: 1000, minIterations: 1000 };

const sample = (over: Partial<EntryFields> = {}): EntryFields => ({
  profileId: 'p1',
  extras: [],
  title: 'Gmail Pribadi',
  username: 'saya@gmail.com',
  password: 'S4ngat-R4hasia!',
  url: 'https://mail.google.com',
  notes: 'email pemulihan: cadangan@example.com',
  ...over,
});

async function setup() {
  const db = createMemoryDb();
  await migrate(db);
  return { db, dek: randomBytes(32) };
}

describe('Migrasi', () => {
  it('database baru dimigrasi ke versi terbaru', async () => {
    const db = createMemoryDb();
    expect(await getSchemaVersion(db)).toBe(0);
    expect(await migrate(db)).toBe(LATEST_SCHEMA_VERSION);
  });

  it('idempoten jika dijalankan ulang', async () => {
    const db = createMemoryDb();
    await migrate(db);
    await expect(migrate(db)).resolves.toBe(LATEST_SCHEMA_VERSION);
  });

  it('menolak database dari versi aplikasi yang lebih baru', async () => {
    const db = createMemoryDb();
    await db.execAsync(`PRAGMA user_version = ${LATEST_SCHEMA_VERSION + 1}`);
    await expect(migrate(db)).rejects.toThrow(/lebih baru/);
  });
});

describe('Meta / kunci vault', () => {
  it('menyimpan dan membaca DEK terbungkus', async () => {
    const { db } = await setup();
    expect(await isVaultInitialized(db)).toBe(false);

    const { dek, wrapped } = await createVaultKeys('master', FAST);
    await saveWrappedKey(db, wrapped);

    expect(await isVaultInitialized(db)).toBe(true);
    const loaded = await getWrappedKey(db);
    expect(await unwrapDek('master', loaded!, FAST)).toEqual(dek);
  });
});

describe('Entri terenkripsi', () => {
  it('CRUD lengkap', async () => {
    const { db, dek } = await setup();

    const created = await createEntry(db, dek, sample(), 1000);
    expect(await getEntry(db, dek, created.id)).toEqual(created);

    await updateEntry(db, dek, created.id, sample({ password: 'baru' }), 2000);
    const updated = await getEntry(db, dek, created.id);
    expect(updated?.password).toBe('baru');
    expect(updated?.createdAt).toBe(1000);
    expect(updated?.updatedAt).toBe(2000);

    await deleteEntry(db, created.id);
    expect(await getEntry(db, dek, created.id)).toBeNull();
  });

  it('update entri yang tidak ada → error', async () => {
    const { db, dek } = await setup();
    await expect(updateEntry(db, dek, newId(), sample())).rejects.toThrow();
  });

  it('daftar diurutkan berdasarkan judul', async () => {
    const { db, dek } = await setup();
    for (const t of ['zoom', 'Bank BCA', 'akun kampus']) await createEntry(db, dek, sample({ title: t }));
    expect((await listEntries(db, dek)).map((e) => e.title)).toEqual(['akun kampus', 'Bank BCA', 'zoom']);
  });

  it('isi database mentah tidak memuat data plaintext', async () => {
    const { db, dek } = await setup();
    const s = sample();
    await createEntry(db, dek, s);
    const dump = JSON.stringify(db.raw.prepare('SELECT * FROM entries').all());
    for (const value of Object.values(s)) if (typeof value === 'string' && value) expect(dump).not.toContain(value);
    expect(dump).not.toContain('Gmail');
  });

  it('DEK salah tidak bisa membaca entri', async () => {
    const { db, dek } = await setup();
    const e = await createEntry(db, dek, sample());
    await expect(getEntry(db, randomBytes(32), e.id)).rejects.toThrow(DecryptionError);
  });

  it('ciphertext yang ditukar antar baris ditolak (AAD terikat ID)', async () => {
    const { db, dek } = await setup();
    const a = await createEntry(db, dek, sample({ title: 'A' }));
    const b = await createEntry(db, dek, sample({ title: 'B' }));
    db.raw
      .prepare('UPDATE entries SET iv = (SELECT iv FROM entries WHERE id = ?), data = (SELECT data FROM entries WHERE id = ?) WHERE id = ?')
      .run(a.id, a.id, b.id);
    await expect(getEntry(db, dek, b.id)).rejects.toThrow(DecryptionError);
  });

  it('newId menghasilkan UUID v4 unik', () => {
    const ids = new Set(Array.from({ length: 200 }, newId));
    expect(ids.size).toBe(200);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe('Pencarian', () => {
  it('cocok di judul, username, atau URL tanpa peka huruf besar', async () => {
    const { db, dek } = await setup();
    await createEntry(db, dek, sample({ title: 'Gmail', username: 'a@gmail.com', url: '' }));
    await createEntry(db, dek, sample({ title: 'Bank', username: 'nasabah01', url: 'https://klikbca.com' }));
    const all = await listEntries(db, dek);

    expect(searchEntries(all, 'GMAIL').map((e) => e.title)).toEqual(['Gmail']);
    expect(searchEntries(all, 'nasabah').map((e) => e.title)).toEqual(['Bank']);
    expect(searchEntries(all, 'klikbca').map((e) => e.title)).toEqual(['Bank']);
    expect(searchEntries(all, '  ')).toHaveLength(2);
    expect(searchEntries(all, 'tidakada')).toHaveLength(0);
  });
});
