import { open, seal, type Sealed } from '@/crypto/aes';
import { utf8Decode, utf8Encode, wipe } from '@/crypto/encoding';
import { DecryptionError, UnsupportedFormatError } from '@/crypto/errors';
import { assertValidKdfParams, createKdfParams, deriveKey, type KdfParams } from '@/crypto/kdf';
import type { Entry } from '@/db/entries';

/**
 * Format file backup Gembok (.gembok):
 *
 *   { app: "gembok", format: 1, createdAt, kdf: {PBKDF2 params}, sealed: {iv, data} }
 *
 * `sealed` = AES-256-GCM(kunci dari password backup, JSON semua entri).
 * Tidak ada metadata lain (jumlah/judul entri) yang tersimpan tanpa enkripsi.
 * Password backup terpisah dari master password, sehingga file aman disimpan di
 * Google Drive / dikirim lewat chat, dan bisa dipulihkan di HP lain.
 */
export const BACKUP_APP_ID = 'gembok';
export const BACKUP_FORMAT_VERSION = 1;
export const BACKUP_EXTENSION = 'gembok';
/** Batas ukuran file yang mau dibaca (jauh di atas kebutuhan ratusan entri). */
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

const BACKUP_AAD = utf8Encode('gembok:backup:v1');

export type BackupFile = {
  app: typeof BACKUP_APP_ID;
  format: number;
  createdAt: string;
  kdf: KdfParams;
  sealed: Sealed;
};

export type BackupEntry = Entry;

type Payload = { v: 1; entries: BackupEntry[] };

export type BackupOptions = { iterations?: number; minIterations?: number; now?: () => Date };

export class BackupPasswordError extends Error {
  constructor() {
    super('Password backup salah atau file rusak');
    this.name = 'BackupPasswordError';
  }
}

/** Buat isi file backup (string JSON) dari daftar entri terdekripsi. */
export async function createBackup(entries: Entry[], password: string, opts: BackupOptions = {}): Promise<string> {
  const kdf = createKdfParams(opts.iterations);
  const key = await deriveKey(password, kdf, { minIterations: opts.minIterations });
  try {
    const payload: Payload = {
      v: 1,
      entries: entries.map((e) => ({
        id: e.id,
        title: e.title,
        username: e.username,
        password: e.password,
        url: e.url,
        notes: e.notes,
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
      })),
    };
    const file: BackupFile = {
      app: BACKUP_APP_ID,
      format: BACKUP_FORMAT_VERSION,
      createdAt: (opts.now?.() ?? new Date()).toISOString(),
      kdf,
      sealed: seal(key, utf8Encode(JSON.stringify(payload)), BACKUP_AAD),
    };
    return JSON.stringify(file);
  } finally {
    wipe(key);
  }
}

/** Baca & validasi struktur file backup (tanpa dekripsi). */
export function parseBackup(text: string): BackupFile {
  if (text.length > MAX_BACKUP_BYTES) throw new UnsupportedFormatError('File backup terlalu besar');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new UnsupportedFormatError('Bukan file backup Gembok');
  }
  const f = raw as Partial<BackupFile>;
  if (!f || typeof f !== 'object' || f.app !== BACKUP_APP_ID) {
    throw new UnsupportedFormatError('Bukan file backup Gembok');
  }
  if (f.format !== BACKUP_FORMAT_VERSION) {
    throw new UnsupportedFormatError('Versi backup tidak didukung. Perbarui aplikasi Gembok.');
  }
  if (!f.kdf || !f.sealed || typeof f.sealed.iv !== 'string' || typeof f.sealed.data !== 'string') {
    throw new UnsupportedFormatError('File backup rusak');
  }
  return f as BackupFile;
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** Dekripsi backup dengan password backup. Melempar BackupPasswordError jika salah. */
export async function decryptBackup(
  file: BackupFile,
  password: string,
  opts: BackupOptions = {},
): Promise<BackupEntry[]> {
  assertValidKdfParams(file.kdf, { minIterations: opts.minIterations });
  const key = await deriveKey(password, file.kdf, { minIterations: opts.minIterations });
  let plain: Uint8Array;
  try {
    plain = open(key, file.sealed, BACKUP_AAD);
  } catch (e) {
    if (e instanceof DecryptionError) throw new BackupPasswordError();
    throw e;
  } finally {
    wipe(key);
  }

  let payload: Partial<Payload>;
  try {
    payload = JSON.parse(utf8Decode(plain)) as Partial<Payload>;
  } catch {
    throw new UnsupportedFormatError('Isi backup rusak');
  }
  if (!Array.isArray(payload.entries)) throw new UnsupportedFormatError('Isi backup rusak');

  const now = Date.now();
  return payload.entries
    .filter((e) => e && typeof e === 'object' && typeof e.id === 'string' && e.id.length > 0)
    .map((e) => {
      const createdAt = num(e.createdAt, now);
      return {
        id: e.id,
        title: str(e.title).trim() || '(tanpa judul)',
        username: str(e.username),
        password: str(e.password),
        url: str(e.url),
        notes: str(e.notes),
        createdAt,
        updatedAt: num(e.updatedAt, createdAt),
      };
    });
}

/** Nama file yang disarankan, mis. gembok-backup-2026-12-07.gembok */
export function backupFileName(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `gembok-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.${BACKUP_EXTENSION}`;
}
