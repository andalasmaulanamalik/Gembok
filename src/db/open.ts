import * as SQLite from 'expo-sqlite';
import { migrate } from './migrations';
import type { Db } from './types';

const DB_NAME = 'gembok.db';

let dbPromise: Promise<Db> | null = null;

/** Buka database (sekali per proses) dan jalankan migrasi. */
export function getDb(): Promise<Db> {
  dbPromise ??= (async () => {
    const db = await SQLite.openDatabaseAsync(DB_NAME);
    await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    await migrate(db);
    return db;
  })().catch((e) => {
    dbPromise = null;
    throw e;
  });
  return dbPromise;
}
