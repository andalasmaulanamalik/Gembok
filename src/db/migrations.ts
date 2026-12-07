import type { Db } from './types';

type Migration = { version: number; up: (db: Db) => Promise<void> };

/**
 * Daftar migrasi berurutan. JANGAN ubah migrasi yang sudah dirilis —
 * tambahkan versi baru di akhir.
 */
export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE meta (
          key   TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
        CREATE TABLE entries (
          id         TEXT PRIMARY KEY NOT NULL,
          iv         TEXT NOT NULL,
          data       TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
      `);
    },
  },
  {
    // Profil (Saya, Pacar, Ayah, …). Nama profil dienkripsi seperti entri.
    // Entri lama dipindahkan ke profil "Saya" saat vault dibuka (butuh DEK).
    version: 2,
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE profiles (
          id         TEXT PRIMARY KEY NOT NULL,
          iv         TEXT NOT NULL,
          data       TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
      `);
    },
  },
];

export const LATEST_SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

export async function getSchemaVersion(db: Db): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/** Jalankan migrasi yang belum diterapkan. Setiap versi dalam satu transaksi. */
export async function migrate(db: Db): Promise<number> {
  const current = await getSchemaVersion(db);
  if (current > LATEST_SCHEMA_VERSION) {
    throw new Error(
      `Database dibuat oleh versi aplikasi yang lebih baru (schema ${current}). Perbarui aplikasi.`,
    );
  }
  for (const m of MIGRATIONS) {
    if (m.version <= current) continue;
    await db.withTransactionAsync(async () => {
      await m.up(db);
      await db.execAsync(`PRAGMA user_version = ${m.version}`);
    });
  }
  return getSchemaVersion(db);
}
