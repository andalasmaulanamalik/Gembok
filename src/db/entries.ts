import { open, seal } from '@/crypto/aes';
import { utf8Decode, utf8Encode } from '@/crypto/encoding';
import { randomBytes } from '@/crypto/random';
import type { Db } from './types';

/** Isi entri sebelum dienkripsi. Semua field — termasuk judul — ikut dienkripsi. */
export type EntryFields = {
  title: string;
  username: string;
  password: string;
  url: string;
  notes: string;
};

export type Entry = EntryFields & {
  id: string;
  createdAt: number;
  updatedAt: number;
};

type EntryRow = {
  id: string;
  iv: string;
  data: string;
  created_at: number;
  updated_at: number;
};

const PAYLOAD_VERSION = 1;

/** AAD mengikat ciphertext ke ID entri: memindahkan data antar baris akan gagal didekripsi. */
const entryAad = (id: string) => utf8Encode(`gembok:entry:v1:${id}`);

/** UUID v4 dari CSPRNG. */
export function newId(): string {
  const b = randomBytes(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function encryptFields(dek: Uint8Array, id: string, fields: EntryFields) {
  const payload = JSON.stringify({ v: PAYLOAD_VERSION, ...fields });
  return seal(dek, utf8Encode(payload), entryAad(id));
}

function decryptRow(dek: Uint8Array, row: EntryRow): Entry {
  const plain = open(dek, { iv: row.iv, data: row.data }, entryAad(row.id));
  const { v: _v, ...fields } = JSON.parse(utf8Decode(plain)) as EntryFields & { v: number };
  return { ...fields, id: row.id, createdAt: row.created_at, updatedAt: row.updated_at };
}

export async function listEntries(db: Db, dek: Uint8Array): Promise<Entry[]> {
  const rows = await db.getAllAsync<EntryRow>('SELECT * FROM entries');
  return sortEntries(rows.map((r) => decryptRow(dek, r)));
}

/** Urutkan berdasarkan judul (tidak peka huruf besar/kecil). Mengembalikan array baru. */
export function sortEntries(entries: Entry[]): Entry[] {
  return [...entries].sort((a, b) => a.title.localeCompare(b.title, 'id', { sensitivity: 'base' }));
}

/** Rapikan input form: trim judul/username/URL, judul wajib diisi. Password & catatan dibiarkan apa adanya. */
export function normalizeFields(fields: EntryFields): EntryFields {
  const title = fields.title.trim();
  if (!title) throw new Error('Nama layanan wajib diisi');
  return {
    title,
    username: fields.username.trim(),
    password: fields.password,
    url: fields.url.trim(),
    notes: fields.notes,
  };
}

export async function getEntry(db: Db, dek: Uint8Array, id: string): Promise<Entry | null> {
  const row = await db.getFirstAsync<EntryRow>('SELECT * FROM entries WHERE id = ?', id);
  return row ? decryptRow(dek, row) : null;
}

export async function createEntry(db: Db, dek: Uint8Array, fields: EntryFields, now = Date.now()): Promise<Entry> {
  const id = newId();
  const { iv, data } = encryptFields(dek, id, fields);
  await db.runAsync(
    'INSERT INTO entries (id, iv, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    id,
    iv,
    data,
    now,
    now,
  );
  return { ...fields, id, createdAt: now, updatedAt: now };
}

export async function updateEntry(
  db: Db,
  dek: Uint8Array,
  id: string,
  fields: EntryFields,
  now = Date.now(),
): Promise<void> {
  const { iv, data } = encryptFields(dek, id, fields);
  const res = await db.runAsync(
    'UPDATE entries SET iv = ?, data = ?, updated_at = ? WHERE id = ?',
    iv,
    data,
    now,
    id,
  );
  if (res.changes === 0) throw new Error(`Entri tidak ditemukan: ${id}`);
}

export async function deleteEntry(db: Db, id: string): Promise<void> {
  await db.runAsync('DELETE FROM entries WHERE id = ?', id);
}

/** Pencarian di memori (setelah dekripsi) berdasarkan judul, username, atau URL. */
export function searchEntries(entries: Entry[], query: string): Entry[] {
  const q = query.trim().toLocaleLowerCase('id');
  if (!q) return entries;
  return entries.filter((e) =>
    [e.title, e.username, e.url].some((f) => f.toLocaleLowerCase('id').includes(q)),
  );
}

export type ImportMode = 'merge' | 'replace';
export type ImportResult = { added: number; updated: number; skipped: number; removed: number };

/**
 * Masukkan entri dari backup (dienkripsi ulang dengan DEK vault ini, ID dipertahankan).
 * - `merge`: entri baru ditambahkan; ID yang sama → yang `updatedAt`-nya lebih baru menang.
 * - `replace`: semua entri lama dihapus, diganti isi backup.
 * Seluruhnya dalam satu transaksi: gagal di tengah = tidak ada yang berubah.
 */
export async function importEntries(
  db: Db,
  dek: Uint8Array,
  items: Entry[],
  mode: ImportMode,
): Promise<ImportResult> {
  const result: ImportResult = { added: 0, updated: 0, skipped: 0, removed: 0 };
  await db.withTransactionAsync(async () => {
    if (mode === 'replace') {
      const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM entries');
      result.removed = row?.n ?? 0;
      await db.runAsync('DELETE FROM entries');
    }
    for (const item of items) {
      const { id, createdAt, updatedAt, ...rest } = item;
      const fields: EntryFields = {
        title: rest.title,
        username: rest.username,
        password: rest.password,
        url: rest.url,
        notes: rest.notes,
      };
      const existing =
        mode === 'merge'
          ? await db.getFirstAsync<{ updated_at: number }>('SELECT updated_at FROM entries WHERE id = ?', id)
          : null;
      if (existing && existing.updated_at >= updatedAt) {
        result.skipped++;
        continue;
      }
      const { iv, data } = encryptFields(dek, id, fields);
      if (existing) {
        await db.runAsync('UPDATE entries SET iv = ?, data = ?, updated_at = ? WHERE id = ?', iv, data, updatedAt, id);
        result.updated++;
      } else {
        await db.runAsync(
          'INSERT INTO entries (id, iv, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
          id,
          iv,
          data,
          createdAt,
          updatedAt,
        );
        result.added++;
      }
    }
  });
  return result;
}
