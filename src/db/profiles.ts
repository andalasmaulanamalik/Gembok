import { open, seal } from '@/crypto/aes';
import { utf8Decode, utf8Encode } from '@/crypto/encoding';
import { newId } from './entries';
import type { Db } from './types';

/** Warna avatar profil (kunci; nilai warna ada di tema). */
export const PROFILE_COLORS = ['navy', 'rose', 'blue', 'green', 'violet', 'amber'] as const;
export type ProfileColor = (typeof PROFILE_COLORS)[number];

export type ProfileFields = { name: string; color: ProfileColor };
export type Profile = ProfileFields & { id: string; createdAt: number; updatedAt: number };

type ProfileRow = { id: string; iv: string; data: string; created_at: number; updated_at: number };

/** Nama profil ikut dienkripsi (mis. "Pacar", "Ibu") dan terikat ke ID-nya. */
const profileAad = (id: string) => utf8Encode(`gembok:profile:v1:${id}`);

export const DEFAULT_PROFILE: ProfileFields = { name: 'Saya', color: 'navy' };

export function sanitizeProfileFields(raw: Partial<Record<keyof ProfileFields, unknown>>): ProfileFields {
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  const color = (PROFILE_COLORS as readonly string[]).includes(raw.color as string)
    ? (raw.color as ProfileColor)
    : 'blue';
  return { name: name || 'Tanpa nama', color };
}

export function normalizeProfile(fields: ProfileFields): ProfileFields {
  const name = fields.name.trim();
  if (!name) throw new Error('Nama profil wajib diisi');
  if (name.length > 40) throw new Error('Nama profil maksimal 40 karakter');
  return sanitizeProfileFields({ ...fields, name });
}

function encrypt(dek: Uint8Array, id: string, fields: ProfileFields) {
  return seal(dek, utf8Encode(JSON.stringify({ v: 1, ...fields })), profileAad(id));
}

function decryptRow(dek: Uint8Array, row: ProfileRow): Profile {
  const plain = open(dek, { iv: row.iv, data: row.data }, profileAad(row.id));
  return {
    ...sanitizeProfileFields(JSON.parse(utf8Decode(plain))),
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Urutan tampil: sesuai waktu dibuat (profil pertama, biasanya "Saya", paling atas). */
export function sortProfiles(profiles: Profile[]): Profile[] {
  return [...profiles].sort((a, b) => a.createdAt - b.createdAt || a.name.localeCompare(b.name, 'id'));
}

export async function listProfiles(db: Db, dek: Uint8Array): Promise<Profile[]> {
  const rows = await db.getAllAsync<ProfileRow>('SELECT * FROM profiles');
  return sortProfiles(rows.map((r) => decryptRow(dek, r)));
}

export async function createProfile(db: Db, dek: Uint8Array, fields: ProfileFields, now = Date.now()): Promise<Profile> {
  const id = newId();
  const { iv, data } = encrypt(dek, id, fields);
  await db.runAsync(
    'INSERT INTO profiles (id, iv, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    id,
    iv,
    data,
    now,
    now,
  );
  return { ...fields, id, createdAt: now, updatedAt: now };
}

export async function updateProfile(db: Db, dek: Uint8Array, id: string, fields: ProfileFields, now = Date.now()) {
  const { iv, data } = encrypt(dek, id, fields);
  const res = await db.runAsync('UPDATE profiles SET iv = ?, data = ?, updated_at = ? WHERE id = ?', iv, data, now, id);
  if (res.changes === 0) throw new Error('Profil tidak ditemukan');
}

export async function deleteProfile(db: Db, id: string): Promise<void> {
  await db.runAsync('DELETE FROM profiles WHERE id = ?', id);
}

/**
 * Masukkan profil dari backup (di dalam transaksi pemanggil).
 * merge: ID sama → yang lebih baru menang; replace: semua profil lama dihapus dulu.
 */
export async function importProfiles(db: Db, dek: Uint8Array, items: Profile[], mode: 'merge' | 'replace') {
  if (mode === 'replace') await db.runAsync('DELETE FROM profiles');
  for (const p of items) {
    const fields = sanitizeProfileFields(p);
    const existing =
      mode === 'merge'
        ? await db.getFirstAsync<{ updated_at: number }>('SELECT updated_at FROM profiles WHERE id = ?', p.id)
        : null;
    if (existing && existing.updated_at >= p.updatedAt) continue;
    const { iv, data } = encrypt(dek, p.id, fields);
    if (existing) {
      await db.runAsync('UPDATE profiles SET iv = ?, data = ?, updated_at = ? WHERE id = ?', iv, data, p.updatedAt, p.id);
    } else {
      await db.runAsync(
        'INSERT INTO profiles (id, iv, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
        p.id,
        iv,
        data,
        p.createdAt,
        p.updatedAt,
      );
    }
  }
}
